// 📞 전산 '예약 히스토리' → 플래너 [전화회신 현황] (제안 #92). 맥미니 launchd(com.pallo.call-sync)가 10~22시 매시 20분에 돌림 — Claude·크롬 확장 없이.
// 사용: node scripts/calls/sync.mjs [--dry] [--from YYYY-MM-DD]   (기본: 최근 8일을 다시 읽어 통째로 갈아 끼움 · --dry = 전산만 읽고 플래너엔 안 씀)
// 전산은 읽기만(GET). 로그인은 리더 출석 연동(scripts/leaders/jeonsan-sync.mjs)과 같은 맥미니 크롬 프로필, 풀리면 `node scripts/mkd/browser.mjs login`.
// 고객 이름·전화번호는 전산 페이지 밖으로 안 나옴: 페이지 안에서 사람을 번호표(0,1,2…)로 바꾸고, 플래너엔 날짜·담당자별 숫자만 저장.
// 출력: JSON 한 줄 {ok, at, report}. 지점이 하나라도 실패하면 종료코드 1.
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { select, rpc, dateArg } from "../mk/db.mjs";
import { playwrightCandidates } from "../mkd/browser-rows.mjs";

const here = dirname(fileURLToPath(import.meta.url)), req = createRequire(import.meta.url), CLC = req("../../call-core.js"), LDC = req("../../leaders-core.js");
const argv = process.argv.slice(2), dry = argv.includes("--dry"), fi = process.argv.indexOf("--from");
const to = CLC.kstDay(new Date().toISOString()), from = fi > 0 ? dateArg(fi + 1, "--from") : CLC.kstDay(new Date(Date.now() - 7 * 864e5).toISOString());
const PROFILE = join(homedir(), ".cache", "pallo-mkd", "profile"), CHROME_APP = "/Applications/Google Chrome.app";
const done = (o, code = 0) => { console.log(JSON.stringify({ at: new Date().toISOString(), from, to, ...o })); process.exit(code); };

// 전산 페이지 안에서 도는 함수 (토큰·이름·번호는 여기서만)
async function collect({ codes, from, to }, personKey) {
  const B = "https://api.pallo.co.kr/backoffice/api/v1", SIZE = 100; // 전산이 한 번에 주는 최대치
  const r0 = await fetch(B + "/auth/refresh", { method: "POST", credentials: "include" });
  if (!r0.ok) return { error: `전산 로그인 필요 (refresh ${r0.status})` };
  const H = { headers: { Authorization: "Bearer " + (await r0.json()).accessToken } }, out = {};
  for (const code of codes) try {
    const seen = new Map(), who = new Map(); let total = null; // 읽는 사이 새 기록이 생기면 줄이 밀려 겹치므로 id 로 한 번만
    for (let p = 1; p <= 500; p++) {
      const r = await fetch(`${B}/${code}/admin/candidate-histories?from=${from}&to=${to}&page=${p}&pageSize=${SIZE}`, H);
      if (!r.ok) throw new Error(`candidate-histories ${r.status}`);
      const j = await r.json(); total ??= j.totalCount;
      for (const h of j.rows) { const k = personKey(h.candidatePhone, h.candidateId); if (!who.has(k)) who.set(k, who.size); seen.set(h.id, { at: h.createdAt, name: h.responderName, p: who.get(k), booked: !!h.reservedDate, lang: h.reservedLanguage }); }
      if (!j.rows.length || seen.size >= total) break;
      await new Promise((ok) => setTimeout(ok, 200)); // 전산에 부담 안 주게
    }
    out[code] = seen.size < total ? { error: `기록이 덜 읽힘 (${seen.size}/${total})` } : { recs: [...seen.values()] };
  } catch (e) { out[code] = { error: String(e.message ?? e).slice(0, 80) }; }
  return { branches: out };
}

async function read() {
  let chromium; for (const p of playwrightCandidates(join(here, "..", "mkd"), homedir(), process.env)) if (existsSync(p)) { chromium = (await import(pathToFileURL(p).href)).chromium; break; }
  if (!chromium) return { error: "Playwright 없음 (scripts/mkc 에서 npm install)" };
  let ctx; for (let t = 0; t < 3 && !ctx; t++) { // 같은 프로필을 다른 작업이 쓰는 중이면 잠깐 기다렸다 다시
    try { ctx = await chromium.launchPersistentContext(PROFILE, { ...(existsSync(CHROME_APP) ? { channel: "chrome" } : {}), headless: true, locale: "ko-KR", timezoneId: "Asia/Seoul", args: ["--disable-blink-features=AutomationControlled"], ignoreDefaultArgs: ["--enable-automation"] }); }
    catch { await new Promise((r) => setTimeout(r, 60_000)); }
  }
  if (!ctx) return { error: "브라우저를 못 열었어요 (같은 프로필 창이 열려 있나요?)" };
  try {
    const page = ctx.pages()[0] ?? (await ctx.newPage());
    await page.goto("https://branch.pallo.co.kr/DAEGUDSR/admin/leaders", { waitUntil: "domcontentloaded", timeout: 60_000 });
    return await page.evaluate(`(${collect})(${JSON.stringify({ codes: Object.keys(LDC.JEONSAN), from, to })}, ({ ${CLC.personKey} }).personKey)`);
  } catch (e) { return { error: `전산 읽기 오류 (${String(e?.message).split("\n")[0].slice(0, 80)})` }; }
  finally { await ctx.close(); }
}

const data = process.env.CALL_FIXTURE ? JSON.parse(readFileSync(process.env.CALL_FIXTURE, "utf8")) : await read(); // CALL_FIXTURE = 시험용 기록 파일
if (data.error) done({ ok: false, error: data.error }, 1);
const teams = await select("teams", "select=id,name", "sort,id").catch((e) => done({ ok: false, error: String(e.message).slice(0, 120) }, 1)), report = {}; let bad = false;
for (const [code, b] of Object.entries(data.branches)) {
  const team = teams.find((t) => t.name === LDC.JEONSAN[code]);
  // 8일 동안 기록이 하나도 없으면 전산 쪽 이상으로 보고 있던 숫자를 안 지움
  const err = b.error ?? (!team ? "플래너 지점 없음" : !b.recs.length ? "기록 0건 — 안 바꿈" : null);
  if (err) { report[code] = err; bad = true; continue; }
  const rows = CLC.daily(b.recs), s = CLC.sum(rows);
  try { if (!dry) await rpc("save_call_stats", { p_team: team.id, p_from: from, p_to: to, p_rows: rows }); report[team.name] = { 줄: rows.length, 담당자: s.list.length, 회신: s.all.calls, 연락: s.all.people, 예약: s.all.booked }; }
  catch (e) { report[team.name] = String(e.message).slice(0, 120); bad = true; }
}
done({ ok: !bad, dry, report }, bad ? 1 : 0);

// 🔄 전산 리더 출석(최근 7일) → 플래너 리더 현황. 맥미니 launchd(com.pallo.leader-sync)가 16·19·23·01시에 돌림 — Claude·크롬 확장 없이.
// 사용: node scripts/leaders/jeonsan-sync.mjs [--dry]   (--dry = 전산만 읽고 플래너엔 안 씀, 반영할 수만 출력)
// 전산: 맥미니 Playwright 지속 프로필 ~/.cache/pallo-mkd/profile (일일 현황 browser.mjs 와 같은 전산 로그인, 풀리면 `node scripts/mkd/browser.mjs login`).
// 플래너: 서비스 키(../mk/db.mjs, ~/.config/pallo/marketing.env)로 씀. 규칙은 leaders-core.js(matchJeonsan·courseSlot·skipped·SYNC_START) 그대로.
// ponytail: 반영 순서는 site/leaders.js LD.syncJeonsan 과 같은 내용 — 그쪽 규칙을 바꾸면 여기도 같이.
// 출력: JSON 한 줄 {ok, at, report} (이름은 못찾은·새로추가 리더만, 전화번호는 안 냄). 실패면 종료코드 1.
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { select, insert, upsert } from "../mk/db.mjs";
import { playwrightCandidates } from "../mkd/browser-rows.mjs";

const here = dirname(fileURLToPath(import.meta.url)), LDC = createRequire(import.meta.url)("../../leaders-core.js");
const dry = process.argv.includes("--dry"), PROFILE = join(homedir(), ".cache", "pallo-mkd", "profile"), CHROME_APP = "/Applications/Google Chrome.app";
const done = (o, code = 0) => { console.log(JSON.stringify({ at: new Date().toISOString(), ...o })); process.exit(code); };

// ① 전산에서 모으기 (전산 페이지 안에서 실행 — 토큰은 페이지 밖으로 안 나감). tools/jeonsan-leader-fetch.js 와 같은 읽기
async function fetchJeonsan() {
  let chromium; for (const p of playwrightCandidates(join(here, "..", "mkd"), homedir(), process.env)) if (existsSync(p)) { chromium = (await import(pathToFileURL(p).href)).chromium; break; }
  if (!chromium) done({ ok: false, error: "Playwright 없음 (scripts/mkc 에서 npm install)" }, 1);
  let ctx; for (let t = 0; t < 3 && !ctx; t++) { // 같은 프로필을 일일 현황이 쓰는 중이면 잠깐 기다렸다 다시
    try { ctx = await chromium.launchPersistentContext(PROFILE, { ...(existsSync(CHROME_APP) ? { channel: "chrome" } : {}), headless: true, locale: "ko-KR", timezoneId: "Asia/Seoul", args: ["--disable-blink-features=AutomationControlled"], ignoreDefaultArgs: ["--enable-automation"] }); }
    catch { await new Promise((r) => setTimeout(r, 60_000)); }
  }
  if (!ctx) done({ ok: false, error: "브라우저를 못 열었어요 (같은 프로필 창이 열려 있나요?)" }, 1);
  try {
    const page = ctx.pages()[0] ?? (await ctx.newPage());
    await page.goto("https://branch.pallo.co.kr/DAEGUDSR/admin/leaders", { waitUntil: "domcontentloaded", timeout: 60_000 });
    return await page.evaluate(async () => {
      const B = "https://api.pallo.co.kr/backoffice/api/v1", CODES = ["DAEGUDSR", "DAEGUJPCH", "ULSAN"], DAYS = 7;
      const r0 = await fetch(B + "/auth/refresh", { method: "POST", credentials: "include" });
      if (!r0.ok) return { error: `전산 로그인 필요 (refresh ${r0.status})` };
      const H = { headers: { Authorization: "Bearer " + (await r0.json()).accessToken } };
      const get = async (p) => { const r = await fetch(B + p, H); if (!r.ok) throw new Error(`${p.split("?")[0]} ${r.status}`); return r.json(); };
      const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; // 한국 시간(timezoneId) 날짜
      const dates = Array.from({ length: DAYS }, (_, i) => ymd(new Date(Date.now() - i * 864e5))), branches = {};
      for (const code of CODES) {
        try {
          const roster = (await get(`/${code}/admin/roster/leaders`)).leaders ?? [], idx = new Map(), r = [], a = [];
          const ref = (id) => { if (!idx.has(id)) { const l = roster.find((x) => x.id === id); idx.set(id, r.length); r.push([l?.name ?? "?", l?.phone ?? ""]); } return idx.get(id); };
          for (const d of dates) for (const x of await get(`/${code}/admin/leader-management/leader-attendance-status?date=${d}`)) {
            const st = x.status === "ATTENDED" ? "O" : x.status === "ABSENT" ? "X" : null;
            if (st) a.push([d, ref(x.leaderId), st, x.courseTitle ?? ""]);
          }
          branches[code] = { r, a };
        } catch (e) { branches[code] = { error: String(e.message ?? e), r: [], a: [] }; }
      }
      return { branches };
    });
  } catch (e) { return { error: `전산 읽기 오류 (${String(e?.message).split("\n")[0].slice(0, 80)})` }; }
  finally { await ctx.close(); }
}

// ② 플래너에 반영 — LD.syncJeonsan 과 같은 규칙
async function apply(data) {
  const report = {}, teams = await select("teams", "select=id,name", "sort,id"), now = new Date().toISOString();
  for (const [code, b] of Object.entries(data.branches ?? {})) {
    if (b.error) { report[code] = "전산 오류: " + b.error; continue; }
    const team = teams.find((t) => t.name === LDC.JEONSAN[code]); if (!team) { report[code] = "플래너 지점 없음"; continue; }
    const rows = await select("leaders", `select=id,name,phone,grp,slot&team_id=eq.${team.id}`, "id");
    const skips = await select("leader_sync_skip", `select=name,phone&team_id=eq.${team.id}`, "id"), skip = new Set(); // 🚫 매니저가 지운 자동 추가 줄(#76)
    const first = (i) => b.a.find((x) => x[1] === i)?.[3] ?? "";
    const hit = b.r.map(([n, p], i) => LDC.matchJeonsan(n, p, rows, first(i))), up = new Map(), miss = new Set(), added = [];
    for (const [i, [n, p]] of b.r.entries()) { // 플래너에 없는 전산 리더 → 자동 추가. 이름 없는 리더('?')·막은 사람은 건너뜀
      if (hit[i] || !n || n === "?") continue;
      if (LDC.skipped(n, p, skips)) { skip.add(i); continue; }
      const course = first(i), { grp, slot } = LDC.courseSlot(course, rows), row = { team_id: team.id, kind: "leader", grp, slot, name: n, phone: p, note: `전산에서 자동 추가 (${course || "수업 모름"})` };
      if (dry) { added.push(n); continue; }
      try { const [nl] = await insert("leaders", [row]); hit[i] = nl; rows.push(nl); added.push(n); } catch { miss.add(n); }
    }
    for (const [d, i, st, course] of b.a) { if (d < LDC.SYNC_START) continue; if (!hit[i]) { if (!skip.has(i) && !(dry && added.includes(b.r[i][0]))) miss.add(b.r[i][0]); continue; }
      const l = LDC.matchJeonsan(b.r[i][0], b.r[i][1], rows, course) ?? hit[i]; // 같은 사람 여러 줄이면 그날 수업 반에 맞는 줄
      up.set(`${l.id}:${d}`, { leader_id: l.id, day: d, state: st, by_name: "전산", at: now, ...(st === "O" ? { sub: "" } : {}) }); }
    const list = [...up.values()], errs = [];
    if (!dry) for (const part of [list.filter((x) => x.state === "O"), list.filter((x) => x.state === "X")]) // X 는 sub(대타) 안 건드림 — 열이 다르면 한 번에 못 보냄
      if (part.length) try { await upsert("leader_att", part, "leader_id,day"); } catch (e) { errs.push(String(e.message).slice(0, 120)); }
    report[team.name] = errs.length ? errs.join(" / ") : { 반영: list.length, 새로추가: added, 못찾은리더: [...miss], 안넣음: [...skip].map((i) => b.r[i][0]) };
  }
  return report;
}

const data = await fetchJeonsan();
if (data.error) done({ ok: false, error: data.error }, 1);
const report = await apply(data).catch((e) => done({ ok: false, error: `플래너 쓰기 오류 (${String(e?.message).slice(0, 120)})` }, 1));
const bad = Object.values(report).some((v) => typeof v === "string");
done({ ok: !bad, dry, report }, bad ? 1 : 0);

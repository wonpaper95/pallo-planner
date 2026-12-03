// 사용: node scripts/mk/month-ads.mjs <YYYY-MM> [--chatgpt 2=115172,3=117684] [--write]
// 💼 재무 대표 변동비 — 광고비 월말 확정 (대표 12-03 "월말보고처럼, 매달 1일 확정만"). 11월 광고비 보고와 같은 방법:
//   메타   = 광고별 하루 달러(mk_ad_daily, pull-meta 로 먼저 채움) × 그날 환율(mkd_daily meta_ad 의 fx — 없는 날은 앞뒤 날 평균)
//   네이버 = 검색광고 API 그 달 합계(naver-ads/month_spend.py, 부가세 별도). 울산 계정 → 울산점, 대구 계정은 일중 말이 있으면 대구일중점 아니면 대구영어점
//   ChatGPT = 광고 관리자에서 읽어 --chatgpt 로 넘김 (없으면 '미확인'으로 안 적음)
//   당근·구글 = mkd_daily (하루치 '전체' 줄 우선 — 마케팅 탭과 같게)
// --write 면 fin_owner(그 지점·그 달 변동비)에 금액 + 비고 '월말 확정 M/D · 출처'. 사람이 직접 적은 금액(비고가 '월말 확정'이 아닌)은 안 덮고 보고만.
// 그 달 대표 비용 줄이 하나도 없으면 화면과 같게 가장 최근 달을 먼저 복사(고정비 금액째·변동비 항목만) — 안 그러면 나중에 화면이 복사를 안 함.
// 키·토큰은 출력하지 않는다. 이름·전화번호 안 읽음.
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { select, insert, patch, run } from "./db.mjs";

const MKD = createRequire(import.meta.url)("../../mkd-core.js");
const argv = process.argv.slice(2), flag = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
const month = argv[0], WRITE = argv.includes("--write");
if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month ?? "")) { console.error("첫 인자 = YYYY-MM"); process.exit(2); }
const from = `${month}-01`, last = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).toISOString().slice(0, 10);
const days = [...Array(+last.slice(8))].map((_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
const gpt = Object.fromEntries((flag("--chatgpt") ?? "").split(",").filter(Boolean).map((x) => { const [t, v] = x.split("="); if (!/^\d+$/.test(t) || !/^\d+$/.test(v)) { console.error(`--chatgpt 형식: 2=115172,3=117684 (${x})`); process.exit(2); } return [+t, +v]; }));
const NAVER_DIR = fileURLToPath(new URL("../../../../naver-ads/", import.meta.url));
// 화면(fin.js)과 같은 줄 이름. 이미 있는 줄은 '광고' + 매체 말로 찾는다
const CH = [["meta", "메타 광고비", /메타|인스타|페이스북|페북/], ["naver", "네이버 광고비", /네이버/], ["chatgpt", "ChatGPT 광고비", /chatgpt|챗gpt|챗지피티|openai|오픈ai/i], ["daangn", "당근 광고비", /당근/], ["google", "구글 광고비", /구글|유튜브/]];
const chOf = (name) => (/광고/.test(name) ? CH.find(([, , re]) => re.test(name))?.[0] : null) ?? null;
const won = (n) => (n == null ? "–" : n.toLocaleString("ko-KR"));
const md = (d) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
// 빠진 날 → "11/9~12, 11/19"
const spans = (ds) => ds.reduce((a, d) => { const p = a.at(-1); if (p && Date.parse(d) - Date.parse(p[1]) === 864e5) p[1] = d; else a.push([d, d]); return a; }, []).map(([a, b]) => (a === b ? md(a) : `${md(a)}~${+b.slice(8)}`)).join(", ");

await run(async () => {
  const teams = await select("teams", "select=id,name", "id");
  const [ads, mkd] = await Promise.all([
    select("mk_ad_daily", `date=gte.${from}&date=lte.${last}&select=team_id,date,spend`, "date,team_id,ad_name"),
    select("mkd_daily", `date=gte.${from}&date=lte.${last}&channel=in.(meta_ad,daangn_ad,google_ad)&select=team_id,date,channel,unit,metrics,status`, "date,team_id,unit"),
  ]);
  // 환율: 날짜별 첫 fx. 없는 날 = 앞뒤로 가장 가까운 날 평균
  const fxDay = {}; for (const r of mkd) if (r.channel === "meta_ad" && r.metrics?.fx && !fxDay[r.date]) fxDay[r.date] = +r.metrics.fx;
  const known = Object.keys(fxDay).sort(), fxEst = [];
  const fxOf = (d) => { if (fxDay[d]) return fxDay[d]; const a = known.filter((x) => x < d).at(-1), b = known.find((x) => x > d), v = [fxDay[a], fxDay[b]].filter(Boolean); if (!v.length) throw new Error(`${d} 환율 없음 (그 달 메타 마케팅 데이터가 하나도 없음)`); fxEst.push(d); return v.reduce((x, y) => x + y) / v.length; };
  // 네이버 API
  let naverRaw = {}, naverErr = null;
  try { naverRaw = JSON.parse(execFileSync("python3", ["month_spend.py", from, last], { cwd: NAVER_DIR, encoding: "utf8", timeout: 120000 })); } catch (e) { naverErr = String(e.stderr || e.message).split("\n")[0].slice(0, 200); }
  const naverTeam = (k) => (k.startsWith("울산|") ? 3 : /일중|일본어|중국어|일어|중어/.test(k) ? 4 : 2);
  const ok = (r) => r.status === "ok" || r.status === "partial";

  const R = {}, notes = [];
  for (const t of teams) {
    const a = ads.filter((r) => r.team_id === t.id);
    const usd = a.reduce((n, r) => n + Number(r.spend), 0);
    const metaDays = new Set(a.map((r) => r.date));
    const meta = a.length ? Math.round(a.reduce((n, r) => n + Number(r.spend) * fxOf(r.date), 0)) : null;
    const mk = (ch) => { const rs = MKD.totalRows(mkd.filter((r) => r.team_id === t.id && r.channel === ch)).filter(ok); if (!rs.length) return [null, []]; const got = new Set(rs.map((r) => r.date)); return [Math.round(rs.reduce((n, r) => n + (Number(r.metrics?.spend) || 0), 0)), days.filter((d) => !got.has(d))]; };
    const [daangn, dgMiss] = mk("daangn_ad"), [google] = mk("google_ad");
    const nv = Object.entries(naverRaw).filter(([k]) => naverTeam(k) === t.id);
    const naver = naverErr ? null : t.id === 1 ? null : nv.reduce((n, [, v]) => n + v, 0);
    R[t.id] = { name: t.name, meta, usd: +usd.toFixed(2), metaDays: metaDays.size, naver, naverCamps: nv, chatgpt: gpt[t.id] ?? null, daangn, dgMiss, google };
  }
  if (fxEst.length) notes.push(`메타 환율이 없는 날(${[...new Set(fxEst)].map(md).join(", ")})은 앞뒤 날 평균 환율로 계산`);
  if (naverErr) notes.push(`네이버 API 실패 — 네이버는 안 적음: ${naverErr}`);
  for (const t of teams) { const x = R[t.id]; if (x.metaDays && x.metaDays < days.length) notes.push(`${x.name} 메타 하루치 ${x.metaDays}/${days.length}일 (광고 안 돈 날일 수 있음)`); if (x.daangn == null && (x.meta ?? x.naver) != null) notes.push(`${x.name} 당근 광고비가 한 달 내내 마케팅 데이터에 없음 (당근 로그인 풀림?) — 당근 광고센터에서 확인 필요, 안 적음`); if (x.daangn != null && x.dgMiss.length) notes.push(`${x.name} 당근 ${days.length - x.dgMiss.length}/${days.length}일치 — ${spans(x.dgMiss)} 못 읽음 (당근 로그인 풀림 등). 당근 광고센터에서 확인 필요`); }
  if (!Object.keys(gpt).length) notes.push("ChatGPT 금액이 안 넘어옴 — ChatGPT 광고비는 안 적음 (미확인)");

  // 쓰기
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), log = [];
  if (WRITE) for (const t of teams) {
    const x = R[t.id], vals = { meta: x.meta, naver: x.naver, chatgpt: x.chatgpt, daangn: x.daangn, google: x.google };
    if (Object.values(vals).every((v) => v == null)) { log.push(`${x.name}: 광고 데이터 없음 — 안 적음`); continue; }
    let rows = await select("fin_owner", `team_id=eq.${t.id}&month=eq.${month}&select=id,kind,name,amount,note,sort`, "kind,sort");
    if (!rows.length) {
      const prev = await select("fin_owner", `team_id=eq.${t.id}&month=lt.${month}&select=month,kind,name,amount,note,sort`, "month.desc,kind,sort");
      const pm = prev[0]?.month;
      if (pm) { await insert("fin_owner", prev.filter((r) => r.month === pm).map((r) => ({ team_id: t.id, month, kind: r.kind, name: r.name, amount: r.kind === "fixed" ? r.amount : null, note: r.kind === "fixed" ? r.note : "", sort: r.sort }))); log.push(`${x.name}: ${month} 대표 비용 줄이 없어 ${pm} 것을 먼저 복사`); }
      rows = await select("fin_owner", `team_id=eq.${t.id}&month=eq.${month}&select=id,kind,name,amount,note,sort`, "kind,sort");
    }
    const src = { meta: `메타 $${x.usd.toLocaleString("en-US")} × 그날 환율`, naver: "네이버 API·부가세 별도", chatgpt: "ChatGPT 광고 관리자", daangn: x.dgMiss.length ? `당근 ${days.length - x.dgMiss.length}/${days.length}일치 (${spans(x.dgMiss)} 못 읽음)` : "당근", google: "구글" };
    for (const [ch, label] of CH) {
      const v = vals[ch]; if (v == null) continue;
      const note = `월말 확정 ${md(today)} · ${src[ch]}`, row = rows.find((r) => r.kind === "var" && chOf(r.name) === ch);
      if (!row) { const sort = Math.max(0, ...rows.filter((r) => r.kind === "var").map((r) => r.sort)) + 1; await insert("fin_owner", [{ team_id: t.id, month, kind: "var", name: label, amount: v, note, sort }]); rows.push({ kind: "var", name: label, sort }); log.push(`${x.name} ${label}: 줄 새로 넣고 ${won(v)}`); continue; }
      if (row.amount != null && !String(row.note).startsWith("월말 확정") && Number(row.amount) !== v) { log.push(`${x.name} ${row.name}: 직접 적은 ${won(Number(row.amount))} 그대로 둠 (확정값 ${won(v)})`); continue; }
      await patch("fin_owner", `id=eq.${row.id}`, { amount: v, note }); log.push(`${x.name} ${row.name}: ${won(v)}`);
    }
  }

  // 보고 표 (11월 보고와 같은 모양)
  const T = teams.map((t) => R[t.id]), sum = (k) => T.reduce((n, x) => n + (x[k] ?? 0), 0), tot = (x) => ["meta", "naver", "chatgpt", "daangn", "google"].reduce((n, k) => n + (x[k] ?? 0), 0);
  console.log(`## ${month} 광고비 월말 확정${WRITE ? "" : " (미리보기 — 안 적음)"}\n`);
  console.log("| 지점 | 메타 | 네이버 | ChatGPT | 당근 | 구글 | 합계 |\n|---|---|---|---|---|---|---|");
  const usd = (n) => `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`, none = (x) => ["meta", "naver", "chatgpt", "daangn", "google"].every((k) => x[k] == null);
  for (const x of T) console.log(`| ${x.name} | ${won(x.meta)}${x.usd ? ` (${usd(x.usd)})` : ""} | ${won(x.naver)} | ${won(x.chatgpt)} | ${won(x.daangn)} | ${won(x.google)} | **${none(x) ? "데이터 없음" : won(tot(x))}** |`);
  console.log(`| 합계 | **${won(sum("meta"))}** (${usd(sum("usd"))}) | **${won(sum("naver"))}** | **${won(sum("chatgpt"))}** | **${won(sum("daangn"))}** | **${won(sum("google"))}** | **${won(T.reduce((n, x) => n + tot(x), 0))}** |`);
  console.log("\n네이버 캠페인: " + T.filter((x) => x.naverCamps.length).map((x) => `${x.name} = ${x.naverCamps.map(([k, v]) => `${k.split("|")[1]} ${won(v)}`).join(" + ")}`).join(" / "));
  if (notes.length) console.log("\n참고:\n" + notes.map((n) => "- " + n).join("\n"));
  if (log.length) console.log("\n플래너에 적은 것:\n" + log.map((n) => "- " + n).join("\n"));
});

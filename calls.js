// 📞 [전화회신 현황] 탭 (제안 #92 마야) — 조교별 회신 횟수·연락 인원·예약 인원·예약률을 일·주·월로. DB 0116_call_stats
// 숫자는 맥미니(scripts/calls/sync.mjs)가 전산 예약 히스토리에서 한 시간마다 채움. 고객 이름·번호는 없음. 계산은 call-core.js(CLC)
// index.html 의 sb·myRole·previewTeam·teams·esc·toast·fail·today·W 를 씀
(() => {
const CL = (window.CL = { team: null, mode: "month", day: null, rows: [], meta: null });
const V = () => document.getElementById("clView");
const admin = () => myRole === "admin" && !previewTeam;
const MODES = { day: "일", week: "주", month: "월" }, PCT = [3, 5, 7, 10, 15, 20, 25, 30], MIN = [10, 20, 30, 50, 100];
const HUE = ["#3b82f6", "#22a45d", "#f59e0b", "#8b5cf6", "#ec4899", "#14b8a6", "#ef7a5a", "#eab308"]; // 담당자 줄 색 (보낸 화면처럼 사람마다 다르게)
const md = (s) => { const d = W.parse(s); return `${d.getMonth() + 1}/${d.getDate()}`; }, dow = (s) => "일월화수목금토"[W.parse(s).getDay()];
const pct = (r) => { const x = CLC.rate(r); return x == null ? "–" : `${Math.round(x * 10) / 10}%`; };
const goal = () => ({ pct: CL.meta?.pct ?? 5, min_people: CL.meta?.min_people ?? 30 });
try { const m = localStorage.getItem("cl-mode"); if (MODES[m]) CL.mode = m; } catch {}

CL.load = async function () {
  if (admin()) { if (!CL.team) { try { CL.team = +localStorage.getItem("cl-team") || null; } catch {} } if (!teams.some((t) => t.id === CL.team)) CL.team = teams.find((t) => t.name === "울산점")?.id ?? teams[0]?.id ?? null; }
  else CL.team = previewTeam ?? (await sb.rpc("my_team")).data ?? (await sb.rpc("assistant_team")).data ?? null;
  window.linkTeam?.("cl", CL.team); // 🔗 주소에 지점 (#cl/ulsan, 대표만)
  if (!CL.team) { V().innerHTML = `<div class="clbar"><h2>📞 전화회신 현황</h2></div><div class="card mut">지점이 정해져야 볼 수 있어요 — 대표님께 말씀해 주세요</div>`; return; }
  CL.day ??= today();
  const [a, b] = CLC.range(CL.mode, CL.day, W), key = (CL.key = `${CL.team}|${a}|${b}`);
  const [r, m] = await Promise.all([sb.from("call_stats").select("*").eq("team_id", CL.team).gte("day", a).lte("day", b).order("day").order("name"), sb.from("call_meta").select("*").eq("team_id", CL.team).maybeSingle()]);
  if (CL.key !== key || fail(r.error || m.error)) return; // 그새 다른 기간을 눌렀으면 버림
  CL.rows = r.data; CL.meta = m.data; render();
};

function table(rows, hue) {
  const s = CLC.sum(rows), g = goal(), L = s.langs;
  const line = (r, cls, name, style = "") => { const low = !cls && CLC.low(r, g); return `<tr class="${cls}" ${style}>
    <th scope="row">${name}${L.length && r.booked ? `<small class="cllg">${L.filter((k) => r.langs[k]).map((k) => `${esc(k)}&nbsp;${r.langs[k]}`).join(" · ")}</small>` : ""}</th>
    <td>${r.calls}</td><td>${r.people}</td><td class="${r.booked ? "" : "z"}">${r.booked}</td>
    <td>${low ? `<span class="cllow" title="기준 ${g.pct}% 미만">▼ ${pct(r)}</span>` : pct(r)}</td>${L.map((k) => `<td class="lg ${r.langs[k] ? "" : "z"}">${r.langs[k] ?? 0}</td>`).join("")}</tr>`; };
  return `<table class="cltb"><thead><tr><th>담당자</th><th>회신 횟수</th><th>연락 인원</th><th>예약 인원</th><th>예약률</th>${L.map((k) => `<th class="lg">${esc(k)}</th>`).join("")}</tr></thead>
    <tbody>${s.list.map((r) => line(r, "", esc(r.name), `style="--h:${hue(r.name)}"`)).join("")}</tbody><tfoot>${line(s.all, "all", "지점 전체")}</tfoot></table>`;
}
// 월 → 주 → 날짜, 주 → 날짜로 펼쳐 보기 (최근 것부터)
function parts(rows, by, hue) {
  const m = new Map(); for (const r of rows) { const k = by === "week" ? W.monday(r.day) : r.day; m.set(k, [...(m.get(k) ?? []), r]); }
  return [...m].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([, list]) => {
    const s = CLC.sum(list), a = list[0].day, z = list.at(-1).day;
    return `<details class="clpart"><summary><b>${md(a)}(${dow(a)})${z !== a ? ` ~ ${md(z)}(${dow(z)})` : ""}</b><span>연락 ${s.all.people}명 · 예약 ${s.all.booked}명 · ${pct(s.all)}</span></summary>${table(list, hue)}${by === "week" ? parts(list, "day", hue) : ""}</details>`;
  }).join("");
}

function render() {
  const [a, b] = CLC.range(CL.mode, CL.day, W), g = goal(), s = CLC.sum(CL.rows), now = today(), d = W.parse(CL.day), names = s.list.map((r) => r.name), hue = (n) => HUE[names.indexOf(n) % HUE.length];
  const title = CL.mode === "month" ? `${d.getMonth() + 1}월 합계` : CL.mode === "week" ? `${md(a)}(${dow(a)}) ~ ${md(b)}(${dow(b)})` : `${md(a)}(${dow(a)})`;
  const last = CL.rows.at(-1)?.day, at = CL.meta?.synced_at && new Date(CL.meta.synced_at), old = at && Date.now() - at > 24 * 36e5;
  const opt = (list, v, u) => [...new Set([...list, v])].sort((x, y) => x - y).map((x) => `<option value="${x}" ${x === v ? "selected" : ""}>${x}${u}</option>`).join("");
  V().innerHTML = `<div class="clbar"><h2>📞 전화회신 현황</h2>${admin() ? `<select id="clTeam" aria-label="지점">${teams.map((t) => `<option value="${t.id}" ${t.id === CL.team ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select>` : ""}</div>
  <div class="clnotice">📞 전화회신은 광고비를 들여 들어온 소중한 문의입니다. 예약률이 기준(${g.pct}%) 미만이면 회신 재교육이 있을 수 있습니다. 어려운 점은 미리 매니저에게 말해 주세요. 같이 연습해요.</div>
  <div class="clnav"><div class="clseg" role="group" aria-label="기간">${Object.entries(MODES).map(([k, t]) => `<button type="button" data-mode="${k}" class="${k === CL.mode ? "on" : ""}" aria-pressed="${k === CL.mode}">${t}</button>`).join("")}</div>
    <div class="clmv"><button type="button" data-mv="-1" aria-label="이전">‹</button>${a <= now && now <= b ? "" : `<button type="button" data-mv="0">${CL.mode === "day" ? "오늘" : CL.mode === "week" ? "이번 주" : "이번 달"}</button>`}<button type="button" data-mv="1" aria-label="다음" ${b >= now ? "disabled" : ""}>›</button></div></div>
  <div class="card"><h3>${title}</h3>${CL.rows.length ? `<div class="mut">${CL.mode === "day" ? "" : `${md(CL.rows[0].day)} ~ ${md(last)} · 기록 있는 날 ${s.days}일`}</div>
    <div class="clsum"><div><b>${s.all.people}</b><span>연락한 사람</span></div><div><b>${s.all.booked}</b><span>예약</span></div><div><b>${pct(s.all)}</b><span>지점 평균 예약률</span></div></div>
    ${table(CL.rows, hue)}` : `<div class="mut clnone">${at ? "이 기간에는 회신 기록이 없어요." : "이 지점은 아직 전산 회신 기록이 연결되지 않았어요."}</div>`}</div>
  ${CL.mode !== "day" && CL.rows.length ? `<div class="card"><h3>${CL.mode === "month" ? "주간·날짜별 기록" : "날짜별 기록"}</h3>${parts(CL.rows, CL.mode === "month" ? "week" : "day", hue)}</div>` : ""}
  <div class="card clhow">${myRole === "assistant" ? "" : `<div class="clgoal"><label>예약률 기준 <select id="clPct">${opt(PCT, g.pct, "%")}</select> 미만이면 <span class="cllow">▼ 표시</span></label><label>연락 인원 <select id="clMin">${opt(MIN, g.min_people, "명")}</select> 미만이면 표시 안 함</label></div>`}
    <div class="mut">회신 횟수 = 전산에 남긴 기록 수 · 연락 인원 = 그날 연락한 사람 수(주간·월간은 날짜별 인원을 더한 값) · 예약률 = 예약 인원 ÷ 연락 인원. 예약은 전산에 ‘예약 확정’을 남긴 사람 몫으로 셉니다. 지점 전체는 여러 명이 같은 날 연락한 사람을 한 번만 세서 담당자 합보다 적을 수 있어요.</div>
    ${at ? `<div class="mut ${old ? "clold" : ""}">${old ? "⚠️ 하루 넘게 새로 못 읽었어요 · " : ""}전산에서 읽은 때 ${at.toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })} (오전 10시~밤 10시, 한 시간마다)</div>` : ""}</div>`;
}

const root = V();
root.addEventListener("click", (e) => {
  const m = e.target.closest("[data-mode]")?.dataset.mode, mv = e.target.closest("[data-mv]")?.dataset.mv;
  if (m) { CL.mode = m; try { localStorage.setItem("cl-mode", m); } catch {} return CL.load(); }
  if (mv == null) return;
  const [a, b] = CLC.range(CL.mode, CL.day, W);
  CL.day = mv === "0" ? today() : mv === "1" ? [W.add(b, 1), today()].sort()[0] : W.add(a, -1); CL.load();
});
root.addEventListener("change", async (e) => {
  if (e.target.id === "clTeam") { CL.team = +e.target.value; try { localStorage.setItem("cl-team", CL.team); } catch {} return CL.load(); }
  if (e.target.id !== "clPct" && e.target.id !== "clMin") return;
  const g = { pct: +root.querySelector("#clPct").value, min_people: +root.querySelector("#clMin").value };
  const { error } = await sb.from("call_meta").upsert({ team_id: CL.team, ...g }, { onConflict: "team_id" });
  if (!fail(error)) { CL.meta = { ...CL.meta, ...g }; toast("기준을 저장했어요"); } render();
});
})();

// 💼 [재무] 탭 — 지점 재무제표(구글 시트 월 탭)를 플래너로 (DB 0070_fin). 시트 '{YYYYMM} 매출(플래너)'·'{YYYYMM} 비용(플래너)' 탭과 양방향, 플래너가 기준 (planner-fin, 11-02)
// 대표 = 전부 + 📎첨부 열람 / 매니저 = 첨부 열람만 빼고 전부(📎 올리기는 됨) / 조교 = [보기 요청] → 대표 승인 동안 보기만
// 칸을 고치면 바로 저장 → 2.5초 뒤 시트로. 시트에 적은 건 5분마다 들어옴: 새 줄·빈 칸은 플래너로, 플래너 값과 다른 칸은 양쪽에 표시하고 🔀 칸에서 정리. 다른 기기 실시간
// index.html 의 sb·myRole·previewTeam·teams·esc·toast·fail·today·view 를 씀 → window.FN
(() => {
const FN = (window.FN = { team: null, month: null, rows: [], cfg: null, access: null, files: new Map(), plan: [], q: "", f: {}, miss: false, diffOnly: false, shell: "" });
const V = () => document.getElementById("fnView");
const { OPTS, chip, missing, problems, SALE_H, COST_H, SECTIONS, DEPOSIT, isDeposit, BOOK, isBook, MEAL, MEAL_MAX, isMeal, PICK, toNum, normDate, summary, daily, amt, OWN_K, ownSum, ownCarry, LABOR, adExtra, orangeSums } = FNC;
const admin = () => myRole === "admin";
const feePct = () => FN.cfg?.fee_pct ?? 7; // 결제수수료 % (지점 설정, 대표 12-03 5→7)
const jo = () => myRole === "assistant";
const canEdit = () => !jo();
const boss = () => FN.own !== undefined; // 대표·지점 대표(구미 박혁)만 수익·결제수수료를 봄 — 매니저·조교 화면엔 없음 (대표 12-23)
const won = (n) => (n < 0 ? "−" : "") + "₩" + Math.abs(Math.round(n)).toLocaleString("ko-KR");
const fmtNum = (v) => { const n = toNum(v); return n === null ? String(v ?? "") : n.toLocaleString("ko-KR"); };
const ymNow = () => today().slice(0, 7);
const ymAdd = (m, n) => { const d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const ymLabel = (m) => `${+m.slice(0, 4)}년 ${+m.slice(5, 7)}월`;
const NUMK = new Set(["매출", "금액", "근무시간"]);
const COLS = "id, kind, vals, sort, files, updated_by, updated_at, sheet_diff, sheet_flag";
const W_ = { 날짜: 44, 멤버쉽: 58, 매출: 70, 이름: 48, 언어: 46, 거래형태: 84, 결제수단: 70, 카드사: 46, 할부개월: 40, 결제상세: 70, 코멘트: 92, 가입경로: 56, Lv: 28, 전화번호: 88, 상담자: 42, 전산입력: 32, 성별: 28, 나이: 30, 사용처: 200, 금액: 100, 비고: 160, 근무시간: 60 }; // 가장 좁을 때 폭 — 맥북(1440~)에 매출 18칸이 한 화면에
// 매출 표 칸 폭 = 이 달 글자에 딱 맞게, 남는 자리는 전부 코멘트로 (대표 12-24: 멤버쉽·매출 빈칸 줄이고 코멘트 넓게). 폭을 안 적은 칸(코멘트)이 남는 폭을 다 가져감
const ruler = document.createElement("canvas").getContext("2d");
const TIGHT = new Set(["언어", "거래형태", "결제수단", "카드사", "할부개월", "결제상세", "가입경로"]); // 화면이 좁으면 W_ 까지 줄어도 되는 칸. 나머지는 글자가 안 잘리게 그대로
const flips = (r) => ["환불", "시작전환불", "디파짓(가입/환불)"].includes(String(r.vals.거래형태 ?? "").trim()) && (toNum(r.vals.매출) ?? 0) > 0; // 매출 칸에 [−로] 버튼이 붙는 줄
const widthOf = (k, rows) => {
  if (k === "코멘트") return ' class="fncmt"';
  const font = getComputedStyle(document.body).fontFamily, w = (px, x) => { ruler.font = `${px < 12 || k === "매출" || k === "결제상세" ? 600 : 400} ${px}px ${font}`; return ruler.measureText(x.replace(/[\d/-]/g, "0")).width; }; // 표 숫자·줄표·빗금은 폭이 다 같음(0 기준). 날짜 칸에 적힌 안내문처럼 유난히 긴 글 하나 때문에 칸이 커지지 않게 위쪽도 막음
  const head = Math.max(W_[k], ["전산입력", "할부개월"].includes(k) ? 0 : Math.ceil(w(11.5, k) + 6)), n = Math.min(Math.round(W_[k] * (TIGHT.has(k) ? 3 : 1.7)), Math.ceil(Math.max(0, ...rows.map((r) => w(12, showOf(k, r.vals[k] ?? "")) + (OPTS[k] ? 27 : k === "매출" ? 14 : k === "전화번호" ? 17 : 13) + (k === "매출" && flips(r) ? 34 : 0)))));
  const px = pickable(k) ? `max(${head}px, calc(${n}px + var(--pkw)))` : `${Math.max(head, n)}px`; // --pkw = ▾ 자리 (fin.css, 화면 폭마다 다름)
  return ` style="width:${px}${!TIGHT.has(k) ? `;min-width:${px}` : pickable(k) ? `;min-width:min(${px}, calc(${W_[k]}px + var(--pkw)))` : ""}"`; // 언어·가입경로는 좁아져도 '일본어'·'지인소개' 까지는 보이게
};
const safeKey = (name) => { const m = /\.([A-Za-z0-9]{1,8})$/.exec(name || ""); const ext = m ? "." + m[1].toLowerCase() : ""; const base = (name || "file").slice(0, 40).replace(/\.[^.]*$/, "").replace(/[^A-Za-z0-9._-]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, ""); return `${Date.now()}_${base || "file"}${ext}`; }; // Storage 키는 ASCII 만

FN.load = async function () {
  if (admin()) { if (!FN.team) { try { FN.team = +localStorage.getItem("fn-team") || null; } catch {} } if (!teams.some((t) => t.id === FN.team)) FN.team = teams.find((t) => t.name === "대구영어점")?.id ?? teams[0]?.id ?? null; }
  else FN.team = previewTeam ?? (await sb.rpc("my_team")).data ?? (await sb.rpc("assistant_team")).data ?? null;
  if (!FN.month) FN.month = ymNow();
  window.linkTeam?.("fn", FN.team, FN.month); // 🔗 주소에 지점·달 (#fn/ulsan/2026-11, 대표만)
  if (!FN.team) { FN.shell = ""; V().innerHTML = `<div class="fnbar"><h2>💼 재무</h2></div><div class="fnpanel mut">지점이 정해져야 볼 수 있어요 — 대표님께 말씀해 주세요</div>`; return; }
  const t = FN.team, m = FN.month;
  await save.catch(() => {}); // 저장 중인 칸이 끝난 뒤에 읽기
  const e0 = edits;
  const [r, c, a, pl, ow, ad] = await Promise.all([
    sb.from("fin_rows").select(COLS).eq("team_id", t).eq("month", m).is("deleted_at", null).order("sort").order("updated_at"),
    sb.from("fin_config").select("*").eq("team_id", t).maybeSingle(),
    sb.from("fin_access").select("*").eq("team_id", t).maybeSingle(), plans(t, m), own(t, m), jo() ? null : sb.rpc("fin_ads", { t, m })]);
  if ([r, c, a].some((x) => fail(x.error)) || t !== FN.team || m !== FN.month) return;
  let files = new Map();
  if (admin() && r.data.some((x) => x.files)) {
    const f = await sb.from("fin_files").select("*").eq("team_id", t).in("row_id", r.data.filter((x) => x.files).map((x) => x.id)).order("created_at");
    if (!f.error) for (const x of f.data) files.set(x.row_id, [...(files.get(x.row_id) ?? []), x]);
  }
  if (edits !== e0) return FN.load(); // 읽는 사이 칸을 고쳤으면 이 결과는 옛날 것 — 그대로 그리면 방금 쓰고 Tab 으로 떠난 칸이 빈칸으로 보임 (신고 마야)
  recent(t, m);
  Object.assign(FN, { rows: r.data, cfg: c.data, access: a.data, files, plan: pl, own: ow, ads: ad?.error ? null : ad?.data ?? null });
  render();
  listen();
};

// 👆 고르는 목록 재료: 이 지점 지난 두 달 줄의 고르는 칸만 (이름·전화번호는 안 받음). 지점·달마다 한 번, 화면 여는 건 안 기다림
const pasts = new Map();
async function recent(t, m) {
  const k = `${t}|${m}`; if (pasts.has(k) || !canEdit()) return;
  pasts.set(k, []);
  const { data, error } = await sb.from("fin_rows").select(Object.keys(PICK).map((x) => `${x}:vals->>${x}`).join(",")).eq("team_id", t).eq("kind", "sale").is("deleted_at", null).gte("month", ymAdd(m, -2)).lt("month", m).limit(1000);
  if (error) pasts.delete(k); else pasts.set(k, data);
}

// 🔒 대표만 보는 고정비·변동비 (fin_owner, 대표 12-03) — 대표(admin) = 전 지점, 지점 대표(fin_owner_viewers — 구미 박혁) = 그 지점만 (DB 도 같게)
// 볼 수 없으면 undefined(칸 없음), 못 읽으면 null. 이 달 줄이 없으면 가장 최근 달 것을 복사 (고정비 = 금액째, 변동비 = 항목만). 불러오기가 겹쳐도 한 번만 복사
const OWN_COLS = "id, kind, name, amount, note, sort", carried = new Map();
const ownQ = (t, m) => sb.from("fin_owner").select(OWN_COLS).eq("team_id", t).eq("month", m).order("sort").order("id");
async function ownAllowed(t) {
  if (admin()) return true;
  if (jo()) return false;
  const uid = previewTeam ? previewUser : me?.id; // 👀 미리보기 = 보는 그 사람 기준 (지점만 고른 미리보기는 일반 매니저 화면)
  if (!uid) return false;
  const { data } = await sb.from("fin_owner_viewers").select("team_id").eq("user_id", uid).eq("team_id", t).maybeSingle();
  return !!data;
}
async function own(t, m) {
  if (!(await ownAllowed(t))) return undefined;
  const r = await ownQ(t, m);
  if (r.error) return null;
  if (r.data.length) return r.data;
  const k = `${t}|${m}`;
  if (!carried.has(k)) carried.set(k, (async () => {
    const p = await sb.from("fin_owner").select("month").eq("team_id", t).lt("month", m).order("month", { ascending: false }).limit(1);
    if (p.error) return null;
    if (!p.data.length) return [];
    const src = await ownQ(t, p.data[0].month);
    if (src.error) return null;
    const ins = await sb.from("fin_owner").insert(ownCarry(src.data).map((x) => ({ ...x, team_id: t, month: m }))).select(OWN_COLS);
    return ins.error ? null : ins.data.sort((a, b) => a.sort - b.sort || a.id - b.id);
  })());
  const out = await carried.get(k);
  if (out === null) carried.delete(k); // 실패면 다음에 다시
  return out;
}
async function ownSave(inp) {
  const r = FN.own?.find((x) => String(x.id) === inp.dataset.oid); if (!r) return;
  const k = inp.dataset.ok, raw = inp.value.trim(), v = k === "amount" ? (raw === "" ? null : toNum(raw)) : raw;
  const show = (x) => (x == null ? "" : fmtNum(x));
  if (k === "amount" && raw !== "" && v === null) { toast("금액은 숫자만 적어요 (예: 50000)"); inp.value = show(r.amount); return; }
  if (String(v ?? "") === String(r[k] ?? "")) { if (k === "amount") inp.value = show(v); return; }
  const was = r[k]; r[k] = v; if (k === "amount") inp.value = show(v);
  const { error } = await sb.from("fin_owner").update({ [k]: v }).eq("id", r.id);
  if (fail(error)) { r[k] = was; return render(); }
  if (k === "amount") render(); // 합계 다시
}
async function ownAdd(kind) {
  const sort = Math.max(0, ...FN.own.filter((r) => r.kind === kind).map((r) => r.sort)) + 1;
  const { data, error } = await sb.from("fin_owner").insert({ team_id: FN.team, month: FN.month, kind, sort }).select(OWN_COLS).single();
  if (fail(error)) return;
  FN.own.push(data); render();
  V().querySelector(`input[data-oid="${data.id}"][data-ok="name"]`)?.focus();
}
async function ownDel(id) {
  const r = FN.own?.find((x) => String(x.id) === id); if (!r) return;
  if ((r.name || r.amount != null) && !confirm(`'${r.name || "이 줄"}' 줄을 지울까요?\n(이 달에서만 지워져요 · 되살릴 수 없어요)`)) return;
  if (fail((await sb.from("fin_owner").delete().eq("id", r.id)).error)) return;
  FN.own = FN.own.filter((x) => x !== r); render();
}

// 🔁 스탭페이 예정 줄 (대표 11-30): 지난달 날짜의 스탭페이 줄(회차 n/N) → 이 달 같은 날에 다음 회차를 주황 줄로. 저장 안 한 줄이라 합계·시트 밖
// [✓ 결제됨] = 진짜 줄로 넣음(연두) · [✕] = 지운 줄로 넣어 둠(🗑 지운 줄에서 되살리기). 넣는 줄 id = 원래 줄 id 로 정해짐 → 두 번 안 들어가고, 넣은 뒤엔 다시 안 뜸
const stepId = async (src) => {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("step-next:" + src))).slice(0, 16);
  h[6] = (h[6] & 15) | 0x50; h[8] = (h[8] & 63) | 0x80; const x = [...h].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
};
async function plans(t, m) {
  const src = await sb.from("fin_rows").select("id, kind, vals").eq("team_id", t).eq("kind", "sale").is("deleted_at", null).gte("day", ymAdd(m, -1) + "-01").lt("day", m + "-01").filter("vals->>결제수단", "eq", "스탭페이");
  if (src.error) return [];
  const list = (await Promise.all(src.data.map(async (r) => { const vals = FNC.stepNext(r); return vals && { id: await stepId(r.id), vals }; }))).filter(Boolean);
  if (!list.length) return [];
  const had = await sb.from("fin_rows").select("id").in("id", list.map((x) => x.id)); // 이미 ✓·✕ 한 것 (지운 줄 포함)
  if (had.error) return [];
  const done = new Set(had.data.map((x) => x.id));
  return list.filter((x) => !done.has(x.id)).sort((a, b) => a.vals.날짜.localeCompare(b.vals.날짜));
}
// 이 달 표에 같은 이름 스탭페이 줄이 이미 있으면(손으로 적음·시트에서 들어옴) 안 띄움. 덜 쓴 줄·🔀 만 보기 중엔 숨김, 🔍·골라 보기는 똑같이
const planRows = () => {
  if (FN.miss || FN.diffOnly) return [];
  const has = new Set(FN.rows.filter((r) => r.kind === "sale" && String(r.vals.결제수단 ?? "").trim() === "스탭페이").map((r) => String(r.vals.이름 ?? "").trim()));
  return FN.plan.filter((x) => !has.has(String(x.vals.이름 ?? "").trim()) && hit(x.vals) && fOk({ kind: "sale", vals: x.vals }));
};
async function planDo(b, ok) {
  const x = FN.plan.find((y) => y.id === b.dataset.pid); if (!x) return;
  if (!ok && !confirm(`${x.vals.이름 || "이 회원"} 님 ${shortDay(x.vals.날짜)} 스탭페이 결제가 안 된 걸로 할까요?\n(회원이 그만둔 경우 등 — 🗑 지운 줄에서 되살릴 수 있어요)`)) return;
  b.disabled = true;
  const sort = Math.max(FN.lastSort?.sale ?? 0, ...FN.rows.filter((r) => r.kind === "sale").map((r) => r.sort)) + 1; (FN.lastSort ??= {}).sale = sort;
  const { data, error } = await sb.from("fin_rows").insert({ id: x.id, team_id: FN.team, month: FN.month, kind: "sale", vals: x.vals, sort, ...(ok ? {} : { deleted_at: new Date().toISOString() }) }).select(COLS).single();
  if (error?.code === "23505") { toast("다른 분이 이미 처리했어요"); return FN.load(); }
  if (fail(error)) { b.disabled = false; return; }
  edits++; FN.plan = FN.plan.filter((y) => y.id !== x.id);
  if (ok) { FN.rows.push(data); queueSync(); }
  render(); toast(ok ? "✓ 매출 표에 넣었어요 — 이제 합계·시트에도 들어가요" : "✕ 이번 달은 뺐어요");
}

// ⚡ 실시간: 다른 사람·시트가 바꾸면 다시 읽기 — 칸에 적는 중이면 칸을 떠날 때
// 지금 보는 지점만 받음(다른 지점 고친 것까지 받아 다시 그리던 것), 내용(vals)이 내 화면과 같은 줄 소식(내가 저장한 것·시트 맞춤 표시)은 건너뜀
let chan = null, chanTeam = null, dirty = false, composing = false, pendingRender = false;
function listen() {
  if (chan && chanTeam === FN.team) return;
  if (chan) sb.removeChannel(chan);
  const soon = () => { clearTimeout(soon.t); soon.t = setTimeout(() => { if (view !== "fn") return; if (V().contains(document.activeElement) && document.activeElement.matches("input")) dirty = true; else FN.load(); }, 400); };
  const same = (p) => { const n = p.new, r = n?.id && FN.rows.find((x) => x.id === n.id); return p.eventType === "UPDATE" && r && !n.deleted_at && n.month === FN.month && sameVals(n.vals, r.vals) && n.sheet_flag === r.sheet_flag && JSON.stringify(n.sheet_diff) === JSON.stringify(r.sheet_diff); };
  const sameVals = (a = {}, b = {}) => { const ka = Object.keys(a).filter((k) => a[k] !== ""), kb = Object.keys(b).filter((k) => b[k] !== ""); return ka.length === kb.length && ka.every((k) => String(a[k]) === String(b[k] ?? "")); }; // DB(jsonb)는 칸 순서가 달라서 칸별로 비교
  chanTeam = FN.team; chan = sb.channel(`fn:${FN.team}`);
  for (const tb of ["fin_rows", "fin_config", "fin_access"]) chan.on("postgres_changes", { event: "*", schema: "public", table: tb, filter: `team_id=eq.${FN.team}` }, (p) => { if (tb === "fin_rows" && same(p)) return; soon(); });
  chan.subscribe();
}

// 🔄 고친 뒤 2.5초 모아서 시트로
// 고친 지점·달을 기억해 둠 → 그 사이 달을 넘겨도 고친 달로 보냄
const pend = new Map();
function queueSync() {
  if (!FN.cfg?.sheet_id) return;
  pend.set(`${FN.team}|${FN.month}`, [FN.team, FN.month]); clearTimeout(queueSync.t);
  queueSync.t = setTimeout(() => { const list = [...pend.values()]; pend.clear(); for (const [t, m] of list) syncNow(false, t, m); }, 2500);
}
async function syncNow(loud, team = FN.team, month = FN.month) {
  if (!FN.cfg?.sheet_id) return loud && toast("⚙️ 시트 설정에서 구글 시트 주소부터 넣어 주세요");
  const st = V().querySelector("#fnSync"); if (st) st.textContent = "🔄 시트와 맞추는 중…";
  const { data, error } = await sb.functions.invoke("planner-fin", { body: { action: "sync", team, month } });
  const err = error?.message ?? data?.error;
  if (err) { if (st) st.textContent = "⚠️ 시트 연동 실패"; return loud && toast("시트 연동 실패: " + err); }
  if (loud) { const n = (k) => (data?.sale?.[k] ?? 0) + (data?.cost?.[k] ?? 0); toast(`🔄 플래너 → 시트 ${n("toSheet")}줄 · 시트 → 플래너 ${n("fromSheet")}줄${n("removed") ? ` · 시트에서 ${n("removed")}줄 지움` : ""}`); }
  FN.load();
}

const diffKeys = (r) => Object.keys(r.sheet_diff ?? {});
const hasDiff = (r) => !!r.sheet_flag || diffKeys(r).length > 0;
const hit = (vals) => { const q = FN.q.trim().toLowerCase(); return !q || Object.values(vals).some((v) => String(v).toLowerCase().includes(q)); };
const visible = () => FN.q.trim() ? FN.rows.filter((r) => hit(r.vals)) : FN.rows;
// 🔽 매출 표 거래형태·멤버쉽 골라 보기 (제안 세연 #66) — 이 달 매출 줄에 있는 값으로 목록
const FK = ["거래형태", "멤버쉽"];
const fOk = (r) => r.kind !== "sale" || FK.every((k) => !FN.f[k] || String(r.vals[k] ?? "").trim() === FN.f[k]);
const fSel = () => FK.map((k) => { const vs = [...new Set(FN.rows.filter((r) => r.kind === "sale").map((r) => String(r.vals[k] ?? "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ko")); if (FN.f[k] && !vs.includes(FN.f[k])) vs.push(FN.f[k]);
  return `<select class="fnfsel ${FN.f[k] ? "on" : ""}" data-f="${k}" title="${k}만 골라 보기"><option value="">${k} 전체</option>${vs.map((v) => `<option ${v === FN.f[k] ? "selected" : ""}>${esc(v)}</option>`).join("")}</select>`; }).join("");
const sorted = (kind) => visible().filter((r) => r.kind === kind && fOk(r) && (!FN.miss || missing(r).length) && (!FN.diffOnly || hasDiff(r))).sort((a, b) => a.sort - b.sort || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)); // 같은 순서 번호끼리는 id 로 — 고친 시각(updated_at)으로 하면 칸을 고칠 때마다 줄이 서로 자리를 바꿈 (신고 세연)

function render() {
  const sk = `${FN.team}|${FN.month}|${myRole}`;
  if (FN.shell !== sk) { FN.shell = sk; V().innerHTML = shell(); }
  const box = V().querySelector("#fnBody");
  const gate = jo() && FN.access?.status !== "open";
  V().querySelector("#fnQ")?.classList.toggle("hidden", gate);
  if (gate) { box.innerHTML = joGate(); return renderStatus(); }
  // 다시 그려도 적던 자리 그대로: 표 스크롤(가로·세로) + 지금 적고 있는 칸(포커스·글자·커서) — 안 하면 몇 자 치다 표가 맨 위로 튐 (신고 세연)
  const a = document.activeElement, cur = box.contains(a) && a.matches?.("input[data-id][data-k], select[data-id][data-k], input[data-oid][data-ok]") ? { sel: a.dataset.oid ? `input[data-oid="${a.dataset.oid}"][data-ok="${a.dataset.ok}"]` : `input[data-id="${a.dataset.id}"][data-k="${a.dataset.k}"], select[data-id="${a.dataset.id}"][data-k="${a.dataset.k}"]`, v: a.value, s: a.selectionStart, e: a.selectionEnd, m: a.inputMode } : null;
  // ↑ 입력칸만 — [플래너 값 유지] 버튼도 data-id·data-k 가 있어 칸으로 착각 → 그 칸에 빈 값을 넣고 떠날 때 저장하던 것 (신고 마야)
  if (cur && composing) { pendingRender = true; return; } // 한글 조합 중엔 조합 끝나고 그림
  const keep = [...V().querySelectorAll(".fnscroll")].map((x) => [x.scrollLeft, x.scrollTop]);
  box.innerHTML = summaryHtml() + ownHtml() + adsHtml() + (canEdit() ? diffHtml() : "") + (admin() ? accessHtml() : "") + saleHtml() + bookHtml() + mealHtml() + costHtml() + depositHtml() + dailyHtml();
  V().querySelectorAll(".fnscroll").forEach((x, i) => { if (keep[i]) [x.scrollLeft, x.scrollTop] = keep[i]; });
  // pend = 다시 그리기 전에 적던 글자 → 칸 떠날 때 저장 (프로그램으로 넣은 값엔 change 가 안 와서)
  const el = cur && box.querySelector(cur.sel);
  if (el) { if (el.value !== cur.v) { el.value = cur.v; el.dataset.pend = 1; } if (cur.m) el.inputMode = cur.m; el.focus({ preventScroll: true }); try { if (cur.s != null) el.setSelectionRange(cur.s, cur.e); } catch {} }
  renderStatus(); pinHeads(); paintSel(); placePick();
}
// 매출·비용 표(.fnfull)는 페이지째 스크롤 → 머리줄을 상단 바 밑에 붙임. 가로 스크롤 칸 안이라 sticky 가 안 먹어서 직접 옮김
function pinHeads() {
  const top = Math.max(0, document.querySelector("header").getBoundingClientRect().bottom);
  V()?.querySelectorAll(".fnfull").forEach((w) => {
    const th = w.querySelector("thead"), r = w.getBoundingClientRect();
    th.style.transform = `translateY(${Math.max(0, Math.min(top - r.top, r.height - th.offsetHeight))}px)`;
  });
}
addEventListener("scroll", pinHeads, { passive: true });
addEventListener("resize", pinHeads);
function renderStatus() {
  const st = V().querySelector("#fnSync"); if (!st) return;
  const c = FN.cfg;
  st.innerHTML = !c?.sheet_id ? (admin() ? "시트 연동 꺼짐 — ⚙️ 시트 설정" : "시트 연동 전")
    : c.last_error ? `<span class="fnerr" title="${esc(c.last_error)}">⚠️ 시트 연동 문제 — ${esc(c.last_error.slice(0, 60))}</span>`
    : `🔗 <a href="https://docs.google.com/spreadsheets/d/${esc(c.sheet_id)}/edit" target="_blank" rel="noopener">구글 시트</a> ${c.last_sync ? new Date(c.last_sync).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }) + " 맞춤" : ""}`;
}
function shell() {
  return `<div class="fnbar"><h2>💼 재무 <small class="mut">${jo() ? "보기만 (대표님 승인)" : "입력은 여기 먼저 → 우리 재무 시트 → 팔로 전체 재무제표(전화번호 제외)로 자동으로 넘어가요"}</small></h2>
    <div class="fnrow">${admin() ? `<select id="fnTeam">${teams.map((t) => `<option value="${t.id}" ${t.id === FN.team ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select>` : ""}
      <button class="btn ghost" data-act="prev">‹</button><b class="fnym">${ymLabel(FN.month)}</b><button class="btn ghost" data-act="next">›</button>
      ${FN.month !== ymNow() ? `<button class="btn ghost" data-act="now">이번 달</button>` : ""}</div></div>
  <div class="fnrow fntools"><span id="fnSync" class="mut"></span>${jo() ? "" : `<button class="btn ghost" data-act="sync" title="지금 시트와 맞춰요 (평소엔 5분마다 자동). 플래너에서 고친 건 시트로, 시트의 새 줄·빈 칸은 플래너로, 플래너 값과 다른 칸은 🔀 표시">🔄 지금 맞추기</button>`}${jo() ? "" : `<button class="btn ghost" data-act="trash" title="이 달에 지운 줄 보기 · 되살리기 (지운 바로 뒤엔 ${MK}Z 로도 돼요)">🗑 지운 줄</button>`}${admin() ? `<button class="btn ghost" data-act="cfg">⚙️ 시트 설정</button>` : ""}
    <input id="fnQ" type="search" placeholder="🔍 이름·전화번호·사용처 찾기" value="${esc(FN.q)}"></div>
  ${canEdit() ? helpHtml() : ""}<div id="fnBody"></div>`;
}
// ⌨️ 사용법 상자 (사용자 지시 11-08: 화면에 사용법 다). 처음엔 펼침, 접으면 기억
function helpHtml() {
  let open = true; try { open = localStorage.getItem("fn-help") !== "0"; } catch {}
  const k = (x) => `<kbd>${x}</kbd>`;
  return `<details class="fnhelp" ${open ? "open" : ""}><summary>⌨️ 사용법 · 단축키 <small class="mut">(엑셀·구글 시트처럼)</small></summary><ul>
    <li><b>범위 고르기</b> 칸을 누른 채 끌거나, 칸을 누르고 다른 칸을 ${k("Shift")}+클릭 → 그만큼 파랗게 골라져요 (${k("Esc")}로 풀기)</li>
    <li><b>복사</b> ${k(MK + "C")} → 고른 범위가 복사돼요 (안 골랐으면 누른 칸 하나, 점선 표시). 줄 전체는 그 줄 칸에서 ${k(MK + "Shift+C")}. 칸 글자 일부만은 마우스로 글자를 끌어서 고른 뒤 ${k(MK + "C")}</li>
    <li><b>붙이기</b> 붙일 칸에서 ${k(MK + "V")} → 그 칸부터 옆 칸·아래 줄로 채워져요 (▾ 고르는 칸도 돼요). 줄이 모자라면 새 줄을 넣고, 이미 적힌 칸을 여러 개 덮을 땐 먼저 물어봐요. 구글 시트에서 복사한 범위도 돼요 (줄 전체면 첫 칸부터)</li>
    <li><b>줄 넣기</b> 줄 오른쪽 끝 ${k("＋")} = 바로 아래에 빈 줄 (칸에서 ${k(MK + "Enter")}) · ${k("⧉")} = 이 줄을 복사해서 바로 아래에 (${k(MK + "Shift+Enter")}) · ${k("🗑")} = 줄 지우기 (시트에서도 지워져요). 여러 줄을 끌어서 고른 뒤 그 안의 ${k("🗑")} 를 누르면 고른 줄을 한 번에 지워요</li>
    <li><b>지운 줄 되살리기</b> 지운 바로 뒤 ${k(MK + "Z")} (칸 밖에서) · 지난 것은 위 ${k("🗑 지운 줄")} 에서 골라 되살려요 (시트에도 다시 써져요)</li>
    <li><b>칸 옮기기</b> ${k("↑")}${k("↓")} 위아래 줄 · ${k("Enter")} 아래 줄 (${k("Shift+Enter")} 위) · ${k("←")}${k("→")} 글 끝에서 옆 칸</li>
    <li><b>👆 눌러서 고르기</b> 날짜 칸을 누르면 달력, 멤버쉽·언어·가입경로·Lv·상담자·전산입력·성별·나이 칸을 누르면 목록이 떠요. 목록에 없는 건 그 칸에 그냥 적으면 되고, 적은 건 다음 줄부터 목록에 나와요</li>
    <li><b>저장</b> 칸을 고치면 바로 저장되고 몇 초 뒤 우리 재무 시트로 넘어가요. 시트에 적은 건 5분마다 들어와요</li>
    <li><b>🔀 시트와 플래너가 다를 때</b> 플래너가 기준이에요 — 시트에서 이미 적힌 칸을 고치면 5분 안에 플래너 값으로 자동으로 되돌아가요 (고치려면 플래너에서). 시트에서 빈 칸을 채운 건 플래너로 들어와요. 시트에서 새로 적은 줄·지운 줄만 위에 알려 줘요</li>
    <li><b>🔁 스탭페이 주황 줄</b> 지난달 스탭페이 줄의 다음 회차가 이 달 같은 날에 주황으로 떠요 (회차는 멤버쉽·코멘트에 <b>2/6</b> 처럼 — 안 적으면 ⚠️). 결제됐으면 ${k("✓ 결제됨")} → 매출에 들어가요 · 안 됐으면 ${k("✕")} · 누르기 전엔 합계·시트에 안 들어가요. <b>새 스탭페이</b>는 ${k("🔁 + 스탭페이 신규")} (또는 결제수단에서 스탭페이 고르기) → 총 금액·개월만 적으면 매달 금액·회차가 들어가요</li>
    <li><b>📎 첨부</b> 영수증·증빙을 올려요${admin() ? "" : " (열어 보는 건 대표님만)"} · <b>⚠️ 덜 쓴 줄</b> 주황 테두리 칸 = 꼭 적어야 할 칸</li>
  </ul></details>`;
}
function joGate() {
  const s = FN.access?.status;
  return `<section class="fnpanel fngate"><div style="font-size:34px">🔒</div><b>재무는 대표님이 승인해야 볼 수 있어요</b>
    ${s === "requested" ? `<div class="mut">요청을 보냈어요 — 대표님 승인을 기다리는 중이에요</div>` : `<button class="btn" data-act="request">재무 보기 요청</button><div class="mut">승인되면 이 지점 조교 링크로 볼 수 있어요 (보기만)</div>`}</section>`;
}
function summaryHtml() {
  const s = summary(visible(), feePct());
  const card = (k, v, cls = "") => `<div class="fncard ${cls}"><small>${k}</small><b>${won(v)}</b></div>`;
  const o = orangeSums(visible(), FN.q.trim() ? [] : onlineAds()), or = (k, v) => `<div class="fncard or"><small>${k}</small><b>${v == null ? "아직 없음" : won(v)}</b></div>`; // 찾는 중엔 찾은 줄만 셈. 조교에겐 온라인 광고비가 안 보여서 이 두 칸도 없음
  const top = `<section class="fncards fnmgr">${card("매출 (+)", s.plus)}${card("환불 (−)", s.minus, "neg")}${card("순매출", s.net, s.net < 0 ? "neg" : "pos net")}${card("비용 합계", s.cost)}${jo() ? "" : or("광고비 합계", o.ads) + or("인건비 합계", o.labor)}${boss() ? card(`결제수수료 ${feePct()}%`, s.fee) : ""}${s.book ? card("교재값 (+)", s.book) : ""}${boss() ? card("수익", s.profit, s.profit < 0 ? "neg" : "pos") : ""}</section>`;
  if (!FN.own) return top;
  const f = ownSum(FN.own, "fixed"), v = ownSum(FN.own, "var"), fin = s.profit - f - v; // 🔒 대표만: 위 수익 − 대표 고정비 − 대표 변동비
  return top + `<section class="fncards fnowncards">${card("🔒 수익 (위)", s.profit, s.profit < 0 ? "neg" : "")}${card("− 대표 고정비", f)}${card("− 대표 변동비", v)}${card("= 🔒 최종 수익", fin, fin < 0 ? "neg" : "pos")}</section>`;
}
// 📣 매니저가 보는 우리 지점 광고비 (대표 12-23) — 대표만 보는 비용 표의 광고비 줄 이름·금액만, 보기 전용 (DB fin_ads). 대표는 아래 표에서 봄
const onlineAds = () => (FN.own ? FN.own.filter((r) => r.kind === "var" && /광고/.test(r.name)) : FN.ads) ?? [];
function adsHtml() {
  if (boss() || !FN.ads) return "";
  const rs = adExtra(FN.rows, FN.ads), sum = rs.reduce((n, r) => n + Number(r.amount), 0);
  if (!rs.length && FN.ads.some((r) => r.amount != null)) return ""; // 다 비용 표에 이미 적힌 매체
  return `<section class="fnpanel fnads"><div class="fngbar"><h3>📣 온라인 광고비 ${rs.length ? `<b>${won(sum)}</b>` : ""} <small class="mut">보기만 돼요 · 위 광고비 합계에 들어가고 비용 합계엔 안 들어가요 · 한 달 금액은 다음 달 1일에 들어와요</small></h3></div>
    ${rs.length ? `<div class="fncards fnmgr">${rs.map((r) => `<div class="fncard or"><small>${esc(r.name)}</small><b>${won(Number(r.amount))}</b></div>`).join("")}</div>` : `<p class="mut">이 달 온라인 광고비는 아직 안 적혔어요 — 위에서 지난달로 넘기면 볼 수 있어요</p>`}</section>`;
}
// 🔒 대표만 보는 비용 표 (고정비 | 변동비 나란히) — 칸은 data-oid·data-ok (매출·비용 표의 data-id·data-k 와 안 섞이게: 저장·범위 복사·방향키는 그 표들 것)
function ownHtml() {
  if (FN.own === undefined) return ""; // 볼 수 없는 사람
  if (!FN.own) return `<section class="fnpanel mut">🔒 대표 비용 표를 못 읽었어요 — 잠시 뒤 다시 열어 주세요</section>`;
  const tbl = (kind) => {
    const rs = FN.own.filter((r) => r.kind === kind);
    return `<div class="fnown"><div class="fnownh"><b>${OWN_K[kind]}</b><span>${won(ownSum(rs, kind))}</span><small class="mut">${rs.length}개</small><button class="btn ghost" data-act="own-add" data-kind="${kind}">+ 줄</button></div>
      <table class="fnotbl"><thead><tr><th>항목</th><th>금액</th><th>비고</th><th></th></tr></thead><tbody>
      ${rs.map((r) => `<tr${/광고|인건비|급여/.test(r.name) ? ' class="or"' : ""}><td><input data-oid="${r.id}" data-ok="name" value="${esc(r.name)}" placeholder="항목 이름"></td><td><input class="num" inputmode="numeric" data-oid="${r.id}" data-ok="amount" value="${r.amount == null ? "" : fmtNum(r.amount)}" placeholder="금액"></td><td><input data-oid="${r.id}" data-ok="note" value="${esc(r.note)}"></td><td><button data-act="own-del" data-oid="${r.id}" title="줄 지우기 (이 달만)">🗑</button></td></tr>`).join("") || `<tr><td colspan="4" class="mut fnnone">아직 없어요 — 오른쪽 위 + 줄</td></tr>`}
      </tbody></table></div>`;
  };
  return `<section class="fnpanel fnownp"><div class="fngbar"><h3>🔒 대표만 보는 비용 <small class="mut">매니저·조교 화면, 지점 시트, 본사 재무제표엔 안 나가요 (광고비 이름·금액만 그 지점 매니저도 봐요) · 다음 달을 처음 열면 고정비는 금액째, 변동비는 항목만 넘어가요 · 광고비(메타·네이버·ChatGPT·당근·구글)는 매달 1일 Claude가 지난달 확정값을 적어요 (비고 '월말 확정')</small></h3></div>
    <div class="fnowngrid">${tbl("fixed")}${tbl("var")}</div></section>`;
}
// 🔀 시트와 다른 곳: 칸마다 두 값을 보여 주고 정리. 정리 전 합계는 플래너 값
const whoOf = (r) => r.kind === "sale" ? `매출 · ${[shortDay(String(r.vals.날짜 ?? "")), r.vals.이름].filter(Boolean).join(" ") || "(이름 없음)"}` : `비용 · ${[r.vals.구분, r.vals.사용처].filter(Boolean).join(" ") || "(사용처 없음)"}`;
const twoVals = (k, x) => `시트 <mark>${esc(x.sheet === "" ? "(빈 칸)" : showOf(k, x.sheet))}</mark> · 플래너 <mark>${esc(x.planner === "" ? "(빈 칸)" : showOf(k, x.planner))}</mark>`;
function diffHtml() {
  const rows = FN.rows.filter(hasDiff), cells = rows.reduce((n, r) => n + diffKeys(r).length, 0), fresh = rows.filter((r) => r.sheet_flag === "new").length;
  if (!rows.length) { FN.diffOnly = false; return ""; }
  const li = (r, what, btns) => `<li><span class="fnwho">${esc(whoOf(r))}</span> <span>${what}</span> <span class="fnresb">${btns}</span></li>`;
  const res = (r, k, use, lab, cls = "ghost") => `<button class="btn ${cls}" data-act="res" data-id="${r.id}" ${k ? `data-k="${esc(k)}"` : ""} ${use ? `data-use="${use}"` : ""}>${lab}</button>`;
  const items = rows.map((r) => [
    r.sheet_flag === "new" ? li(r, "시트에서 새로 적은 줄", res(r, null, null, "확인")) : "",
    r.sheet_flag === "gone" ? li(r, "시트에서 지운 줄 (시트에 다시 붙였어요)", `<button class="btn ghost" data-act="del" data-id="${r.id}">플래너에서도 지우기</button>${res(r, null, null, "유지")}`) : "",
    ...diffKeys(r).map((k) => li(r, `<b>${esc(k)}</b> ${twoVals(k, r.sheet_diff[k])}`, res(r, k, "sheet", "시트 값으로") + res(r, k, "planner", "플래너 값 유지"))),
  ].join("")).join("");
  return `<section class="fnpanel fndiffp"><div class="fngbar"><h3>🔀 시트와 다른 곳 <small class="mut">${cells ? `다른 칸 ${cells}개` : ""} · 합계는 플래너 값 기준</small></h3>
      <button class="btn ghost fnmissbtn ${FN.diffOnly ? "on" : ""}" data-act="diffonly">${FN.diffOnly ? "✕ 모두 보기" : "이 줄만 표에서 보기"}</button>${fresh > 1 ? `<button class="btn ghost" data-act="resnew">새 줄 ${fresh}개 전부 확인</button>` : ""}</div>
    <ul class="fndifflist">${items}</ul></section>`;
}
function accessHtml() {
  const s = FN.access?.status ?? "closed", name = teams.find((t) => t.id === FN.team)?.name ?? "";
  const lab = { closed: "🔒 꺼짐", requested: "🙋 보기 요청 왔어요", open: "🔓 보는 중" }[s];
  return `<section class="fnpanel fnacc ${s}"><b>🧑‍🎓 ${esc(name)} 조교 보기</b><span>${lab}${s === "requested" && FN.access.requested_at ? ` <small class="mut">${new Date(FN.access.requested_at).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}</small>` : ""}</span>
    ${s !== "open" ? `<button class="btn" data-act="acc" data-s="open">${s === "requested" ? "승인" : "열어 주기"}</button>` : ""}${s !== "closed" ? `<button class="btn ghost" data-act="acc" data-s="closed">${s === "requested" ? "거절" : "닫기"}</button>` : ""}
    <small class="mut">열면 이 지점 조교 링크로 매출·비용을 볼 수 있어요 (고치기·📎 첨부는 안 됨)</small></section>`;
}
// 줄 표시: ⚠️ 덜 쓴 줄(주황 띠) + 💚 스탭페이 줄(연두 — 울산 시트에서 손으로 칠하던 색)
const trOf = (r) => {
  const p = problems(r), m = p.map((x) => x[0]), step = r.kind === "sale" && String(r.vals.결제수단 ?? "").trim() === "스탭페이";
  const cls = [m.length && "fnmiss", step && "fnstep", r.sheet_flag && `fn${r.sheet_flag}`].filter(Boolean).join(" ");
  return [m, `<tr data-row="${r.id}" class="${cls}"${m.length ? ` title="⚠️ 확인할 칸: ${esc(p.map(([k, w]) => `${k}(${w})`).join(", "))}"` : ""}>`];
};
const pickable = (k) => k === "날짜" || !!PICK[k];
const missBtn = (n) => `<button class="btn ghost fnmissbtn ${FN.miss ? "on" : ""}" data-act="miss" title="꼭 있어야 할 칸(날짜·멤버쉽·매출·이름·거래형태·결제수단·상담자, 카드면 카드사·할부, 가입이면 전화번호·가입경로 / 비용은 사용처·금액, 회식비는 사유까지)이 빈 줄 + 금액이 숫자가 아니거나 환불인데 + 금액인 줄">${FN.miss ? "✕ 모두 보기" : `⚠️ 덜 쓴·확인할 줄 <b>${n}</b>`}</button>`;
const clip = (r) => jo() ? "" : `<td class="fnclip"><button data-act="files" data-id="${r.id}" title="${admin() ? "📎 첨부 보기·올리기" : "📎 올리기 (열람은 대표님만)"}">📎${r.files ? `<i>${r.files}</i>` : ""}</button></td>`;
const del = (r) => canEdit() ? `<td class="fndel"><button data-act="below" data-id="${r.id}" title="바로 아래에 빈 줄 넣기 (칸에서 ⌘/Ctrl+Enter)">＋</button><button data-act="dup" data-id="${r.id}" title="이 줄 통째로 복사해서 바로 아래에 (칸에서 ⌘/Ctrl+Shift+Enter)">⧉</button><button data-act="del" data-id="${r.id}" title="줄 지우기">🗑</button></td>` : "";
const shortDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && v.slice(0, 4) === FN.month.slice(0, 4) ? v.slice(5).replace("-", "/") : v;
const showOf = (k, v) => NUMK.has(k) ? fmtNum(v) : k === "날짜" ? shortDay(String(v)) : String(v);
function cellIn(r, k, need) {
  const dx = r.sheet_diff?.[k], nd = (need ? " fnneed" : "") + (dx ? " fndiff" : "");
  const dt = dx ? `🔀 시트: ${dx.sheet === "" ? "(빈 칸)" : showOf(k, dx.sheet)} / 플래너: ${dx.planner === "" ? "(빈 칸)" : showOf(k, dx.planner)}` : "";
  const v = r.vals[k] ?? "", show = showOf(k, v), neg = NUMK.has(k) && (toNum(v) ?? 0) < 0;
  if (OPTS[k]) { // ▾ 시트처럼 고르는 칸
    const c = chip(k, show);
    if (!canEdit()) return `<td class="${nd}" title="${esc(dt)}">${show ? `<span class="fnchip ${c}">${esc(show)}</span>` : ""}</td>`;
    const list = show && !OPTS[k].includes(show) ? [...OPTS[k], show] : OPTS[k];
    return `<td class="${nd}" title="${esc(dt)}" style="min-width:${W_[k] ?? 80}px"><select data-id="${r.id}" data-k="${k}" class="fnchip ${c}"><option value=""></option>${list.map((o) => `<option ${o === show ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></td>`;
  }
  if (!canEdit()) return `<td class="${NUMK.has(k) ? "num" : ""} ${neg ? "neg" : ""}${nd}" title="${esc(dt)}">${esc(show)}</td>`;
  // 환불·시작전환불·디파짓(가입/환불)인데 매출이 + 면 칸을 주황으로 + [−로] 버튼 (신고 11-10). 환불정산은 + 가 맞아서 뺌 (신고 마야 11-10)
  const flip = k === "매출" && flips(r);
  const why = k === "비고" && need && isMeal(r); // 🍽 회식비 사유 안 적음 = 빨강 (대표 12-24)
  const step = k === "매출" && FNC.stepNoTurn(r); // 🔁 스탭페이인데 회차 없음 → 총액을 적었을 수 있어서 입력 창 버튼 (대표 12-12)
  return `<td class="${nd}${why ? " fnwhy" : ""}${flip || step ? " fnflip" : ""}" style="min-width:${(W_[k] ?? 80) + (step ? 60 : 0)}px">${flip || step ? "<span class=fnflipw>" : ""}<input size="1" data-id="${r.id}" data-k="${k}" value="${esc(show)}" title="${esc(dt || String(v))}" class="${NUMK.has(k) ? "num" : ""} ${neg ? "neg" : ""}${pickable(k) ? " fnp" : ""}" ${NUMK.has(k) ? 'inputmode="decimal"' : pickable(k) && TOUCH ? 'inputmode="none"' : ""}${why ? ' placeholder="사유를 꼭 적어 주세요 (누구와 · 무엇을)"' : ""}>${flip ? `<button data-act="neg" data-id="${r.id}" title="환불이면 − 금액이에요 · 누르면 −${esc(show)} 로 바꿔요 (가입 디파짓이면 그대로 두세요)">−로</button></span>` : step ? `<button data-act="step" data-id="${r.id}" title="스탭페이 총 금액·개월을 적으면 이번 달 매출(매달 받는 금액)과 회차(1/6)를 넣어요 → 다음 달부터 자동으로 떠요">🔁 입력</button></span>` : ""}</td>`;
}
const planTr = (x) => `<tr class="fnplan" title="🔁 스탭페이 다음 회차 예정 — 결제됐으면 [✓ 결제됨] (누르기 전엔 합계·시트에 안 들어가요)">${SALE_H.map((k, i) => `<td class="${NUMK.has(k) ? "num" : k === "코멘트" ? "fnlong" : ""}"${k === "코멘트" ? ` title="${esc(x.vals[k] ?? "")}"` : ""}>${i ? "" : "🔁"}${esc(showOf(k, x.vals[k] ?? ""))}</td>`).join("")}${canEdit() ? `<td class="fnplanb" colspan="2"><button class="btn" data-act="plan-ok" data-pid="${x.id}">✓ 결제됨</button><button class="btn ghost" data-act="plan-no" data-pid="${x.id}" title="결제가 안 됐어요 (회원이 그만둠 등) — 🗑 지운 줄에서 되살릴 수 있어요">✕</button></td>` : ""}</tr>`;
function saleHtml() {
  const rows = sorted("sale"), s = summary(rows, 0), pl = planRows(), ps = pl.reduce((n, x) => n + (toNum(x.vals.매출) ?? 0), 0);
  return `<section class="fnpanel"><div class="fngbar"><h3>매출 <small class="mut">${rows.length}건 · ${won(s.net)}</small>${pl.length ? ` <button class="btn ghost fnplango" data-act="plan-go" title="표 아래 주황 줄 — 결제됐으면 ✓ 결제됨">🔁 스탭페이 예정 ${pl.length}건 · ${won(ps)} <small>(합계 밖)</small></button>` : ""}</h3>${fSel()}${missBtn(visible().filter((r) => r.kind === "sale" && missing(r).length).length)}${canEdit() ? `<button class="btn ghost fnstepnew" data-act="step-new" title="스탭페이 할부 결제 — 총 금액·개월만 적으면 이번 달 매출(매달 받는 금액)과 회차(1/6)를 넣고, 다음 달부터 주황 줄로 자동으로 떠요">🔁 + 스탭페이 신규</button><button class="btn" data-act="add" data-kind="sale">+ 매출 줄</button>` : ""}</div>
    <div class="fnscroll fnfull"><table class="fntbl"><thead><tr>${SALE_H.map((k) => `<th${widthOf(k, rows)}>${k.replace(/^(전산|할부)(..)$/, "$1<wbr>$2")}</th>`).join("")}${jo() ? "" : '<th style="width:1px">📎</th>'}${canEdit() ? '<th style="width:1px"></th>' : ""}</tr></thead>
    <tbody>${rows.map((r) => { const [m, tr] = trOf(r); return `${tr}${SALE_H.map((k) => cellIn(r, k, m.includes(k))).join("")}${clip(r)}${del(r)}</tr>`; }).join("") + pl.map(planTr).join("") || `<tr><td colspan="${SALE_H.length + 2}" class="mut fnnone">${FN.miss ? "덜 쓴 줄이 없어요 👍" : FN.q || FK.some((k) => FN.f[k]) ? "찾는 줄이 없어요" : "아직 없어요"}</td></tr>`}</tbody></table></div>
    ${canEdit() ? `<div class="fnfoot"><button class="btn" data-act="add" data-kind="sale">+ 매출 줄</button><button class="btn ghost fnstepnew" data-act="step-new">🔁 + 스탭페이 신규</button></div>` : ""}</section>`;
}
const ORANGE = new Set(["광고비", ...LABOR]); // 광고비·인건비 묶음 제목 = 주황 (대표 12-23)
function costHtml() {
  const rows = sorted("cost").filter((r) => !isDeposit(r) && !isBook(r) && !isMeal(r)), s = summary(rows, 0), meals = sorted("cost").filter(isMeal), meal = meals.reduce((n, r) => n + amt(r), 0), fee = boss() ? summary(visible(), feePct()).fee : 0;
  const secs = [...SECTIONS, ...new Set(rows.map((r) => (r.vals.구분 || "").trim() || "기타").filter((x) => !SECTIONS.includes(x)))];
  const cols = COST_H.filter((k) => k !== "구분");
  const body = secs.map((sec) => {
    const rs = rows.filter((r) => ((r.vals.구분 || "").trim() || "기타") === sec);
    if (!rs.length && (!canEdit() || FN.miss)) return "";
    const tot = (s.bySec[sec] ?? 0) + (sec === "고정비" ? fee : 0);
    return `<tbody class="fnsec"><tr class="fnsech${ORANGE.has(sec) ? " fnor" : ""}"><th colspan="${cols.length + 2}"><span>${esc(sec)}</span><b>${won(tot)}</b>${canEdit() ? `<button class="btn ghost" data-act="add" data-kind="cost" data-sec="${esc(sec)}">+ 줄</button>` : ""}</th></tr>
      ${rs.map((r) => { const [m, tr] = trOf(r); return `${tr}${cols.map((k) => k === "근무시간" && sec !== "행정조교" ? "<td></td>" : cellIn(r, k, m.includes(k))).join("")}${clip(r)}${del(r)}</tr>`; }).join("")}
      ${sec === "고정비" && boss() ? `<tr class="fnauto"><td></td><td>결제수수료 (순매출 × ${feePct()}%) <small class="mut">자동</small></td><td class="num">${fee.toLocaleString("ko-KR")}</td><td colspan="${cols.length - 1}"></td></tr>` : ""}</tbody>`;
  }).join("");
  return `<section class="fnpanel"><div class="fngbar"><h3>비용 <small class="mut">${rows.length + meals.length}건 · ${won(s.cost + meal + fee)}${[boss() && "수수료", meals.length && "회식비"].filter(Boolean).join("·").replace(/.+/, " ($& 포함)")}</small></h3>${missBtn(visible().filter((r) => r.kind === "cost" && missing(r).length).length)}<small class="mut">행정조교는 근무시간을 적으면 금액 = 시급 ${(FN.cfg?.rate ?? 10320).toLocaleString("ko-KR")}원 × 시간</small></div>
    <div class="fnscroll fnfull"><table class="fntbl fncost"><thead><tr>${cols.map((k) => `<th>${k}</th>`).join("")}${jo() ? "" : "<th>📎</th>"}${canEdit() ? "<th></th>" : ""}</tr></thead>${body}</table></div></section>`;
}
// 비용표에 저장하지만 따로 보여 주는 칸 (디파짓·교재값): 받으면 +, 돌려주면 −
function sideHtml(title, isIt, sec, nameCol, note, help) {
  const rows = sorted("cost").filter(isIt), cols = ["날짜", "사용처", "금액", "비고"];
  if (!rows.length && (!canEdit() || FN.miss)) return "";
  return `<section class="fnpanel"><div class="fngbar"><h3>${title} <small class="mut">${rows.length}건 · 이번 달 ${won(rows.reduce((n, r) => n + amt(r), 0))} · ${note}</small></h3>${canEdit() ? `<button class="btn" data-act="add" data-kind="cost" data-sec="${esc(sec)}">+ 줄</button>` : ""}<small class="mut">${help}</small></div>
    <div class="fnscroll"><table class="fntbl fncost"><thead><tr>${cols.map((k) => `<th>${k === "사용처" ? nameCol : k}</th>`).join("")}${jo() ? "" : "<th>📎</th>"}${canEdit() ? "<th></th>" : ""}</tr></thead>
    <tbody>${rows.map((r) => { const [m, tr] = trOf(r); return `${tr}${cols.map((k) => cellIn(r, k, m.includes(k))).join("")}${clip(r)}${del(r)}</tr>`; }).join("") || `<tr><td colspan="${cols.length + 2}" class="mut fnnone">${FN.q ? "찾는 줄이 없어요" : "아직 없어요"}</td></tr>`}</tbody></table></div></section>`;
}
// 🧑‍🏫 리더 디파짓: 위 합계(매출·비용·수익)에 안 들어감
const depositHtml = () => sideHtml("🧑‍🏫 리더 디파짓", isDeposit, DEPOSIT, "리더 이름", "합계에 안 들어가요", "받으면 + 금액, 돌려주면 − 금액으로 적어요");
// 📚 교재값: 수익에만 더함 (매출·결제수수료·매출 목표 그대로)
const bookHtml = () => sideHtml("📚 교재값", isBook, BOOK, "회원·교재", boss() ? "수익에만 더해요 (매출 목표엔 안 들어가요)" : "매출 목표엔 안 들어가요", "받으면 + 금액, 돌려주면 − 금액 · 멤버쉽 매출 줄엔 교재값을 빼고 적어요");
// 🍽 지점 회식비: 한 달 30만원 중 얼마 썼는지 + 쓰는 기준 + 사유 안 적은 줄 빨강 (대표 12-24). 비용 합계에 들어감
function mealHtml() {
  const rows = sorted("cost").filter(isMeal), cols = ["날짜", "사용처", "금액", "비고"], used = rows.reduce((n, r) => n + amt(r), 0), left = MEAL_MAX - used, no = rows.filter((r) => missing(r).includes("비고")).length;
  if (!rows.length && (!canEdit() || FN.miss)) return "";
  return `<section class="fnpanel fnmeal"><div class="fngbar"><h3>🍽 지점 회식비 <small class="mut">한 달 ${won(MEAL_MAX)} · 비용 합계에 들어가요</small></h3><span class="fnmealsum">쓴 돈 <b>${won(used)}</b> · ${left < 0 ? `<b class="bad">${won(-left)} 넘었어요</b>` : `남은 돈 <b>${won(left)}</b>`}</span><meter min="0" max="${MEAL_MAX}" high="${MEAL_MAX - 1}" optimum="0" value="${Math.max(0, used)}"></meter>${no ? `<b class="bad">사유 안 적은 줄 ${no}개</b>` : ""}${canEdit() ? `<button class="btn" data-act="add" data-kind="cost" data-sec="${MEAL}">+ 줄</button>` : ""}</div>
    <p class="fnmealwhy"><b>이런 데 써요</b> 조교님과 회식 · 리더분들과 친해지는 자리 · 멤버분들과 관계를 쌓는 이벤트 — 사람들과 유대를 쌓기 위한 돈이에요. <b>사유는 꼭 적어요</b> (누구와 · 무엇을)</p>
    <div class="fnscroll"><table class="fntbl fncost"><thead><tr>${cols.map((k) => `<th>${k === "비고" ? "사유" : k}</th>`).join("")}${jo() ? "" : "<th>📎</th>"}${canEdit() ? "<th></th>" : ""}</tr></thead>
    <tbody>${rows.map((r) => { const [m, tr] = trOf(r); return `${tr}${cols.map((k) => cellIn(r, k, m.includes(k))).join("")}${clip(r)}${del(r)}</tr>`; }).join("") || `<tr><td colspan="${cols.length + 2}" class="mut fnnone">${FN.q ? "찾는 줄이 없어요" : "아직 안 썼어요 — [+ 줄]로 적어 주세요"}</td></tr>`}</tbody></table></div></section>`;
}
function dailyHtml() {
  const d = daily(visible()), b = boss(), num = (n, neg) => `<td class="num ${neg && n < 0 ? "neg" : ""}">${n.toLocaleString("ko-KR")}</td>`;
  return `<section class="fnpanel"><details><summary>📅 관리자 체크 <span class="mut">날짜별 매출 · 비용${b ? " · 수익 · 누적" : ""}</span></summary>
    <div class="fnscroll"><table class="fntbl fnday"><thead><tr><th>날짜</th><th>매출</th><th>비용</th>${b ? "<th>수익</th><th>누적수익</th>" : ""}</tr></thead>
    <tbody>${d.map((x) => `<tr><td>${x.day || "날짜 없음"}</td>${num(x.sale)}${num(x.cost)}${b ? num(x.profit, 1) + num(x.acc, 1) : ""}</tr>`).join("")}</tbody></table></div></details></section>`;
}

let save = Promise.resolve(), edits = 0;
// ✏️ 칸 저장: 날짜는 YYYY-MM-DD 로, 숫자 칸은 숫자로. 행정조교 근무시간 → 금액 = 시급 × 시간 (금액이 비었거나 전에 자동으로 넣은 값일 때)
async function saveCell(inp) {
  const r = FN.rows.find((x) => x.id === inp.dataset.id); if (!r) return;
  const k = inp.dataset.k, raw = inp.value.trim();
  const v = k === "날짜" ? normDate(raw, FN.month) : NUMK.has(k) ? (raw === "" ? "" : toNum(raw) ?? raw) : raw;
  if (String(v) === String(r.vals[k] ?? "")) { inp.value = showOf(k, v); return; }
  const patch = { [k]: v }, rate = FN.cfg?.rate ?? 10320;
  if (k === "근무시간" && r.vals.구분 === "행정조교" && typeof v === "number") {
    const was = toNum(r.vals.금액), auto = toNum(r.vals.근무시간) !== null ? Math.round(rate * toNum(r.vals.근무시간)) : null;
    if (was === null || was === 0 || was === auto) patch.금액 = Math.round(rate * v);
  }
  inp.value = showOf(k, v); inp.title = String(v);
  const mark = inp.closest("td")?.classList.contains("fnneed") || (v === "" && missing({ ...r, vals: { ...r.vals, ...patch } }).includes(k)); // 꼭 적을 칸을 채우거나 비우면 표시(점선·빨강)도 바로 바뀌게
  if ((await patchRow(r, patch)) && (mark || k === "근무시간" || k === "거래형태" || NUMK.has(k))) render(); // 거래형태 바뀌면 [−로] 버튼 다시
}
// 저장은 차례로, 바뀐 칸만 (fin_patch, 0077) — 줄 전체를 보내면 그사이 시트에서 고친 다른 칸이 되돌아감. 돌아온 vals(서버 최신)로 맞춤
// r.vals 는 기다리기 전에 바로 바꿈 (화면 먼저)
async function patchRow(r, patch) {
  edits++; r.vals = { ...r.vals, ...patch };
  Object.assign((r._p ??= {}), patch); // 아직 저장 중인 칸 (돌아온 서버 값이 이걸 되돌리지 않게)
  const { data, error } = await (save = save.then(() => sb.rpc("fin_patch", { p_id: r.id, p_patch: patch })));
  for (const [x, y] of Object.entries(patch)) if (r._p[x] === y) delete r._p[x];
  if (fail(error)) return false;
  if (data && typeof data === "object") r.vals = { ...data, ...r._p };
  queueSync(); return true;
}
// 👆 눌러서 고르기 (대표 12-24): 날짜 = 달력, 멤버쉽·가입경로·Lv 같은 칸 = 목록. 칸은 그대로 입력칸이라 적기·복사·붙이기·방향키도 전처럼 됨
// 창은 표 밖(body)에 하나만 두고 줄 id·칸 이름으로 칸을 다시 찾음 → 떠 있는 동안 시트 맞추기로 표를 다시 그려도 안 닫힘
const TOUCH = matchMedia("(pointer: coarse)").matches; // 폰·패드: 칸을 눌러도 자판이 창을 안 가리게 (자판은 [✏️ 직접 적기])
let pk = null; // { id, k, ym }
const pkEl = () => document.getElementById("fnPick") ?? document.body.appendChild(Object.assign(document.createElement("div"), { id: "fnPick", popover: "manual" }));
const pkInp = () => pk && V().querySelector(`input[data-id="${pk.id}"][data-k="${pk.k}"]`);
function closePick() { if (!pk) return; pk = null; pkEl().hidePopover(); }
function openPick(inp) {
  const { id, k } = inp.dataset, d = normDate(inp.value, FN.month);
  pk = { id, k, ym: /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.slice(0, 7) : FN.month }; drawPick();
}
function drawPick() {
  const el = pkEl(), cur = pkInp()?.value.trim() ?? "", iso = pk.k === "날짜" ? normDate(cur, FN.month) : "", b = (v, on, cls = "", lab = v) => `<button type="button" tabindex="-1" data-v="${esc(v)}" class="${on ? "on" : ""} ${cls}">${esc(lab)}</button>`;
  el.className = pk.k === "날짜" ? "cal" : pk.k === "Lv" ? "lv" : "";
  el.innerHTML = (pk.k === "날짜"
    ? `<div class="pkh"><button type="button" tabindex="-1" data-ym="-1" aria-label="지난달">‹</button><b>${ymLabel(pk.ym)}</b><button type="button" tabindex="-1" data-ym="1" aria-label="다음 달">›</button></div>
      <div class="pkg">${[..."일월화수목금토"].map((x) => `<i>${x}</i>`).join("")}${FNC.calDays(pk.ym).map((x) => x ? b(x, x === iso, x === today() ? "now" : "", String(+x.slice(8))) : "<span></span>").join("")}</div>`
    : `<div class="pkl">${FNC.picks(pk.k, FN.rows.filter((r) => r.kind === "sale").map((r) => r.vals), pasts.get(`${FN.team}|${FN.month}`) ?? []).map((v) => b(v, v === cur)).join("")}</div>`)
    + `<div class="pkf">${pk.k === "날짜" ? b(today(), false, "", "오늘") : ""}${TOUCH ? `<button type="button" data-type="1">✏️ 직접 적기</button>` : `<small>${pk.k === "날짜" ? "칸에 12/5 처럼 적어도 돼요" : "없으면 칸에 바로 적어요"}</small>`}${cur ? b("", false, "", "비우기") : ""}</div>`;
  if (!el.matches(":popover-open")) el.showPopover();
  placePick();
}
function placePick() {
  if (!pk) return;
  const inp = pkInp(), el = pkEl(); if (!inp) return closePick();
  const r = inp.getBoundingClientRect(), h = el.offsetHeight, below = r.bottom + 4 + h <= innerHeight - 6;
  el.style.left = `${Math.max(6, Math.min(r.left, innerWidth - el.offsetWidth - 6))}px`;
  el.style.top = `${Math.max(6, below ? r.bottom + 4 : r.top - 4 - h)}px`;
}
document.addEventListener("click", (e) => {
  const c = e.target.closest?.("#fnPick button");
  if (c) {
    const inp = pkInp(); if (!inp) return closePick();
    if (c.dataset.ym) { pk.ym = ymAdd(pk.ym, +c.dataset.ym); return drawPick(); }
    closePick();
    if (c.dataset.type) { inp.inputMode = "text"; inp.blur(); inp.focus(); return inp.select(); }
    inp.value = c.dataset.v; inp.focus({ preventScroll: true }); return saveCell(inp);
  }
  const inp = !e.shiftKey && canEdit() && tdOf(e.target)?.querySelector("input.fnp"); if (!inp) return;
  if (pk && pk.id === inp.dataset.id && pk.k === inp.dataset.k) closePick(); else openPick(inp); // 한 번 더 누르면 닫힘
});
document.addEventListener("mousedown", (e) => { if (!pk) return; if (e.target.closest?.("#fnPick")) e.preventDefault(); else if (tdOf(e.target)?.querySelector("[data-k]") !== pkInp()) closePick(); }); // 창을 눌러도 커서는 칸에 그대로
document.addEventListener("focusin", (e) => { if (pk && !e.target.closest?.("#fnPick") && e.target !== pkInp()) closePick(); });
document.addEventListener("input", (e) => { if (pk && e.target === pkInp()) closePick(); }); // 직접 적기 시작하면 닫음
document.addEventListener("keydown", (e) => { if (pk && ["Escape", "Enter", "Tab"].includes(e.key)) closePick(); });
addEventListener("scroll", placePick, { passive: true, capture: true });
addEventListener("resize", placePick);
// 📋 엑셀처럼 범위 (제안 #58 세연 + 대표 11-10): 칸을 끌거나 Shift+클릭 → 범위, ⌘C = 범위(아무것도 안 골랐으면 그 칸), ⌘Shift+C = 그 줄 전체
// ⌘V = 누른 칸(범위면 왼쪽 위)부터 옆 칸·아래 줄로 채움, 줄이 모자라면 같은 표(비용은 같은 구분) 끝에 새 줄. 구글 시트에서 복사한 범위도 같음
// 범위 단위 = tbody (매출 표 1개, 비용 표는 구분마다). FN.sel = { bi: tbody 번호, a: [줄 id, 칸 번호], b: [...] } — 다시 그려도 남게 id 로
const MK = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl+";
const tdOf = (el) => { const td = el?.closest?.("#fnView .fntbl tr[data-row] > td"); return td?.querySelector("[data-k]") ? td : null; };
const bodies = () => [...V().querySelectorAll(".fntbl tbody")];
const at = (td) => [td.parentElement.dataset.row, td.cellIndex];
const trsOf = (tb) => [...tb.querySelectorAll("tr[data-row]")];
function boxOf(s) {
  const tb = s && bodies()[s.bi]; if (!tb) return null;
  const trs = trsOf(tb), i = trs.findIndex((x) => x.dataset.row === s.a[0]), j = trs.findIndex((x) => x.dataset.row === s.b[0]);
  if (i < 0 || j < 0) return null;
  return { tb, trs, rows: trs.slice(Math.min(i, j), Math.max(i, j) + 1), c0: Math.min(s.a[1], s.b[1]), c1: Math.max(s.a[1], s.b[1]) };
}
const many = (b) => b && (b.rows.length > 1 || b.c1 > b.c0);
function paintSel() {
  V().querySelectorAll("td.fnsel, td.fncopied").forEach((x) => x.classList.remove("fnsel", "fncopied"));
  const mark = (b, cls) => b?.rows.forEach((tr) => { for (let c = b.c0; c <= b.c1; c++) tr.cells[c]?.classList.add(cls); });
  const b = boxOf(FN.sel); if (many(b)) mark(b, "fnsel");
  mark(boxOf(FN.clip?.sel), "fncopied");
}
function pick(td, extend) {
  const bi = bodies().indexOf(td.closest("tbody"));
  if (extend && FN.sel?.bi === bi) FN.sel.b = at(td); else FN.sel = { bi, a: at(td), b: at(td) };
  paintSel();
}
function copySel(b) {
  const grid = b.rows.map((tr) => { const o = []; for (let c = b.c0; c <= b.c1; c++) o.push(tr.cells[c]?.querySelector("[data-k]")?.value ?? ""); return o; });
  FN.clip = { tsv: FNC.toTsv(grid), sel: { bi: bodies().indexOf(b.tb), a: [b.rows[0].dataset.row, b.c0], b: [b.rows.at(-1).dataset.row, b.c1] } };
  navigator.clipboard?.writeText(FN.clip.tsv).catch(() => {}); // 시트·카톡에도 붙게. 실패해도 플래너 안에선 FN.clip 으로 붙음
  paintSel();
  toast(many(b) ? `📋 ${b.rows.length}줄 × ${b.c1 - b.c0 + 1}칸 복사했어요 — 붙일 칸에서 ${MK}V` : `📋 칸을 복사했어요 — 붙일 칸에서 ${MK}V`);
}
function copyLine(td) { // ⌘Shift+C = 이 줄 전체
  const ks = [...td.parentElement.querySelectorAll("[data-k]")].map((x) => x.closest("td").cellIndex);
  FN.sel = { bi: bodies().indexOf(td.closest("tbody")), a: [td.parentElement.dataset.row, Math.min(...ks)], b: [td.parentElement.dataset.row, Math.max(...ks)] };
  copySel(boxOf(FN.sel));
}
async function pasteGrid(t, text) {
  const td = t.closest("td"), tb = td.closest("tbody"), trs = trsOf(tb), b = boxOf(FN.sel);
  let r0 = trs.indexOf(td.parentElement), c0 = td.cellIndex;
  if (b?.tb === tb && b.rows.includes(td.parentElement)) { r0 = trs.indexOf(b.rows[0]); c0 = b.c0; } // 범위를 골라 뒀으면 그 왼쪽 위부터
  const grid = FNC.parseTsv(text).slice(0, 300); if (!grid.length) return;
  const keys = [...trs[r0].cells].map((c) => c.querySelector("[data-k]")?.dataset.k ?? null); // 같은 tbody 는 칸 순서가 같음
  if (grid[0].length >= keys.filter(Boolean).length) c0 = 0; // 줄 전체(시트 줄은 플래너ID 칸까지)면 첫 칸부터
  const base = FN.rows.find((x) => x.id === trs[r0].dataset.row);
  const jobs = grid.map((line, j) => {
    const r = trs[r0 + j] && FN.rows.find((x) => x.id === trs[r0 + j].dataset.row), patch = {};
    line.forEach((v, i) => { const k = keys[c0 + i]; if (k) patch[k] = FNC.normCell(k, v, FN.month); });
    if (!r) return { patch };
    for (const k of Object.keys(patch)) if (String(patch[k]) === String(r.vals[k] ?? "")) delete patch[k];
    return { r, patch };
  });
  const fresh = jobs.filter((x) => !x.r), cells = jobs.reduce((n, x) => n + Object.keys(x.patch).length, 0);
  if (!cells && !fresh.length) return toast("이미 같은 내용이에요");
  const over = jobs.reduce((n, x) => n + (x.r ? Object.keys(x.patch).filter((k) => k !== "날짜" && k !== "구분" && String(x.r.vals[k] ?? "").trim() !== "").length : 0), 0);
  const ask = [over > 1 && `이미 적힌 칸 ${over}개를 덮어써요`, fresh.length && `줄이 모자라 새 줄 ${fresh.length}개를 넣어요`].filter(Boolean);
  if (ask.length && !confirm(`${ask.join(" · ")}. 붙일까요?`)) return;
  const k = t.dataset.k; t.blur(); // 적던 글자가 있으면 먼저 저장, 다시 그릴 때 옛 글자가 되살아나지 않게
  const saves = jobs.filter((x) => x.r && Object.keys(x.patch).length).map((x) => patchRow(x.r, x.patch));
  let added = [];
  if (fresh.length) {
    const kind = base.kind, sort = Math.max(FN.lastSort?.[kind] ?? 0, ...FN.rows.filter((r) => r.kind === kind).map((r) => r.sort)) + 1;
    (FN.lastSort ??= {})[kind] = sort + fresh.length - 1;
    const keep = kind === "cost" ? { 구분: base.vals.구분 ?? "" } : {};
    const { data, error } = await sb.from("fin_rows").insert(fresh.map((x, i) => ({ team_id: FN.team, month: FN.month, kind, vals: { ...keep, ...x.patch }, sort: sort + i }))).select(COLS);
    if (!fail(error)) { edits++; added = data; FN.rows.push(...data); queueSync(); }
  }
  const w = Math.max(...grid.map((l) => l.length)), last = jobs.at(-1).r?.id ?? added.at(-1)?.id ?? trs[r0].dataset.row;
  FN.sel = { bi: bodies().indexOf(tb), a: [trs[r0].dataset.row, c0], b: [last, Math.min(c0 + w, keys.length) - 1] }; // 붙인 곳을 범위로 보여 줌
  render(); V().querySelector(`input[data-id="${t.dataset.id}"][data-k="${k}"], select[data-id="${t.dataset.id}"][data-k="${k}"]`)?.focus({ preventScroll: true });
  toast(grid.length > 1 || w > 1 ? `📋 ${grid.length}줄 × ${w}칸 붙였어요${added.length ? ` (새 줄 ${added.length}개)` : ""}` : "📋 붙였어요");
  await Promise.all(saves);
}
async function addRow(kind, sec, extra = {}) {
  const d = FN.month === ymNow() ? today() : "";
  const vals = kind === "sale" ? { 날짜: d, ...extra } : { 구분: sec, 날짜: ["본사지출", "지점기타지출", DEPOSIT, BOOK, MEAL].includes(sec) ? d : "" };
  const sort = Math.max(FN.lastSort?.[kind] ?? 0, ...FN.rows.filter((r) => r.kind === kind).map((r) => r.sort)) + 1; // [+ 줄] 빨리 두 번 눌러도 같은 번호 안 나오게 (저장 기다리기 전에 잡아 둠)
  (FN.lastSort ??= {})[kind] = sort;
  const { data, error } = await sb.from("fin_rows").insert({ team_id: FN.team, month: FN.month, kind, vals, sort }).select(COLS).single();
  if (fail(error)) return;
  edits++; FN.rows.push(data); FN.q = ""; const q = V().querySelector("#fnQ"); if (q) q.value = ""; render(); // 검색칸 글자도 지움 (검색만 풀리고 글자는 남던 것)
  V().querySelector(`input[data-id="${data.id}"][data-k="${kind === "sale" ? "멤버쉽" : "사용처"}"]`)?.focus();
  queueSync();
}
// ＋ 바로 아래에 빈 줄 / ⧉ 이 줄 복사 (제안 올리비아·마야): 새 줄 순서 = 이 줄 +1, 밑에 걸리는 줄만 한 칸씩 밀어 줌. 시트에는 맨 아래에 붙음
// 빈 줄은 날짜(비용은 구분도) 이어받음 — 비용 구분이 비면 '기타'로 빠짐
let inserting = false;
async function insertBelow(id, copy) {
  const r = FN.rows.find((x) => x.id === id); if (!r || inserting) return;
  inserting = true;
  try {
    const { sort, bump } = FNC.below(FN.rows.filter((x) => x.kind === r.kind), id);
    for (const [bid, n] of bump) { const { error } = await sb.from("fin_rows").update({ sort: n }).eq("id", bid); if (fail(error)) return; const x = FN.rows.find((y) => y.id === bid); if (x) x.sort = n; }
    const vals = copy ? { ...r.vals } : r.kind === "sale" ? { 날짜: r.vals.날짜 ?? "" } : { 구분: r.vals.구분 ?? "", 날짜: r.vals.날짜 ?? "" };
    const { data, error } = await sb.from("fin_rows").insert({ team_id: FN.team, month: FN.month, kind: r.kind, vals, sort }).select(COLS).single();
    if (fail(error)) return;
    edits++; FN.rows.push(data); render();
    V().querySelector(`input[data-id="${data.id}"][data-k="${r.kind === "sale" ? (copy ? "날짜" : "멤버쉽") : "사용처"}"], select[data-id="${data.id}"][data-k="멤버쉽"]`)?.focus();
    toast(copy ? "⧉ 바로 아래에 복사했어요" : "＋ 바로 아래에 줄을 넣었어요");
    queueSync();
  } finally { inserting = false; }
}
// 🔀 정리 (0082 fin_resolve): k 있으면 그 칸을 시트 값으로·플래너 값 유지, 없으면 줄 표시만 지움
async function resolve(id, k, use) {
  const { error } = await sb.rpc("fin_resolve", { p_id: id, p_col: k, p_use: use });
  if (fail(error)) return false;
  const r = FN.rows.find((x) => x.id === id); edits++;
  if (r && k) { const { [k]: d, ...rest } = r.sheet_diff; if (use === "sheet" && d) r.vals = { ...r.vals, [k]: d.sheet }; r.sheet_diff = rest; } else if (r) r.sheet_flag = null;
  return true;
}
// 🗑 범위를 여러 줄 골라 둔 채 그 안의 🗑 를 누르면 고른 줄을 한 번에 지움 (제안 세연 #65)
async function delRow(id) {
  const b = boxOf(FN.sel), ids = b && b.rows.length > 1 && b.rows.some((tr) => tr.dataset.row === id) ? b.rows.map((tr) => tr.dataset.row) : [id];
  const rs = ids.map((x) => FN.rows.find((r) => r.id === x)).filter(Boolean); if (!rs.length) return;
  const what = (r) => (r.kind === "sale" ? [r.vals.날짜, r.vals.이름, r.vals.매출] : [r.vals.사용처, r.vals.금액]).filter(Boolean).join(" · ") || "(빈 줄)";
  const list = rs.slice(0, 10).map(what).join("\n") + (rs.length > 10 ? `\n…외 ${rs.length - 10}줄` : "");
  if (!confirm(`${rs.length > 1 ? `고른 ${rs.length}줄을` : "이 줄을"} 지울까요? 구글 시트에서도 지워져요.\n${list}`)) return;
  const { error } = await sb.from("fin_rows").update({ deleted_at: new Date().toISOString() }).in("id", rs.map((r) => r.id));
  if (fail(error)) return;
  const gone = new Set(rs.map((r) => r.id));
  edits++; FN.rows = FN.rows.filter((x) => !gone.has(x.id)); FN.sel = null; FN.lastDel = [...gone]; render(); queueSync();
  toast(`🗑 ${gone.size}줄 지웠어요 — 되살리려면 ${MK}Z 또는 [🗑 지운 줄]`);
}
// ♻️ 지운 줄 되살리기 (신고 원빈 #67: 🗑 뒤 ⌘Z 가 안 됨). deleted_at 만 비우면 트리거(0107)가 synced_at 도 비움 → 다음 맞추기 때 시트 끝에 다시 붙음 ('시트에서 지운 줄' 표시 안 뜸)
async function restoreRows(ids) {
  const { error } = await sb.from("fin_rows").update({ deleted_at: null }).in("id", ids);
  if (fail(error)) return false;
  edits++; FN.lastDel = null; toast(`♻️ ${ids.length}줄 되살렸어요`); await FN.load(); queueSync(); return true;
}
async function trashDlg() {
  const dlg = document.getElementById("fnTrash") ?? document.body.appendChild(Object.assign(document.createElement("dialog"), { id: "fnTrash", className: "fndlg" }));
  const { data, error } = await sb.from("fin_rows").select("id, kind, vals, updated_by, deleted_at").eq("team_id", FN.team).eq("month", FN.month).not("deleted_at", "is", null).order("deleted_at", { ascending: false }).limit(200);
  if (fail(error)) return;
  const when = (s) => new Date(s).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const amt = (r) => { const n = toNum(r.vals[r.kind === "sale" ? "매출" : "금액"]); return n === null ? "" : ` · ${won(n)}`; };
  dlg.innerHTML = `<form method="dialog"><h3>🗑 ${ymLabel(FN.month)} 지운 줄 <small class="mut">${data.length ? `${data.length}줄 · 최근 지운 순` : ""}</small></h3>
    ${data.length ? `<ul class="fntrash">${data.map((r) => `<li><span><b>${esc(whoOf(r))}</b>${esc(amt(r))}<br><small class="mut">${esc(r.updated_by || "?")} · ${when(r.deleted_at)} 지움</small></span><button type="button" class="btn ghost" data-undel="${r.id}">♻️ 되살리기</button></li>`).join("")}</ul>` : `<p class="mut">이 달에 지운 줄이 없어요</p>`}
    <p class="mut">되살리면 원래 자리로 돌아오고 구글 시트에도 다시 써져요 (시트에선 맨 아래에). 칸 내용을 고쳐서 사라진 건 여기 없어요 — 구글 시트 <b>파일 › 버전 기록</b>에서 볼 수 있어요.</p>
    <menu><button class="btn ghost">닫기</button></menu></form>`;
  dlg.onclick = async (e) => { const b = e.target.closest("[data-undel]"); if (!b) return; b.disabled = true; if (await restoreRows([b.dataset.undel])) b.closest("li").remove(); else b.disabled = false; };
  dlg.showModal();
}

// 🔁 스탭페이 입력 창 (대표 12-12: 매니저가 총액 1,900,000 을 매출에 적고 회차를 안 적음) — 총 금액·개월 → 이번 달 매출 = 매달 받는 금액, 코멘트에 1/N → 다음 달부터 주황 줄
// r 있으면 그 줄을 고침 (결제수단에서 스탭페이를 고를 때 · 매출 칸 [🔁 입력]), 없으면 [+ 스탭페이 신규] = 새 줄
function stepDlg(r) {
  const v = r?.vals ?? {}, t0 = toNum(v.매출), n0 = +v.할부개월 || 0, ask = !!r && t0 > 0; // 이미 적힌 매출이 총액인지 한 달 금액인지 몰라서 먼저 고름 (대구일중점: 한 달 190,000 + 회차만 빠진 줄)
  const dlg = document.getElementById("fnStep") ?? document.body.appendChild(Object.assign(document.createElement("dialog"), { id: "fnStep", className: "fndlg" }));
  const opts = (n, sel) => Array.from({ length: n }, (_, i) => `<option ${i + 1 === sel ? "selected" : ""}>${i + 1}</option>`).join("");
  dlg.innerHTML = `<form method="dialog"><h3>🔁 스탭페이 결제 입력 <small class="mut">${esc([v.이름, v.멤버쉽].filter(Boolean).join(" · "))}</small></h3>
    ${ask ? `<fieldset class="fnstepask"><legend>지금 매출 칸에 적힌 <b>${won(t0)}</b> 은</legend><label><input type="radio" name="was" value="total" required> 총 금액 (전체)</label><label><input type="radio" name="was" value="pay"> 한 달 금액</label></fieldset>` : ""}
    <label>총 결제 금액 <small class="mut">회원이 낸 전체 금액</small><input name="total" inputmode="numeric" value="${t0 > 0 && !ask ? fmtNum(t0) : ""}" placeholder="예: 1,900,000" required></label>
    <div class="fnrow"><label>몇 개월로 나눠요<select name="months" required><option value="">고르기</option>${opts(12, n0)}</select></label><label>이번이 몇 회차<select name="turn">${opts(n0 || 12, 1)}</select></label></div>
    <label>매달 받는 금액 = 이번 달 매출 <small class="mut">총액 ÷ 개월로 자동 · 실제 받은 금액이 다르면 고쳐요</small><input name="pay" inputmode="numeric" required></label>
    <p class="fnstepsum"></p>
    <menu><button class="btn ghost" value="cancel" formnovalidate>${r ? "그대로 두기" : "취소"}</button><button class="btn" value="ok">${r ? "이대로 적기" : "매출 줄 넣기"}</button></menu></form>`;
  const f = dlg.querySelector("form"), el = (n) => f.elements[n], num = (n) => toNum(el(n).value) ?? 0;
  let typed = false, fromPay = false; // typed = 매달 금액을 손으로 고침(총액·개월을 바꿔도 그대로) · fromPay = 총액 = 매달 금액 × 개월
  const calc = () => {
    const m = +el("months").value, turn = +el("turn").value;
    if (fromPay) el("total").value = num("pay") > 0 && m ? fmtNum(num("pay") * m) : "";
    const tot = num("total");
    if (!typed) el("pay").value = tot > 0 && m ? fmtNum(Math.round(tot / m)) : "";
    const pay = num("pay"), day = +(v.날짜 || (FN.month === ymNow() ? today() : "")).slice(8, 10);
    el("total").setCustomValidity(tot > 0 ? "" : "총 금액을 숫자로 적어요");
    el("pay").setCustomValidity(pay > 0 ? "" : "매달 금액을 숫자로 적어요");
    f.querySelector(".fnstepsum").innerHTML = ask && !f.elements.was.value ? "먼저 위에서 매출 칸 금액이 총 금액인지 한 달 금액인지 골라요" : !(tot > 0 && m && pay > 0) ? "총 금액과 개월을 고르면 이번 달 매출이 계산돼요"
      : `이번 달 매출에 <b>${won(pay)}</b> · 코멘트에 <b>${turn}/${m}</b>` + (turn < m ? `<br>다음 달부터 매달 ${day ? `${day}일에 ` : "같은 날에 "}<b>${turn + 1}/${m}</b>${turn + 1 < m ? ` ~ ${m}/${m}` : ""} 이 주황 줄로 떠요 → 결제되면 [✓ 결제됨]` : "<br>마지막(또는 한 번에 다) 결제라 다음 달엔 안 떠요");
  };
  f.oninput = (e) => {
    if (e.target.name === "was") { fromPay = typed = e.target.value === "pay"; el("total").value = fromPay ? "" : fmtNum(t0); el("pay").value = fromPay ? fmtNum(t0) : ""; }
    if (e.target === el("total")) fromPay = false;
    if (e.target === el("pay")) typed = true;
    if (e.target === el("months")) { const m = +el("months").value || 12, t = Math.min(+el("turn").value, m); el("turn").innerHTML = opts(m, t); }
    calc();
  };
  f.onchange = (e) => { if (e.target.matches("input[inputmode]") && toNum(e.target.value) !== null) e.target.value = fmtNum(toNum(e.target.value)); };
  calc();
  dlg.returnValue = ""; // Esc 로 닫으면 지난번 값(ok)이 남아 있어서
  dlg.onclose = async () => {
    if (dlg.returnValue !== "ok") return;
    const patch = FNC.stepFill(v, { total: num("total"), months: +el("months").value, turn: +el("turn").value, pay: num("pay") });
    if (!r) { await addRow("sale", null, { 결제수단: "스탭페이", ...patch }); return toast("🔁 스탭페이 줄을 넣었어요 — 멤버쉽·이름·전화번호 같은 나머지 칸을 적어 주세요"); }
    const live = FN.rows.find((x) => x.id === r.id); if (!live) return;
    if (await patchRow(live, patch)) { render(); toast(`🔁 이번 달 매출 ${won(patch.매출)} · 회차를 적었어요 — 다음 달부터 자동으로 떠요`); }
  };
  dlg.showModal(); (r ? el("months") : el("total")).focus();
}

// 📎 첨부: 대표 = 목록·열기·올리기·지우기 / 매니저 = 올리기만 (올린 뒤에도 못 엶)
function filesDlg(id) {
  const r = FN.rows.find((x) => x.id === id); if (!r) return;
  const dlg = document.getElementById("fnFiles") ?? document.body.appendChild(Object.assign(document.createElement("dialog"), { id: "fnFiles", className: "fndlg" }));
  const list = FN.files.get(id) ?? [];
  dlg.innerHTML = `<form method="dialog"><h3>📎 첨부 <small class="mut">${esc(r.vals.사용처 || r.vals.이름 || r.vals.멤버쉽 || "")}</small></h3>
    ${admin() ? (list.length ? `<ul class="fnflist">${list.map((f) => `<li><a href="#" data-path="${esc(f.path)}">${esc(f.file_name)}</a> <small class="mut">${esc(f.by_name)} · ${new Date(f.created_at).toLocaleDateString("ko-KR")}</small> <button type="button" data-rm="${f.id}" data-path="${esc(f.path)}">🗑</button></li>`).join("")}</ul>` : `<p class="mut">아직 없어요</p>`)
      : `<p class="mut">영수증·증빙을 올릴 수 있어요. <b>올린 파일은 대표님만 열어볼 수 있어요.</b>${r.files ? ` (지금 ${r.files}개)` : ""}</p>`}
    <label class="btn">📤 파일 올리기<input type="file" multiple hidden></label>
    <menu><button class="btn ghost">닫기</button></menu></form>`;
  dlg.querySelector("input[type=file]").onchange = async (e) => {
    for (const f of e.target.files) {
      if (f.size > 20 * 1024 * 1024) { toast(`${f.name}: 20MB 넘어요`); continue; }
      const path = `${FN.team}/${id}/${safeKey(f.name)}`;
      const up = await sb.storage.from("fin-files").upload(path, f, { contentType: f.type || undefined });
      if (fail(up.error)) return;
      const ins = await sb.from("fin_files").insert({ row_id: id, team_id: FN.team, path, file_name: f.name.slice(0, 200), by_name: myName ?? "" });
      if (fail(ins.error)) return;
    }
    toast("📎 올렸어요"); dlg.close(); FN.load();
  };
  dlg.onclick = async (e) => {
    const a = e.target.closest("a[data-path]");
    if (a) { e.preventDefault(); const { data, error } = await sb.storage.from("fin-files").createSignedUrl(a.dataset.path, 600); if (!fail(error)) window.open(data.signedUrl, "_blank", "noopener"); return; }
    const rm = e.target.closest("button[data-rm]");
    if (rm && confirm("이 첨부를 지울까요?")) {
      await sb.storage.from("fin-files").remove([rm.dataset.path]);
      if (!fail((await sb.from("fin_files").delete().eq("id", +rm.dataset.rm)).error)) { dlg.close(); FN.load(); }
    }
  };
  dlg.showModal();
}

// ⚙️ 시트 설정 (대표): 시트 주소·탭 이름·시급·수수료율 → 저장하면 이번 달 바로 맞춤
function cfgDlg() {
  const c = FN.cfg ?? {}, name = teams.find((t) => t.id === FN.team)?.name ?? "";
  const dlg = document.getElementById("fnCfg") ?? document.body.appendChild(Object.assign(document.createElement("dialog"), { id: "fnCfg", className: "fndlg" }));
  dlg.innerHTML = `<form method="dialog"><h3>⚙️ ${esc(name)} 시트 설정</h3>
    <label>구글 시트 주소 <small class="mut">비우면 연동 끔 · 다른 시트로 바꾸면 플래너 내용이 새 시트에 다시 써져요</small><input name="sheet" value="${c.sheet_id ? `https://docs.google.com/spreadsheets/d/${esc(c.sheet_id)}/edit` : ""}" placeholder="https://docs.google.com/spreadsheets/d/…"></label>
    <label>매출 탭 이름 <small class="mut">{YYYYMM} = 202610 처럼 달로 바뀜</small><input name="sale_tab" value="${esc(c.sale_tab ?? "{YYYYMM} 매출(플래너)")}"></label>
    <label>비용 탭 이름<input name="cost_tab" value="${esc(c.cost_tab ?? "{YYYYMM} 비용(플래너)")}"></label>
    <div class="fnrow"><label>조교 시급<input name="rate" type="number" min="1000" max="100000" value="${c.rate ?? 10320}"></label><label>결제수수료 %<input name="fee_pct" type="number" min="0" max="30" step="0.1" value="${c.fee_pct ?? 7}"></label></div>
    <p class="mut">시트의 플래너 탭에 적어도 플래너로 들어와요 (플래너 값과 다른 칸은 양쪽에 표시). 열 순서를 바꿔도 되고, 다른 열을 더 붙여도 그 열은 안 건드려요. <b>플래너ID 칸</b>만 지우지 마세요. 처음 대표 계정 Apps Script 에 FIN_KEY 가 있어야 해요.</p>
    <menu><button class="btn ghost" value="cancel">취소</button><button class="btn" value="ok">저장하고 맞추기</button></menu></form>`;
  dlg.onclose = async () => {
    if (dlg.returnValue !== "ok") return;
    const f = new FormData(dlg.querySelector("form"));
    toast("🔄 저장하고 시트와 맞추는 중…");
    const { data, error } = await sb.functions.invoke("planner-fin", { body: { action: "setup", team: FN.team, month: FN.month, ...Object.fromEntries(f) } });
    const err = error?.message ?? data?.error;
    toast(err ? "⚠️ " + err : "✅ 저장했어요"); FN.load();
  };
  dlg.showModal();
}

document.addEventListener("click", async (e) => {
  const b = e.target.closest("#fnView [data-act]"); if (!b) return;
  const a = b.dataset.act;
  if (a === "prev" || a === "next" || a === "now") { if (pend.size) { clearTimeout(queueSync.t); for (const [t, m] of pend.values()) syncNow(false, t, m); pend.clear(); } FN.f = {}; FN.lastDel = null; FN.month = a === "now" ? ymNow() : ymAdd(FN.month, a === "prev" ? -1 : 1); FN.shell = ""; return FN.load(); }
  if (a === "sync") return syncNow(true);
  if (a === "cfg") return cfgDlg();
  if (a === "trash") return trashDlg();
  if (a === "own-add") return ownAdd(b.dataset.kind);
  if (a === "own-del") return ownDel(b.dataset.oid);
  if (a === "add") return addRow(b.dataset.kind, b.dataset.sec);
  if (a === "step-new") return stepDlg(null);
  if (a === "step") return stepDlg(FN.rows.find((x) => x.id === b.dataset.id));
  if (a === "del") return delRow(b.dataset.id);
  if (a === "plan-ok" || a === "plan-no") return planDo(b, a === "plan-ok");
  if (a === "plan-go") return V().querySelector("tr.fnplan")?.scrollIntoView({ block: "center", behavior: "smooth" });
  if (a === "neg") { const r = FN.rows.find((x) => x.id === b.dataset.id), n = r && toNum(r.vals.매출); if (n > 0 && (await patchRow(r, { 매출: -n }))) { render(); } return; } // patchRow 가 시트 동기화도 걸어 둠
  if (a === "below" || a === "dup") return insertBelow(b.dataset.id, a === "dup");
  if (a === "files") return filesDlg(b.dataset.id);
  if (a === "miss") { FN.miss = !FN.miss; return render(); }
  if (a === "diffonly") { FN.diffOnly = !FN.diffOnly; return render(); }
  if (a === "res") { if (await resolve(b.dataset.id, b.dataset.k ?? null, b.dataset.use ?? null)) { render(); queueSync(); } return; }
  if (a === "resnew") { for (const r of FN.rows.filter((x) => x.sheet_flag === "new")) if (!(await resolve(r.id, null, null))) break; render(); return; }
  if (a === "acc") { if (!fail((await sb.from("fin_access").upsert({ team_id: FN.team, status: b.dataset.s })).error)) { toast(b.dataset.s === "open" ? "🔓 조교 링크로 볼 수 있어요" : "🔒 닫았어요"); FN.load(); } return; }
  if (a === "request") {
    const q = FN.access ? sb.from("fin_access").update({ status: "requested" }).eq("team_id", FN.team) : sb.from("fin_access").insert({ team_id: FN.team, status: "requested" });
    if (!fail((await q).error)) { toast("🙋 대표님께 요청했어요"); FN.load(); }
  }
});
document.addEventListener("change", (e) => {
  if (e.target.matches("#fnView select[data-f]")) { FN.f[e.target.dataset.f] = e.target.value; return render(); }
  if (e.target.matches("#fnView input[data-oid]")) return ownSave(e.target);
  if (e.target.id === "fnTeam") { FN.team = +e.target.value; FN.lastDel = null; try { localStorage.setItem("fn-team", FN.team); } catch {} FN.shell = ""; return FN.load(); }
  if (e.target.matches("#fnView input[data-id], #fnView select[data-id]")) { saveCell(e.target); if (e.target.tagName === "SELECT") { e.target.className = `fnchip ${chip(e.target.dataset.k, e.target.value)}`; if (e.target.dataset.k === "결제수단") { e.target.closest("tr")?.classList.toggle("fnstep", e.target.value === "스탭페이"); const r = FN.rows.find((x) => x.id === e.target.dataset.id); if (e.target.value === "스탭페이" && r?.kind === "sale" && ["", "가입"].includes(String(r.vals.거래형태 ?? "").trim())) stepDlg(r); } } }
});
document.addEventListener("focusout", (e) => { if (e.target.dataset?.pend && e.target.matches("#fnView input[data-id], #fnView input[data-oid]")) { delete e.target.dataset.pend; e.target.dataset.oid ? ownSave(e.target) : saveCell(e.target); } });
document.addEventListener("toggle", (e) => { if (e.target.matches?.("#fnView .fnhelp")) try { localStorage.setItem("fn-help", e.target.open ? "1" : "0"); } catch {} }, true);
document.addEventListener("paste", (e) => {
  const t = e.target; if (!t.matches?.("#fnView input[data-id][data-k]")) return;
  const text = e.clipboardData?.getData("text/plain") ?? "";
  if (!(FN.clip && text === FN.clip.tsv) && !/[\t\n]/.test(text.replace(/\r?\n$/, ""))) return; // 밖에서 복사한 글자 하나 → 평소처럼 커서 자리에
  e.preventDefault(); pasteGrid(t, text); // 플래너에서 복사한 칸·범위, 시트 범위 → 칸 통째로
});
// 🖱 범위: 누른 채 끌기 · Shift+클릭. 다른 데를 누르면 풀림. 키보드로 칸을 옮기면 그 칸 하나로
let dragging = false;
document.addEventListener("mousedown", (e) => {
  if (e.button || !V()?.contains(e.target)) return;
  const td = tdOf(e.target);
  if (!td) { if (FN.sel && !e.target.closest?.(".fntbl")) { FN.sel = null; paintSel(); } return; }
  if (e.shiftKey && FN.sel) { e.preventDefault(); return pick(td, true); } // 포커스는 처음 칸에 그대로 (⌘C 가 거기서 옴)
  pick(td, false); dragging = true;
  if (e.target === td) { e.preventDefault(); td.querySelector("[data-k]").focus(); } // 칸 여백을 눌러도 그 칸으로
});
document.addEventListener("mouseover", (e) => {
  if (!dragging || !(e.buttons & 1)) return;
  const td = tdOf(e.target); if (!td || bodies().indexOf(td.closest("tbody")) !== FN.sel?.bi) return;
  const [id, c] = at(td); if (FN.sel.b[0] === id && FN.sel.b[1] === c) return;
  pick(td, true); const a = document.activeElement; if (a?.setSelectionRange) try { a.setSelectionRange(a.value.length, a.value.length); } catch {} // 처음 칸 글자가 같이 칠해지지 않게
});
document.addEventListener("mouseup", () => { dragging = false; });
document.addEventListener("focusin", (e) => { // ↑↓·Enter 로 옮기면 범위를 그 칸 하나로 (다시 그려서 같은 칸에 돌아온 건 그대로)
  const td = !dragging && tdOf(e.target); if (!td || (FN.sel && FN.sel.a[0] === td.parentElement.dataset.row && FN.sel.a[1] === td.cellIndex)) return;
  pick(td, false);
});
document.addEventListener("compositionstart", (e) => { if (e.target.matches?.("#fnView input")) composing = true; });
document.addEventListener("compositionend", (e) => { if (!e.target.matches?.("#fnView input")) return; composing = false; if (pendingRender) { pendingRender = false; setTimeout(render); } });
document.addEventListener("input", (e) => { if (e.target.id === "fnQ") { FN.q = e.target.value; clearTimeout(FN.qt); FN.qt = setTimeout(render, 200); } });
// ⌨️ 구글시트처럼 칸 옮기기 (제안 세연 #49): ↑↓·Enter(Shift+Enter 위) = 같은 칸 위아래 줄, ←→ = 커서가 글 끝에 닿았을 때 옆 칸. 같은 표 안에서만
// 한글 조합 중 키는 글자 확정용 — 그때 옮기면 마지막 글자가 사라지거나 두 번 들어감
document.addEventListener("keydown", (e) => {
  const t = e.target; if (e.isComposing || e.altKey || !t.matches?.("#fnView input[data-k], #fnView select[data-k]")) return;
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && canEdit()) { e.preventDefault(); t.blur(); return insertBelow(t.dataset.id, e.shiftKey); } // blur → 적던 칸 먼저 저장(복사에 들어가게)
  if ((e.ctrlKey || e.metaKey) && (e.code === "KeyC" || e.key.toLowerCase() === "c")) { // 한글 자판이어도 C 자리
    const td = t.closest("td"), b = boxOf(FN.sel), part = t.tagName === "INPUT" && t.selectionStart !== t.selectionEnd && !(t.selectionStart === 0 && t.selectionEnd === t.value.length);
    if (e.shiftKey) { e.preventDefault(); return copyLine(td); }
    if (many(b)) { e.preventDefault(); return copySel(b); }
    if (part) return; // 마우스로 글자 일부를 골랐으면 그 글자만 (평소 복사)
    e.preventDefault(); FN.sel = { bi: bodies().indexOf(td.closest("tbody")), a: at(td), b: at(td) }; return copySel(boxOf(FN.sel));
  }
  if ((e.ctrlKey || e.metaKey) && (e.code === "KeyV" || e.key.toLowerCase() === "v") && t.tagName === "SELECT" && canEdit() && FN.clip) { e.preventDefault(); return pasteGrid(t, FN.clip.tsv); } // ▾ 칸엔 붙여넣기가 안 와서 복사해 둔 칸·범위로
  if (e.ctrlKey || e.metaKey) return;
  if (e.key === "Escape" && (FN.clip || many(boxOf(FN.sel)))) { FN.clip = null; FN.sel = null; paintSel(); return; }
  const inp = t.tagName === "INPUT", k = e.key, len = inp ? t.value.length : 0;
  const dy = k === "ArrowDown" || (k === "Enter" && inp && !e.shiftKey) ? 1 : k === "ArrowUp" || (k === "Enter" && inp && e.shiftKey) ? -1 : 0;
  const dx = k === "ArrowRight" && (!inp || (t.selectionStart === len && t.selectionEnd === len) || (t.selectionStart === 0 && t.selectionEnd === len)) ? 1 : k === "ArrowLeft" && (!inp || t.selectionEnd === 0 || (t.selectionStart === 0 && t.selectionEnd === len)) ? -1 : 0;
  if (!dy && !dx) return;
  const cells = (box) => [...box.querySelectorAll("input[data-k], select[data-k]")];
  const list = dy ? cells(t.closest("table")).filter((x) => x.dataset.k === t.dataset.k) : cells(t.closest("tr"));
  const to = list[list.indexOf(t) + (dy || dx)];
  if (!to) { if (k === "Enter") t.blur(); return; }
  e.preventDefault(); to.focus(); to.select?.(); to.scrollIntoView({ block: "nearest", inline: "nearest" });
});
document.addEventListener("keydown", (e) => { // 🔒 대표 비용 표: Enter = 저장하고 아래 줄 같은 칸 (Shift+Enter 위), 끝이면 칸 떠남
  const t = e.target; if (e.key !== "Enter" || e.isComposing || !t.matches?.("#fnView input[data-oid]")) return;
  e.preventDefault();
  const list = [...t.closest("table").querySelectorAll(`input[data-ok="${t.dataset.ok}"]`)], to = list[list.indexOf(t) + (e.shiftKey ? -1 : 1)];
  if (to) { to.focus(); to.select(); } else t.blur();
});
document.addEventListener("keydown", (e) => { // ⌘Z (칸 밖) = 방금 🗑 지운 줄 되살리기. 칸 안에선 평소처럼 글자 되돌리기
  if (view !== "fn" || !FN.lastDel?.length || !(e.ctrlKey || e.metaKey) || e.shiftKey || !(e.code === "KeyZ" || e.key.toLowerCase() === "z") || document.activeElement?.matches?.("input, select, textarea") || document.querySelector("dialog[open]")) return;
  e.preventDefault(); restoreRows(FN.lastDel);
});
document.addEventListener("focusout", (e) => { if (dirty && e.target.matches("#fnView input")) setTimeout(() => { if (dirty && !V().contains(document.activeElement)) { dirty = false; FN.load(); } }, 300); });
})();

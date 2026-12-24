// 💼 재무 계산 (fin.js·tools/test-fin.js 공용) → window.FNC. 칸 이름은 시트 헤더 그대로 (planner-fin/merge.ts 와 같아야 함)
(() => {
const SALE_H = ["날짜", "멤버쉽", "매출", "이름", "언어", "거래형태", "결제수단", "카드사", "할부개월", "결제상세", "코멘트", "가입경로", "Lv", "전화번호", "상담자", "전산입력", "성별", "나이"];
const COST_H = ["구분", "날짜", "사용처", "금액", "비고", "근무시간"];
// 시트 드롭다운(데이터 확인)과 같은 목록 — 목록에 없는 값도 그대로 둠(옛 줄·시트에서 직접 친 값)
const OPTS = {
  거래형태: ["※", "가입", "환불", "멤버쉽변경", "결제방법변경", "차액결제(분할납부)", "디파짓(가입/환불)", "양도", "환불정산", "시작전환불", "전화영어전환"],
  결제수단: ["카드", "개인이체", "법인이체", "링크페이", "스탭페이", "현찰"],
  카드사: ["삼성", "현대", "국민", "신한", "비씨", "하나", "롯데", "농협", "우리", "기타"],
  할부개월: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"],
};
// 👆 눌러서 고르는 칸 (대표 12-24): 기본 목록 + 이 지점이 최근에 쓴 값(picks). 거래형태로 고르는 말(환불·분할·업그레이드…)이 붙은 멤버쉽과 회차(2/6)는 목록에 안 넣음 — 필요하면 칸에 그냥 적으면 됨
const PICK = {
  멤버쉽: ["Pro", "Plus", "Premium", "Pro Max", "Basic", "Lite", "1M", "2M", "3M", "A+", "H+", "VVIP", "VVIP+", "SL", "dep"],
  언어: ["영어", "일본어", "중국어", "스페인어", "영어, 일본어"],
  가입경로: ["인스타", "네이버", "검색", "지인소개", "친구소개", "구글", "페이스북", "당근", "유튜브", "카카오", "워크인", "재등록", "기타"],
  Lv: ["0", "0.5", "0+", "1-", "1", "1+", "2-", "2", "2+", "3-", "3", "3+", "4-", "4", "4+", "5-", "5", "5+", "6", "7"],
  상담자: [],
  전산입력: ["o", "완", "미완"],
  성별: ["남", "여"],
  나이: ["10대", "20대", "30대", "40대", "50대", "60대", "70대"],
};
const ACTS = /환불|정산|분할|업그레이드|업글|다운그레이드|변경|양도|차액|고민|\d\s*\/\s*\d|>/;
// now = 이 달 줄(한 번만 써도 나옴 — 새 이름을 적으면 다음 줄부터 고를 수 있게), past = 지난 두 달 줄(두 번 이상 쓴 것만 — 오타 거름). 대소문자·띄어쓰기만 다른 건 하나로
function picks(k, now, past) {
  const key = (v) => v.toLowerCase().replace(/\s+/g, ""), seen = new Set(PICK[k].map(key)), m = new Map();
  for (const [rows, w] of [[now, 2], [past, 1]]) for (const vals of rows) {
    const v = String(vals[k] ?? "").replace(/[\u0000-\u001f]/g, "").trim();
    if (!v || v.length > 14 || seen.has(key(v)) || (k === "멤버쉽" && ACTS.test(v))) continue;
    const x = m.get(key(v)) ?? { v, n: 0 }; x.n += w; m.set(key(v), x);
  }
  return [...PICK[k], ...[...m.values()].filter((x) => x.n >= 2).sort((a, b) => b.n - a.n || a.v.localeCompare(b.v, "ko")).slice(0, 20).map((x) => x.v)];
}
// 📅 달력 한 달: 일요일부터 7칸씩, 빈 칸은 "" (ym = 'YYYY-MM')
function calDays(ym) {
  const y = +ym.slice(0, 4), m = +ym.slice(5, 7), out = Array(new Date(y, m - 1, 1).getDay()).fill("");
  for (let d = 1, n = new Date(y, m, 0).getDate(); d <= n; d++) out.push(`${ym}-${p2(d)}`);
  return out;
}
// 칩 색 (시트와 같게): 환불·시작전환불 = 주황, 가입 = 초록, 나머지 = 회색
const chip = (k, v) => k !== "거래형태" ? "" : v === "환불" || v === "시작전환불" ? "or" : v === "가입" ? "gr" : "";
const SECTIONS = ["고정비", "변동비", "광고비", "행정조교", "전일조교", "상담조교", "본사지출", "지점기타지출"];
// 🧑‍🏫 리더 디파짓: 돌려줄 돈이라 매출·비용·수익에 안 넣음. 줄은 비용표(구분 = 이 값)에 저장 → 시트 비용 탭으로도 복사됨
const DEPOSIT = "리더 디파짓";
const isDeposit = (r) => r.kind === "cost" && String(r.vals.구분 ?? "").trim() === DEPOSIT;
// 📚 교재값: 회원에게 받은 교재 판매 금액 (신고 은서). 수익에는 더하고 매출·수수료·목표엔 안 넣음. 줄은 디파짓처럼 비용표(구분 = 이 값)에 저장
const BOOK = "교재값";
const isBook = (r) => r.kind === "cost" && String(r.vals.구분 ?? "").trim() === BOOK;
// 🍽 지점 회식비 (대표 12-24): 지점마다 한 달 30만원. 조교·리더·멤버와 유대를 쌓는 데 쓰는 돈이라 진짜 비용 → 비용 합계에 들어감. 사유(비고 칸)를 꼭 적음
const MEAL = "지점 회식비", MEAL_MAX = 300000;
const isMeal = (r) => r.kind === "cost" && String(r.vals.구분 ?? "").trim() === MEAL;
const toNum = (v) => {
  if (typeof v === "number") return v;
  const s = String(v ?? "").replace(/[₩,\s원]/g, "");
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
};
const p2 = (n) => String(n).padStart(2, "0");
// '10/6'·'10.6'·'10/6/2026'·'2026/10/6'·'2026-10-06' → 'YYYY-MM-DD' (연도 없으면 장부 달의 연도). 못 읽으면 적은 그대로
function normDate(s, month) {
  const t = String(s ?? "").trim(); if (!t) return "";
  const p = t.split(/[\/.\-\s]+/).filter(Boolean).map(Number);
  if (p.some(isNaN) || p.length < 2 || p.length > 3) return t;
  let y = +month.slice(0, 4), m, d;
  if (p.length === 2) [m, d] = p; else if (p[0] > 999) [y, m, d] = p; else [m, d, y] = p;
  if (y < 100) y += 2000;
  return m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${p2(m)}-${p2(d)}` : t;
}
// ⚠️ 덜 쓴·확인할 줄 (울산 마야 제안 10-29): 꼭 있어야 할 칸이 비었거나, 금액이 숫자가 아니거나, 환불인데 + 금액이면 [칸, 이유]
const empty = (v) => String(v ?? "").trim() === "";
const REFUND = new Set(["환불", "시작전환불"]);
const isRefund = (r) => r.kind === "sale" && REFUND.has(String(r.vals.거래형태 ?? "").trim());
// 시트 안내문 줄 (예: 울산 '이 아래부터는 팔로…'): 날짜 칸에만 날짜 아닌 글이 있고 나머지 다 빈 줄 → 확인할 줄에서 뺌
const noteRow = (r) => { const v = r.vals, d = String(v.날짜 ?? "").trim(); return !!d && !/^\d{4}-\d{2}-\d{2}$/.test(d) && !/\d/.test(d) && Object.entries(v).every(([k, x]) => k === "날짜" || empty(x)); };
function problems(r) {
  if (noteRow(r)) return [];
  const v = r.vals, need = r.kind === "sale" ? ["날짜", "멤버쉽", "매출", "이름", "거래형태", "결제수단", "상담자"] : ["사용처", "금액"];
  if (r.kind === "sale" && String(v.결제수단 ?? "").trim() === "카드") need.push("카드사", "할부개월");
  if (r.kind === "sale" && String(v.거래형태 ?? "").trim() === "가입") need.push("전화번호", "가입경로");
  if (r.kind === "cost" && ["본사지출", "지점기타지출", DEPOSIT, BOOK, MEAL].includes(String(v.구분 ?? "").trim())) need.push("날짜");
  if (isMeal(r)) need.push("비고");
  const out = need.filter((k) => empty(v[k])).map((k) => [k, k === "비고" ? "사유를 꼭 적어요" : "비었어요"]), ak = r.kind === "sale" ? "매출" : "금액";
  if (!empty(v[ak]) && toNum(v[ak]) === null) out.push([ak, "숫자만 적어요 (글자가 섞이면 합계에서 빠져요)"]); // 예: '228000(1/5)'
  else if (isRefund(r) && toNum(v[ak]) > 0) out.push([ak, "환불은 − 금액으로 (합계는 −로 셌어요)"]);
  if (stepNoTurn(r)) out.push(["코멘트", "스탭페이는 회차를 적어요 (예: 2/6 · 한 번에 다 결제면 1/1) — 매출 칸 [🔁 입력]으로 총액·개월을 적으면 자동으로 돼요"]);
  return out;
}
const missing = (r) => problems(r).map((x) => x[0]);
// 🔁 스탭페이 다음 회차 (대표 11-30): 결제수단 스탭페이 + 가입·차액결제(분할납부) + 금액 + → 회차(n/N)를 멤버쉽 → 코멘트 순으로 찾음
const STEP_T = new Set(["가입", "차액결제(분할납부)"]);
const isStep = (r) => r.kind === "sale" && String(r.vals.결제수단 ?? "").trim() === "스탭페이" && STEP_T.has(String(r.vals.거래형태 ?? "").trim()) && (toNum(r.vals.매출) ?? 0) > 0;
function turnOf(v) { // '2/6'·'A+(3/6)'·'스텝페이6개월 (3/6)' → { k, n, of, at, len } — 회차는 최대 12회(운영 최대 1/12) → '11/30'·'12/5' 같은 날짜는 건너뜀
  for (const k of ["멤버쉽", "코멘트"]) for (const m of String(v[k] ?? "").matchAll(/(\d{1,2})\s*\/\s*(\d{1,2})/g)) if (+m[1] >= 1 && +m[1] <= +m[2] && +m[2] <= 12) return { k, n: +m[1], of: +m[2], at: m.index, len: m[0].length };
  return null;
}
const stepNoTurn = (r) => isStep(r) && String(r.vals.날짜 ?? "") >= "2026-11-01" && !turnOf(r.vals); // 11월 줄부터 (지난 장부는 그대로)
// 🔁 스탭페이 입력 창 (대표 12-12: 총액을 매출에 적고 회차를 안 적던 것) → 바꿀 칸. 매출 = 매달 받는 금액(기본 총액 ÷ 개월), 회차 n/N 은 있던 자리에서 바꾸고 없으면 코멘트 앞에
function stepFill(vals, { total, months, turn = 1, pay = Math.round(total / months) }) {
  const t = turnOf(vals), k = t ? t.k : "코멘트", s = String(vals[k] ?? ""), tag = `${turn}/${months}`;
  const out = { 매출: pay, 할부개월: String(months), [k]: t ? s.slice(0, t.at) + tag + s.slice(t.at + t.len) : s.trim() ? `${tag}, ${s.trim()}` : tag };
  if (empty(vals.결제상세)) out.결제상세 = `총 ${total.toLocaleString("ko-KR")}`;
  if (empty(vals.거래형태)) out.거래형태 = "가입";
  return out;
}
// 다음 달 같은 날 (사용자 11-30: 34일 뒤 대신) — 1/31 → 2/28 처럼 그 달에 없는 날은 마지막 날
const nextDay = (d) => { const y = +d.slice(0, 4), m = +d.slice(5, 7), ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1; return `${ny}-${p2(nm)}-${p2(Math.min(+d.slice(8, 10), new Date(ny, nm, 0).getDate()))}`; };
// 다음 회차 줄 칸 (없으면 null: 스탭페이 아님·날짜 없음·회차 없음·마지막 회차). 전산입력은 새로 해야 해서 비움
function stepNext(r) {
  const d = String(r.vals.날짜 ?? ""), t = isStep(r) && /^\d{4}-\d{2}-\d{2}$/.test(d) && turnOf(r.vals);
  if (!t || t.n >= t.of) return null;
  const v = Object.fromEntries(SALE_H.map((k) => [k, r.vals[k] ?? ""])), s = String(v[t.k]);
  return { ...v, 날짜: nextDay(d), [t.k]: s.slice(0, t.at) + `${t.n + 1}/${t.of}` + s.slice(t.at + t.len), 전산입력: "" };
}
// 금액: 환불·시작전환불인데 + 로 적었으면 − 로 셈 (+ 로 세면 순매출이 두 배로 틀림)
const amt = (r) => { const a = toNum(r.vals[r.kind === "sale" ? "매출" : "금액"]) ?? 0; return isRefund(r) && a > 0 ? -a : a; };
// 매출(+)·환불(−)·순매출·구분별 비용·결제수수료(순매출 × %)·교재값·수익
function summary(rows, feePct) {
  const s = { plus: 0, minus: 0, net: 0, cost: 0, fee: 0, book: 0, profit: 0, bySec: {} };
  for (const r of rows) {
    if (isDeposit(r)) continue;
    const a = amt(r);
    if (isBook(r)) { s.book += a; continue; }
    if (r.kind === "sale") { if (a >= 0) s.plus += a; else s.minus += a; }
    else { const k = (r.vals.구분 || "").trim() || "기타"; s.bySec[k] = (s.bySec[k] ?? 0) + a; s.cost += a; }
  }
  s.net = s.plus + s.minus;
  s.fee = Math.round(Math.max(0, s.net) * (feePct ?? 0) / 100);
  s.profit = s.net - s.cost - s.fee + s.book;
  return s;
}
// 🟠 인건비 = 조교 급여 세 묶음, 광고비 = 비용 표 '광고비' 묶음 + 온라인 광고비(대표 비용 표). 두 값 다 없으면 null = '아직 없음' (대표 12-23)
const LABOR = ["행정조교", "전일조교", "상담조교"];
const AD_CH = [/메타|인스타|페이스북|페북/, /네이버/, /chatgpt|챗gpt|챗지피티|openai|오픈ai/i, /당근/, /구글/];
const secOf = (r) => (r.vals.구분 || "").trim(), paid = (rows, secs) => rows.filter((r) => r.kind === "cost" && secs.includes(secOf(r)) && amt(r) !== 0);
// 비용 표에 이미 금액이 적힌 매체는 온라인 광고비에서 뺌 — 구미점처럼 표에 직접 적는 지점에서 같은 광고비가 두 번 더해지지 않게
function adExtra(rows, ads) {
  const has = AD_CH.filter((re) => paid(rows, ["광고비"]).some((r) => re.test(r.vals.사용처 || "")));
  return (ads ?? []).filter((a) => a.amount != null && !has.some((re) => re.test(a.name)));
}
function orangeSums(rows, ads) {
  const add = (rs) => rs.reduce((n, r) => n + amt(r), 0), t = paid(rows, ["광고비"]), x = adExtra(rows, ads), l = paid(rows, LABOR);
  return { ads: t.length || x.length ? add(t) + x.reduce((n, a) => n + Number(a.amount), 0) : null, labor: l.length ? add(l) : null };
}
// 관리자 체크: 날짜(YYYY-MM-DD)마다 매출·비용·수익·누적 — 날짜 없는 비용(월세 등)은 '날짜 없음' 한 줄
function daily(rows) {
  const m = new Map();
  for (const r of rows) {
    if (isDeposit(r)) continue;
    const d = /^\d{4}-\d{2}-\d{2}$/.test(r.vals.날짜 || "") ? r.vals.날짜 : "";
    const x = m.get(d) ?? { day: d, sale: 0, cost: 0, book: 0 }; m.set(d, x);
    if (isBook(r)) x.book += amt(r); else if (r.kind === "sale") x.sale += amt(r); else x.cost += amt(r);
  }
  let acc = 0;
  return [...m.values()].sort((a, b) => (a.day || "9").localeCompare(b.day || "9")).map((x) => { const profit = x.sale - x.cost + x.book; return { ...x, profit, acc: (acc += profit) }; });
}
// ＋/⧉ 바로 아래에 새 줄: 새 순서 번호 + 밑에서 밀어야 할 줄 [[id, 새 번호]] (같은 번호 줄은 id 순 — fin.js sorted 와 같게)
function below(rows, id) {
  const list = [...rows].sort((a, b) => a.sort - b.sort || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)), i = list.findIndex((x) => x.id === id), sort = list[i].sort + 1, bump = [];
  for (let j = i + 1, need = sort + 1; j < list.length && list[j].sort < need; j++, need++) bump.push([list[j].id, need]);
  return { sort, bump };
}
// 🔒 대표만 보는 고정비·변동비 (fin_owner, 대표 12-03) — 줄 = { kind: fixed|var, name, amount, note, sort }
const OWN_K = { fixed: "고정비", var: "변동비" };
const ownSum = (rows, kind) => rows.filter((r) => r.kind === kind).reduce((n, r) => n + (toNum(r.amount) ?? 0), 0);
// 새 달을 처음 열 때 가장 최근 달 줄을 복사: 고정비 = 금액·비고째, 변동비 = 항목 이름만 (금액은 그 달에 새로)
const ownCarry = (prev) => prev.map((r) => r.kind === "fixed" ? { kind: r.kind, name: r.name, amount: r.amount ?? null, note: r.note ?? "", sort: r.sort } : { kind: r.kind, name: r.name, amount: null, note: "", sort: r.sort });
const NUMH = new Set(["매출", "금액", "근무시간"]);
// 📋 범위 복사·붙이기 (엑셀·구글 시트처럼): 탭 = 옆 칸, 줄바꿈 = 아래 줄, 탭·줄바꿈·따옴표가 든 칸은 "따옴표" (시트와 같은 규칙)
const toTsv = (grid) => grid.map((row) => row.map((v) => { v = String(v ?? ""); return /[\t\n\r"]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }).join("\t")).join("\n");
function parseTsv(text) {
  const s = String(text ?? "").replace(/\r\n?/g, "\n"), out = [];
  let row = [], i = 0;
  for (;;) {
    let v = null;
    if (s[i] === '"') { // "따옴표 칸" — 닫는 따옴표 뒤가 탭·줄바꿈·끝일 때만
      let j = i + 1, w = "";
      while (j < s.length && !(s[j] === '"' && s[j + 1] !== '"')) { w += s[j]; j += s[j] === '"' ? 2 : 1; }
      if (j < s.length && (j + 1 >= s.length || s[j + 1] === "\t" || s[j + 1] === "\n")) { v = w; i = j + 1; }
    }
    if (v === null) { let e = i; while (e < s.length && s[e] !== "\t" && s[e] !== "\n") e++; v = s.slice(i, e); i = e; }
    row.push(v.trim());
    if (i >= s.length) { out.push(row); break; }
    if (s[i] === "\n") { out.push(row); row = []; }
    i++;
  }
  while (out.length && out[out.length - 1].every((c) => c === "")) out.pop(); // 시트 복사는 끝에 줄바꿈이 붙음
  return out;
}
const normCell = (h, v, month) => (h === "날짜" ? normDate(v, month) : NUMH.has(h) && v !== "" ? toNum(v) ?? v : v);
window.FNC = { PICK, picks, calDays, MEAL, MEAL_MAX, isMeal, LABOR, adExtra, orangeSums, OWN_K, ownSum, ownCarry, isStep, stepNoTurn, stepFill, turnOf, nextDay, stepNext, toTsv, parseTsv, normCell, below, OPTS, chip, missing, problems, SALE_H, COST_H, SECTIONS, DEPOSIT, isDeposit, BOOK, isBook, toNum, normDate, summary, daily, amt };
})();

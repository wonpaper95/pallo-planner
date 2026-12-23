// 💰 매니저 인센티브 계산 (inc.js·tools/test-inc.js 공용) → window.INCC. 공식은 매니저용 '인센티브_산정_안내_(지점)_2026-12' 그대로
// 저장소가 공개라 광고비·조교 인건비·고정비 같은 실제 금액은 여기 안 둠 — 대표 계정 설정(prefs.inc)에만 저장. 금액 단위 = 만 원
(() => {
const DEF = {
  cur: "dg",
  c: { fee: 7, roy: 3, ins: 10, base: 250, mgr: 2, pay: "45", from: 5000, to: 10000, step: 1000,
       tiers: [[4500, 5], [5000, 6], [6000, 7], [7000, 8], [8000, 10]] },
  b: {
    dg: { name: "대구영어", S: 5000, thr: 5000, adBase: 0, adStep: 120, joBase: 0, joStep: 50, fixed: 0, leaders: 0, note: "" },
    us: { name: "울산", S: 5000, thr: 4500, adBase: 0, adStep: 120, joBase: 0, joStep: 50, fixed: 0, leaders: 0, note: "" },
    ij: { name: "대구일중", S: 5000, thr: 4000, adBase: 0, adStep: 120, joBase: 0, joStep: 50, fixed: 0, leaders: 0, note: "" },
  },
};
// 결제율 → 비율 조정 %p (12-23 대표 확정: 60↑ +2 · 50~60 +1 · 45~50 그대로 · 40~45 −1 · 40 밑 인센 0)
const ADJ = { 60: 2, 50: 1, 45: 0, 40: -1 };
const clone = (o) => JSON.parse(JSON.stringify(o));
// 저장된 값(일부만 있어도 됨)을 기본값 위에 덮기
function merge(s) {
  const st = clone(DEF);
  if (!s || typeof s !== "object") return st;
  if (s.cur in st.b) st.cur = s.cur;
  Object.assign(st.c, s.c ?? {});
  if (!Array.isArray(st.c.tiers) || !st.c.tiers.length) st.c.tiers = clone(DEF.c.tiers);
  if (st.c.pay === "55") st.c.pay = "50"; // 옛 '55% 이상(+1)' 로 저장된 값 → 같은 +1 구간
  for (const k of Object.keys(st.b)) Object.assign(st.b[k], s.b?.[k] ?? {});
  return st;
}
// 판정 매출이 지점 기준 밑이면 0. 기준은 넘었는데 첫 구간 하한보다 낮으면 첫 구간 비율 (일중 4,000~4,500 = 5%)
function rateOf(judge, b, c) {
  if (c.pay === "lt40" || judge < b.thr) return 0;
  const tiers = [...c.tiers].filter((t) => t[1] > 0 || t[0] > 0).sort((a, z) => a[0] - z[0]);
  if (!tiers.length) return 0;
  let r = tiers[0][1];
  for (const t of tiers) if (judge >= t[0]) r = t[1];
  return Math.max(0, r + (ADJ[c.pay] ?? 0));
}
// 광고비·조교 인건비는 순매출 5,000만일 때 값에서 1,000만당 정한 만큼 늘어남 (5,000만 밑에선 그대로)
function calc(S, b, c) {
  const up = Math.max(0, S - 5000) / 1000;
  const ad = b.adBase + b.adStep * up, jo = b.joBase + b.joStep * up;
  const roy = S * c.roy / 100, fee = S * c.fee / 100, judge = S + b.leaders * 100;
  const contrib = judge - ad - jo - roy, rate = rateOf(judge, b, c);
  const mgr = Math.max(1, Math.round(c.mgr));
  const per = Math.max(0, contrib) * rate / 100 / mgr; // 지급 상한 없음 (대표 12-06)
  const inc = per * mgr;
  const owner = S - fee - roy - b.fixed - ad - jo - inc * (1 + c.ins / 100);
  return { S, judge, ad, jo, roy, contrib, rate, inc, per, pay: c.base + per, owner };
}
window.INCC = { DEF, merge, rateOf, calc };
})();

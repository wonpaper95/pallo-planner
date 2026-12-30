// 📞 전화회신 현황 계산 (calls.js 화면 · scripts/calls/sync.mjs 맥미니 · 테스트 공용) → window.CLC
// 뜻(제안 #92): 회신 횟수 = 남긴 기록 수 · 연락 인원 = 그날 연락한 사람 수(주·월은 날짜별 인원을 더한 값) · 예약 인원 = 그날 예약된 사람 수 · 예약률 = 예약 인원 ÷ 연락 인원
(() => {
const CLC = {
  // 같은 사람: 전화번호 뒤 8자리로 묶음. 번호가 없거나 010-0000-0000 이면 신청 번호로 (전산 통계와 같은 규칙). ⚠️ 맥미니가 이 함수만 떼어 전산 페이지 안에서도 씀 — 바깥 것을 부르지 말 것
  personKey(phone, id) { const d = String(phone ?? "").replace(/\D/g, "").slice(-8); return d.length === 8 && !/^0+$/.test(d) ? d : "id" + id; },
  kstDay: (t) => new Date(Date.parse(t) + 9 * 36e5).toISOString().slice(0, 10),
  // 기록 [{ at, name, p: 사람, booked, lang: "영어, 일본어" }] → 날짜·담당자별 줄. name "" = 지점 합계(여러 명이 연락해도 한 사람)
  daily(recs) {
    const m = new Map();
    for (const r of recs) for (const name of [r.name || "이름 없음", ""]) {
      const day = CLC.kstDay(r.at), k = day + "|" + name;
      if (!m.has(k)) m.set(k, { day, name, calls: 0, p: new Set(), b: new Set(), l: {} });
      const o = m.get(k); o.calls++; o.p.add(r.p);
      if (r.booked) { o.b.add(r.p); for (const g of String(r.lang ?? "").split(",").map((s) => s.trim()).filter(Boolean)) (o.l[g] ??= new Set()).add(r.p); }
    }
    return [...m.values()].map((o) => ({ day: o.day, name: o.name, calls: o.calls, people: o.p.size, booked: o.b.size, langs: Object.fromEntries(Object.entries(o.l).map(([g, s]) => [g, s.size])) }));
  },
  // 날짜별 줄 여러 개 → 담당자별 합 (가나다순) + 지점 합계 + 나온 언어(많은 순) + 기록 있는 날 수
  sum(rows) {
    const m = new Map(), zero = (name) => ({ name, calls: 0, people: 0, booked: 0, langs: {} });
    for (const r of rows) {
      if (!m.has(r.name)) m.set(r.name, zero(r.name));
      const o = m.get(r.name); o.calls += r.calls; o.people += r.people; o.booked += r.booked;
      for (const [g, n] of Object.entries(r.langs ?? {})) o.langs[g] = (o.langs[g] ?? 0) + n;
    }
    const all = m.get("") ?? zero(""); m.delete("");
    return { list: [...m.values()].sort((a, b) => a.name.localeCompare(b.name, "ko")), all, langs: Object.keys(all.langs).sort((a, b) => all.langs[b] - all.langs[a] || a.localeCompare(b, "ko")), days: new Set(rows.map((r) => r.day)).size };
  },
  rate: (r) => (r.people ? (r.booked / r.people) * 100 : null),
  low: (r, g) => r.people >= g.min_people && CLC.rate(r) < g.pct, // 연락 인원이 적으면 안 따짐
  // 보는 기간 [첫날, 끝날]. 주 = 월~일
  range(mode, day, W) {
    if (mode === "day") return [day, day];
    if (mode === "week") { const a = W.monday(day); return [a, W.add(a, 6)]; }
    const d = W.parse(day); return [day.slice(0, 8) + "01", W.ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0))];
  },
};
if (typeof module !== "undefined") module.exports = CLC; else window.CLC = CLC;
})();

// 📞 전화회신 현황 계산 (제안 #92)
import { test } from "node:test"; import assert from "node:assert"; import { createRequire } from "node:module";
const req = createRequire(import.meta.url), C = req("../call-core.js"), W = req("../week.js");
test("같은 사람 = 전화번호 뒤 8자리, 번호 없으면 신청 번호", () => {
  assert.equal(C.personKey("+821012345678", "a"), C.personKey("010-1234-5678", "b"));
  assert.equal(C.personKey("010-0000-0000", "a"), "ida"); assert.equal(C.personKey(null, "a"), "ida"); assert.equal(C.personKey("123", "a"), "ida");
  assert.equal(eval(`({ ${C.personKey} }).personKey`)("010-1234-5678", 1), "12345678"); // 맥미니가 전산 페이지로 떼어 보내는 모양
});
test("한국 날짜", () => { assert.equal(C.kstDay("2026-12-01T00:10:00+09:00"), "2026-12-01"); assert.equal(C.kstDay("2026-11-30T15:10:00Z"), "2026-12-01"); });
const T = (d, h) => `2026-12-0${d}T${h}:00:00+09:00`;
const recs = [
  { at: T(1, "11"), name: "나조교", p: 1 }, { at: T(1, "18"), name: "나조교", p: 1, booked: true, lang: "영어, 일본어" }, // 같은 날 두 번 → 1명
  { at: T(1, "12"), name: "가조교", p: 1 }, { at: T(1, "12"), name: "가조교", p: 2 }, // 1번 사람은 둘이 연락 → 지점 합계엔 한 번
  { at: T(2, "12"), name: "나조교", p: 1, booked: true, lang: "영어" }, { at: T(2, "13"), name: null, p: 3 },
];
test("날짜·담당자별 줄과 지점 합계", () => {
  const d = C.daily(recs), at = (day, name) => d.find((r) => r.day === day && r.name === name);
  assert.deepEqual(at("2026-12-01", "나조교"), { day: "2026-12-01", name: "나조교", calls: 2, people: 1, booked: 1, langs: { 영어: 1, 일본어: 1 } });
  assert.deepEqual([at("2026-12-01", "").calls, at("2026-12-01", "").people, at("2026-12-01", "").booked], [4, 2, 1]);
  const s = C.sum(d);
  assert.deepEqual(s.list.map((r) => [r.name, r.calls, r.people, r.booked]), [["가조교", 2, 2, 0], ["나조교", 3, 2, 2], ["이름 없음", 1, 1, 0]]); // 주·월 인원 = 날짜별 인원을 더함
  assert.deepEqual([s.all.calls, s.all.people, s.all.booked, s.days, s.langs], [6, 4, 2, 2, ["영어", "일본어"]]);
  assert.deepEqual([C.sum([]).list, C.sum([]).all.people, C.rate(C.sum([]).all)], [[], 0, null]);
});
test("기준 미만 표시: 연락 인원이 적으면 빼고, 딱 기준이면 안 걸림", () => {
  const g = { pct: 5, min_people: 30 };
  assert.equal(C.low({ people: 100, booked: 4 }, g), true); assert.equal(C.low({ people: 100, booked: 5 }, g), false);
  assert.equal(C.low({ people: 29, booked: 0 }, g), false); assert.equal(C.low({ people: 30, booked: 0 }, g), true); assert.equal(C.low({ people: 0, booked: 0 }, g), false);
});
test("일·주·월 기간", () => {
  assert.deepEqual(C.range("day", "2026-12-30", W), ["2026-12-30", "2026-12-30"]);
  assert.deepEqual(C.range("week", "2027-01-03", W), ["2026-12-28", "2027-01-03"]);
  assert.deepEqual(C.range("month", "2027-02-10", W), ["2027-02-01", "2027-02-28"]);
});

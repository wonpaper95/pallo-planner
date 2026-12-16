// 전산 리드 스니펫: 표의 코멘트 칸에 '이미 등록된 회원' 글이 있어도 상세 창을 읽는지 (2026-12-16 사고)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../scripts/mk/jeonsan-extract.js", import.meta.url), "utf8");

// 스니펫이 쓰는 것만 흉내 낸 작은 화면
function fakePage(rows) {
  const el = (innerText, o = {}) => ({ innerText, children: [], parentElement: null, inTable: false, closest(s) { return s === "table" && this.inTable ? {} : null; }, querySelector: () => null, getAttribute: () => null, ...o });
  const H = ["상태", "코멘트", "지원 시간", "유입경로", "광고 매체", "광고명"];
  const box = el("이미 등록된 회원 0명"), detail = el("", { children: [box, 1, 2, 3, 4, 5] });
  box.parentElement = detail;
  let pressed = null;
  const table = el(rows.map((r) => r.comment + " 지원 시간 " + r.at).join("\n"), { inTable: true, children: Array(9) });
  const comments = rows.map((r) => el(r.comment, { inTable: true, parentElement: table }));
  // 표는 물어볼 때마다 새로 그려진 행을 준다(다시 그려지는 상황)
  const trs = () => rows.map((r) => ({ querySelectorAll: () => [
    el(r.status, { click() { box.innerText = `이미 등록된 회원 ${r.reg}명`; detail.innerText = `${box.innerText} 지원 시간 ${r.at}`; pressed = r.rsv; } }),
    el(r.comment), el(r.at), el("외부 유입"), el("인스타그램"), el(r.ad)] }));
  return { querySelector: (s) => (s === "table tbody tr" ? trs()[0] : null),
    querySelectorAll: (s) => ({ select: [], "thead th": H.map((h) => el(h)), "table tbody tr": trs(), button: [], 'button[aria-pressed="true"]': pressed ? [el(pressed)] : [], "*": [table, ...comments, detail, box] })[s] };
}

test("코멘트 칸의 같은 글에 속지 않고 등록·방문완을 읽는다", async () => {
  const document = fakePage([
    { status: "예약 확정", comment: "이미 등록된 회원", at: "2026.12.02 15:26", ad: "광고A", reg: 0, rsv: "방문완" },
    { status: "진행 중", comment: "", at: "2026.12.02 14:50", ad: "-", reg: 1, rsv: null },
    { status: "전화상 안함", comment: "", at: "2026.12.01 10:00", ad: "광고A", reg: 0, rsv: null },
    { status: "진행 중", comment: "", at: "2026.11.30 10:00", ad: "광고A", reg: 0, rsv: null }, // cutoff 밖
  ]);
  const run = new Function("document", "setTimeout", `${src}; return __mkJeonsan;`)(document, (f) => setImmediate(f));
  const r = await run("2026-12-01");
  assert.equal(r.unverified, 0);
  assert.deepEqual(r.leads.map((l) => l.status), ["방문완", "등록", "전화상 안함"]);
  assert.equal(r.leads[1].source_key, "2026-12-02T14:50||0");
});

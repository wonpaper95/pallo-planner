// 📞 리더 보드에 보이는 번호 모양 (제안 #91): 줄표 없는 11자리만 바꾸고 나머지는 적힌 그대로
import { test } from "node:test"; import assert from "node:assert"; import { createRequire } from "node:module";
const L = createRequire(import.meta.url)("../leaders-core.js");
test("리더 번호 모양", () => {
  const T = { "01012345678": "010-1234-5678", " 010-1234-5678": "010-1234-5678", "010-1111-2222 / 010-3333-4444": "010-1111-2222 / 010-3333-4444", "+82 10-1234-5678": "+82 10-1234-5678", "010123456789": "010123456789", "": "" };
  for (const [a, b] of Object.entries(T)) assert.equal(L.phoneTxt(a), b); assert.equal(L.phoneTxt(null), "");
});

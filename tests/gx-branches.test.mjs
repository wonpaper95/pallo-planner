// 플래너 [외국인] 탭 지점(gx.js BR) = 공개 신청폼 지점(gx/config.js BRANCHES) — 12-31 #93: 구미점이 탭에만 있고 신청폼에 없었음
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const at = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const conf = (search) => { const w = {}; new Function("window", "location", at("gx/config.js"))(w, { hostname: "x", search }); return w.CONFIG; };
test("탭 지점과 신청폼 지점이 같음", () => {
  const BR = new Function("return " + /const BR = (\{.*?\});/.exec(at("gx.js"))[1])();
  assert.deepEqual(conf("").BRANCHES.map((b) => b.id).sort(), Object.keys(BR).sort());
});
test("지점 링크는 그 지점 인스타", () => { assert.equal(conf("?b=gumi").INSTAGRAM_HANDLE, "pallo_gumi"); assert.equal(conf("?b=ulsan").INSTAGRAM_HANDLE, "pallo_ulsan"); });

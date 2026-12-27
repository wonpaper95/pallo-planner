// 전산 안에 끼운 화면만 원래 주소의 로그인을 빌리는지 (embed-login.js)
import test from "node:test"; import assert from "node:assert/strict"; import vm from "node:vm"; import { readFileSync } from "node:fs";
const SRC = readFileSync(new URL("../embed-login.js", import.meta.url), "utf8"), OFFICE = "https://pallo-office.netlify.app";
const store = (o = {}) => ({ o, getItem: (k) => o[k] ?? null, setItem: (k, v) => void (o[k] = v), removeItem: (k) => void delete o[k] });
const locks = (log, name) => ({ request: async (n, fn) => (log.push(name + ":" + n), fn()) });
function load({ top = [OFFICE], ask, noApi } = {}) {
  const log = [], mine = store({ t: "틀" }), theirs = store({ t: "원래주소" }), asked = [];
  const ctx = { location: { ancestorOrigins: top }, localStorage: mine, navigator: { locks: locks(log, "틀") },
    document: noApi ? {} : { requestStorageAccess: (x) => (asked.push(x), ask ? ask() : Promise.resolve({ localStorage: theirs, locks: locks(log, "원래주소") })) } };
  vm.runInNewContext(SRC, ctx); return { auth: ctx.SB_OPTIONS?.auth, log, mine, theirs, asked };
}
test("전산 안: 원래 주소의 로그인을 읽고 쓰고 지움, 잠금도 같이", async () => {
  const x = load(); assert.equal(await x.auth.storage.getItem("t"), "원래주소"); assert.equal(await x.auth.storage.getItem("없음"), null);
  await x.auth.storage.setItem("n", "1"); assert.equal(x.theirs.o.n, "1"); assert.equal(x.mine.o.n, undefined);
  await x.auth.storage.removeItem("t"); assert.equal(x.theirs.o.t, undefined); assert.equal(x.mine.o.t, "틀");
  assert.equal(await x.auth.lock("L", -1, async () => 7), 7); assert.deepEqual(x.log, ["원래주소:L"]);
});
test("브라우저가 거절하거나 저장소를 안 주면 틀 안 저장소로", async () => {
  for (const ask of [() => Promise.reject(new Error("NotAllowed")), () => Promise.resolve(undefined), () => Promise.resolve({})]) {
    const x = load({ ask }); assert.equal(await x.auth.storage.getItem("t"), "틀"); await x.auth.lock("L", -1, async () => {}); assert.deepEqual(x.log, ["틀:L"]);
  }
});
test("전산 새 주소(맥미니)에서도 빌림", async () => {
  const x = load({ top: ["https://macmini.tail3ae42c.ts.net"] }); assert.equal(await x.auth.storage.getItem("t"), "원래주소");
});
test("전산이 아니면 묻지도 않고 전과 똑같이", () => {
  for (const top of [[], ["https://evil.example"], ["https://pallo-office.netlify.app.evil.example"], [OFFICE, "https://evil.example"], ["http://pallo-office.netlify.app"], ["https://macmini.tail3ae42c.ts.net:10000"], ["http://macmini.tail3ae42c.ts.net"]]) {
    const x = load({ top }); assert.equal(x.auth, undefined, String(top)); assert.equal(x.asked.length, 0);
  }
  assert.equal(load({ noApi: true }).auth, undefined);
});
test("CS 보드의 같은 파일이 다르지 않음", { skip: !process.env.CS_SITE }, () => assert.equal(readFileSync(process.env.CS_SITE + "/embed-login.js", "utf8"), SRC));

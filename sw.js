// 앱처럼 설치 + 데드라인 푸시 알람. ⚡ 저장해 둔 화면부터 바로 엶(12-22): 첫 화면과 ?v= 붙은 파일은 이 기기 것을 쓰고, 새 배포는 index.html 의 checkVer 가 version.txt 를 보고 새 첫 화면을 받아 온 뒤 새로고침.
const CACHE = "planner-v4", HOME = new URL("./", self.location).pathname;
const isHome = (u) => u.pathname === HOME || u.pathname === HOME + "index.html";
const verOf = (s) => s.match(/[?&]v=(\d{12})$/)?.[1];

self.addEventListener("install", (e) => { e.waitUntil(getHome()); self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))); // planner-v3 은 확인할 때마다 쌓여 수천 개까지 커졌던 것
  self.clients.claim();
});
const get = (url) => fetch(url, { cache: "no-cache", credentials: "same-origin" }); // 브라우저 10분 캐시 무시하고 서버에 확인
const put = async (key, r) => { if (r.status === 200) await (await caches.open(CACHE)).put(key, r); };
async function getHome() { // 첫 화면을 새로 받아 저장하고, 지난 버전 파일은 지움
  const r = await get(HOME), v = (await r.clone().text()).match(/name="app-version" content="(\d{12})"/)?.[1];
  if (!v) return r;
  await put(HOME, r.clone());
  const c = await caches.open(CACHE); for (const k of await c.keys()) if (verOf(k.url) && verOf(k.url) !== v) await c.delete(k);
  return r;
}
// 배포 직후 10분 안에 받은 파일은 아직 옛 내용일 수 있음(깃허브 서버마다 바뀌는 때가 다름) → 쓰면서 뒤에서 한 번 더 받아 둠
const tooFresh = (v, r) => !(Date.parse(r.headers.get("date")) - Date.parse(v.replace(/(....)(..)(..)(..)(..)/, "$1-$2-$3T$4:$5+09:00")) > 6e5);
self.addEventListener("fetch", (e) => {
  const q = e.request, u = new URL(q.url), v = verOf(q.url);
  if (q.method !== "GET" || u.origin !== location.origin || u.pathname.endsWith("/version.txt")) return; // supabase 요청·버전 확인은 건드리지 않음
  if (isHome(u)) return e.respondWith((async () => {
    const old = await caches.match(HOME);
    return old && q.mode === "navigate" && !["no-cache", "reload"].includes(q.cache) ? old : getHome().catch(() => old ?? Response.error()); // 직접 새로고침하면 서버 것부터
  })());
  if (v) return e.respondWith((async () => {
    const old = await caches.match(q.url), fresh = () => get(q.url).then(async (r) => { await put(q.url, r.clone()); return r; });
    if (!old) return fresh();
    if (tooFresh(v, old)) e.waitUntil(fresh().catch(() => {}));
    return old;
  })());
  e.respondWith(get(q.url).then((r) => { e.waitUntil(put(q, r.clone()).catch(() => {})); return r; }).catch(async () => (await caches.match(q)) ?? Response.error())); // 나머지는 서버 것 먼저, 끊기면 저장해 둔 것
});

self.addEventListener("push", (e) => {
  const m = e.data ? e.data.json() : { title: "팔로 플래너", body: "" };
  e.waitUntil(self.registration.showNotification(m.title, {
    body: m.body, tag: m.tag, icon: "icon-192.png", badge: "icon-192.png", requireInteraction: true, renotify: true,
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ws) =>
    ws.length ? ws[0].focus() : self.clients.openWindow("./")));
});

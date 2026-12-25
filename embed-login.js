// 🧩 전산(pallo-office) 안에 끼운 화면에서 이미 된 로그인을 같이 쓰기 (12-25)
// 크롬은 다른 사이트 안에 끼운 화면의 저장소를 따로 나눠서, 원래 주소에 로그인돼 있어도 또 로그인하라고 나온다 → 원래 주소의 저장소를 빌려 온다.
// 로그인 값을 복사하지 않고 같은 곳을 읽고 쓴다(잠금도 같이): 복사하면 한쪽이 로그인을 연장할 때 다른 쪽이 풀린다.
// 전산이 아닌 사이트가 끼우면 빌리지 않는다(로그인된 화면을 몰래 끼워 누르게 하는 것 막기). 못 빌리는 브라우저는 전처럼 틀 안에서 따로 로그인.
(() => {
  const top = location.ancestorOrigins;
  if (top?.length !== 1 || top[0] !== "https://pallo-office.netlify.app" || !document.requestStorageAccess) return;
  let own; try { own = { localStorage, locks: navigator.locks }; } catch { return; }
  const box = document.requestStorageAccess({ localStorage: true, locks: true }).then((h) => (h?.localStorage && h.locks ? h : own), () => own);
  globalThis.SB_OPTIONS = { auth: {
    storage: {
      getItem: async (k) => (await box).localStorage.getItem(k),
      setItem: async (k, v) => (await box).localStorage.setItem(k, v),
      removeItem: async (k) => (await box).localStorage.removeItem(k),
    },
    lock: async (name, _wait, fn) => (await box).locks.request(name, fn),
  } };
})();

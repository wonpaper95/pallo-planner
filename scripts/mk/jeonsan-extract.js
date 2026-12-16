// 전산 "신규 회신"(branch.pallo.co.kr/{지점코드}/admin/call) 화면에서 리드를 읽는 스니펫. 스킬이 Claude in Chrome javascript_tool 로 그 페이지에 넣어 실행한다.
// 이름·전화번호 열은 읽지 않는다. 표에서 상태·광고명·지원 시간만, 상세 창에서 "이미 등록된 회원 n명"과 예약 상태(눌린 버튼)만 읽어 돌려준다.
// 표는 지원 시간 최신순이다. cutoff(YYYY-MM-DD)보다 오래된 행이 나오면 멈춘다. 한 명당 상세 창 확인에 약 0.5~1.3초.
// 표에는 아직 진행 중인 지원자만 남아 약 한 달치뿐이다(10-30 동성로: 243명, 가장 오래된 10/05). 위쪽 '이전 달' 버튼은 데이터 보드 숫자만 바꾸고 표는 그대로라 더 옛 리드는 못 읽는다.
// 사용: javascript_tool 한 번의 실행은 45초에서 끊기므로 백그라운드로 돌린다.
//   1) 이 파일 내용 + `window.__mkLast = null; __mkJeonsan("2026-09-28").then((r) => (window.__mkLast = r));`
//   2) `for (let i = 0; i < 35 && !window.__mkLast; i++) await new Promise((r) => setTimeout(r, 1000)); window.__mkLast ? … : "running"` 를 되풀이해 기다린다
//      (짧게 묻고 나오면 뒤로 간 탭의 타이머가 느려져 한 명에 3~15초 걸린다) → 끝나면 `count`·`byStatus`·`unverified` 를 확인하고 __mkPack 으로 받아 push-leads.mjs 에 넘긴다.
// 전산 상태 필터는 스니펫이 "전체"로 바꾼다. "등록"은 상세 창의 '이미 등록된 회원'(= 멤버 명단에 같은 이름·번호)이 1명 이상일 때 (기존 회원이 다시 지원해도 1이 될 수 있음).
// "방문완"은 등록이 아니고 상세 창 '예약 상태'에서 방문완 버튼이 눌려(aria-pressed) 있을 때 — 실제로 온 사람 (대표 확인 10-30).
// 상세 창은 행을 누른 뒤 그 창의 '지원 시간'이 이 행과 같아질 때까지(최대 4초) 기다려 확인한다. 끝내 안 맞으면 등록 판정 없이 표의 상태를 쓰고 unverified 로 센다.
async function __mkJeonsan(cutoff, { maxPages = 40, settle = 300 } = {}) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const status = [...document.querySelectorAll("select")].find((s) => [...s.options].some((o) => o.value === "ALL" || o.text === "전체") && [...s.options].some((o) => /예약확정/.test(o.text)));
  if (status && status.value !== "ALL") {
    status.value = "ALL"; status.dispatchEvent(new Event("change", { bubbles: true })); await sleep(2000);
  }
  const H = [...document.querySelectorAll("thead th")].map((t) => t.innerText.trim());
  const ix = (n) => H.indexOf(n);
  for (const need of ["상태", "광고명", "지원 시간"]) if (ix(need) < 0) return { error: `열 없음: ${need} (전산 화면이 바뀌었을 수 있어요)`, headers: H.filter((h) => !/NAME|전화/.test(h)) };
  const out = [], seen = {}, byStatus = {};
  let stop = false, pages = 0, unverified = 0;
  const RSV = ["예약", "방문예정", "방문완", "변경중", "변경완", "불참", "부재"]; // 상세 창 '예약 상태' 버튼
  const TIME = /(\d{4})\.(\d{2})\.(\d{2})\s+(\d{2}):(\d{2})/;
  const stamp = (t) => { const x = (t || "").match(TIME); return x ? x.slice(1).join("") : null; };
  // 표의 코멘트 칸에 같은 글이 있을 수 있어(12-16 확인) 표 안은 뺀다.
  // 상세 창: '이미 등록된 회원' 글상자에서 위로 올라가며 '지원 시간'이 들어 있고 표는 없는 가장 가까운 묶음
  const panel = () => {
    const box = [...document.querySelectorAll("*")].find((e) => !e.closest("table") && e.children.length < 6 && /이미 등록된 회원/.test(e.innerText || "") && (e.innerText || "").length < 200);
    if (!box) return null;
    let a = box;
    for (let i = 0; i < 8 && a; i++, a = a.parentElement) if (a.querySelector("table")) return null; else if (/지원 시간/.test(a.innerText || "")) return { box, at: stamp((a.innerText || "").split("지원 시간")[1]) };
    return null;
  };
  const firstTime = () => document.querySelector("table tbody tr")?.querySelectorAll("td")[ix("지원 시간")]?.innerText;
  while (!stop && pages++ < maxPages) {
    const live = (k) => document.querySelectorAll("table tbody tr")[k]; // 표가 다시 그려지면 잡아 둔 행은 클릭이 안 먹는다 → 매번 지금 행을 찾는다
    for (let k = 0, r; (r = live(k)); k++) {
      const td = r.querySelectorAll("td"), cell = (n) => td[ix(n)]?.innerText.trim() ?? "";
      const m = cell("지원 시간").match(/(\d{4})\.(\d{2})\.(\d{2})\s+(\d{2}):(\d{2})/);
      if (!m) continue;
      const date = `${m[1]}-${m[2]}-${m[3]}`;
      if (date < cutoff) { stop = true; break; }
      const open = () => { const q = live(k)?.querySelectorAll("td"); if (q?.[ix("지원 시간")]?.innerText.trim() === cell("지원 시간")) q[ix("상태")].click(); };
      open(); await sleep(settle);
      let p = null;
      for (let i = 0; i < 27; i++) { p = panel(); if (p?.at && p.at === stamp(m[0])) break; p = null; if (i === 9 || i === 18) open(); await sleep(150); }
      const reg = p ? +((p.box.innerText || "").match(/(\d+)\s*명/)?.[1] ?? 0) : null;
      if (!p) unverified++;
      // 예약 상태 칸은 상세 창보다 늦게 뜰 수 있어 '예약 확정' 행은 조금 더 기다린다
      let rsv = null;
      for (let i = 0; p && i < (cell("상태") === "예약 확정" ? 8 : 1) && !rsv; i++) {
        rsv = [...document.querySelectorAll('button[aria-pressed="true"]')].find((b) => RSV.includes(b.innerText.trim()))?.innerText.trim() ?? null;
        if (!rsv) await sleep(150);
      }
      const ad = cell("광고명") === "-" ? "" : cell("광고명"); // 원본 광고명 유지
      const st = reg > 0 ? "등록" : rsv === "방문완" ? "방문완" : cell("상태");
      byStatus[st] = (byStatus[st] ?? 0) + 1;
      const base = `${date}T${m[4]}:${m[5]}|${ad.replace(/\|/g, "/")}`; // source_key 구분자 | 와 겹치지 않게
      seen[base] = (seen[base] ?? -1) + 1;           // 같은 분·같은 광고 지원자 구분
      out.push({ source_key: `${base}|${seen[base]}`, ad_name: ad, lead_date: date, status: st, registered: reg, rsv, channel: cell("광고 매체"), path: cell("유입경로") });
    }
    if (stop) break;
    // 페이지 넘김은 표 밖의 숫자 버튼(1 2 3 … 10). 화살표 "›"는 위쪽 '다음 달' 버튼이라 쓰면 안 된다.
    const next = [...document.querySelectorAll("button")].find((b) => !b.closest("table") && !b.getAttribute("aria-label") && b.innerText.trim() === String(pages + 1) && !b.disabled);
    if (!next) break;
    const first = firstTime();
    next.click();
    for (let i = 0; i < 20 && firstTime() === first; i++) await sleep(250);
  }
  return { count: out.length, pages, byStatus, unverified, leads: out };
}

// javascript_tool 결과는 약 2,000자에서 잘린다 → 광고명은 번호로, 상태는 한 글자로 줄여 40줄씩 받는다.
// 1) `__mkPack().ads` (광고명 목록)  2) `__mkPack(0, 40).r`, `__mkPack(40, 80).r` … 빈 배열이 나올 때까지. 매번 `total` 이 __mkLast.count 와 같은지 본다.
// 줄 형식 "YYYY-MM-DD HH:MM~광고번호~상태[~순번]" (상태 L=lead C=consult V=visit X=lost E=enroll, 순번 0 은 생략).
function __mkPack(from = 0, to = 0) {
  const L = window.__mkLast?.leads ?? [], ads = [...new Set(L.map((l) => l.ad_name))];
  const st = { "진행 중": "L", "최후 통첩": "L", "예약 확정": "C", 방문완: "V", "전화상 안함": "X", 등록: "E" };
  return { total: L.length, ads: to ? undefined : ads, r: L.slice(from, to || 0).map((l) => { const [t, , n] = l.source_key.split("|"); return `${t.slice(0, 16).replace("T", " ")}~${ads.indexOf(l.ad_name)}~${st[l.status] ?? l.status}${n !== "0" ? `~${n}` : ""}`; }) };
}

// 🎙️ 시리로 일정 넣기 연결창 (⚙️ 보기 설정에서 엶). 코드는 서버가 만들고 지문만 저장 → 새로 만들면 옛 코드는 못 씀 (0117, 서버 함수 planner-siri)
const SIRI = (() => {
  const dlg = document.createElement("dialog"); dlg.id = "siriDlg"; document.body.appendChild(dlg);
  const LINK = "https://www.icloud.com/shortcuts/6e8311b0d7d84be180c80c9f65685a7f"; // 대표 아이클라우드 공유 링크(코드 빈칸). 바꾸려면 tools/make-siri-shortcut.py → 맥 단축어 앱에서 iCloud 링크 복사
  let st = null, code = "", copied = false;
  const when = (iso) => new Date(iso).toLocaleDateString("ko-KR", { month: "long", day: "numeric" });
  function draw() {
    dlg.innerHTML = `<h3>🎙️ 시리로 일정 넣기</h3>
    <p class="ex"><b>“시리야, 플래너 입력”</b><br><b>“내일 오후 3시 치과”</b><br><span>→ 내일 칸에 <i>🕐 15:00 치과</i> 가 생기고, 30분 전에 알람이 와요</span></p>
    ${isIOS ? "" : `<p class="note">📱 아이폰에서 플래너를 열고 이 창에서 해 주세요.</p>`}
    <ol><li><button class="btn" data-s="code">${code ? (copied ? "✓ 복사했어요 (다시 복사)" : "연결 코드 복사") : st ? "새 연결 코드 만들고 복사" : "연결 코드 복사"}</button>
      ${code ? `<input readonly value="${code}" aria-label="연결 코드">${copied ? "" : `<small>자동으로 복사가 안 됐어요. 위 코드를 길게 눌러 복사해 주세요</small>`}` : st ? `<small>새로 만들면 전에 넣은 단축어는 안 돼요. 단축어 앱에서 먼저 지우고 다시 넣어 주세요</small>` : ""}</li>
    <li>${code ? `<a class="btn" href="${LINK}">아이폰에 단축어 넣기</a>` : `<button class="btn off" disabled>아이폰에 단축어 넣기</button>`}</li>
    <li><b>단축어 설정</b> → 빈칸을 길게 눌러 <b>붙여넣기</b> → <b>단축어 추가</b><small>자판이 단추를 가리면 오른쪽 ✕ 를 누르세요<br>‘이미 있습니다’가 뜨면 <b>취소</b> → 단축어 앱에서 옛것을 길게 눌러 <b>삭제</b> → 2번부터 다시</small></li>
    <li>시리에게 말해 보세요. 처음 한 번은 <b>허용</b>을 눌러 주세요.</li></ol>
    <div class="foot">${st ? `<span>연결됨 ✓ ${st.used_at ? `마지막으로 쓴 날 ${when(st.used_at)}` : "아직 안 써 봤어요"}</span><button data-s="off">연결 끊기</button>` : "<span></span>"}<button data-s="close">닫기</button></div>`;
  }
  async function load() { const { data, error } = await sb.rpc("siri_status"); if (!fail(error)) st = data?.[0] ?? null; }
  async function make() { // 새 코드 (이미 만든 창이면 그 코드 그대로)
    if (code) return code;
    const { data, error } = await sb.rpc("siri_link"); if (error) throw error;
    return (code = data);
  }
  dlg.onclick = async (e) => {
    const s = e.target.closest("[data-s]")?.dataset.s;
    if (s === "close") return dlg.close();
    if (s === "off") { const { error } = await sb.rpc("siri_unlink"); if (fail(error)) return; st = null; code = ""; return draw(); }
    if (s !== "code") return;
    const p = make(); copied = true; // 아이폰 사파리는 누른 순간에 복사를 시작해야 허락함 → 코드가 오기 전에 약속(Promise)으로 넘김
    try { await navigator.clipboard.write([new ClipboardItem({ "text/plain": p.then((c) => new Blob([c], { type: "text/plain" })) })]); } catch { copied = false; }
    try { await p; } catch (err) { return void fail(err); }
    await load(); draw();
    if (!copied) { const i = dlg.querySelector("input"); i.focus(); i.select(); }
  };
  return { async open() { code = ""; await load(); draw(); dlg.showModal(); } };
})();

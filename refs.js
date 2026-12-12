// 📎 할 일 자료: 할 일 줄의 📎 → 참고 링크·파일·📝 글(발표 내용 같은 긴 정리) 모아 두고 작업할 때 바로 열기 (tasks.refs, 파일은 비공개 task-files/<내 id>/<할 일 id>/)
// index.html 의 sb·me·tasks·save·renderWeek·esc·toast·fail 을 씀 → window.REF
// 다른 곳(🌱 언젠가 할 일)은 REF.open(행, { save(refs) → 새 행|false, folder }) 로 같은 창을 씀
// ponytail: 할 일을 지워도 올린 파일은 보관함에 남음 — 용량이 문제 되면 지울 때 같이 지우기
(() => {
const REF = (window.REF = {});
const list = (t) => (Array.isArray(t.refs) ? t.refs : []);
REF.btn = (t) => { const n = list(t).length; return `<button class="rf ${n ? "on" : ""}" data-act="ref" title="참고 링크·파일">📎${n ? ` ${n}` : ""}</button>`; };

let cur = null, ad = null; // ad = 저장 방법 (기본: 주간 할 일 tasks)
let nd = { i: -1, name: "", text: "", dirty: false }; // 📝 글 칸: refs 의 { k: "note", name, text, at } — 다시 그려도 적던 글 유지, 창 닫을 때 안 저장한 글은 자동 저장
const TASKS = { save: async (refs) => (await save(cur.id, { refs })) ? tasks.find((t) => t.id === cur.id) ?? { ...cur, refs } : false, after: () => renderWeek(), folder: () => cur.id };
const dlg = () => {
  let d = document.getElementById("refDlg"); if (d) return d;
  d = document.createElement("dialog"); d.id = "refDlg"; d.className = "wide"; document.body.appendChild(d);
  d.addEventListener("click", onClick);
  d.addEventListener("change", (e) => e.target.id === "refFile" && upload([...e.target.files]));
  d.addEventListener("input", (e) => { if (e.target.id === "refNoteText") nd.text = e.target.value; else if (e.target.id === "refNoteName") nd.name = e.target.value; else return; nd.dirty = true; });
  d.addEventListener("close", () => nd.dirty && saveNote(true));
  d.addEventListener("keydown", (e) => { if (e.target.id === "refUrl" && e.key === "Enter" && !e.isComposing) { e.preventDefault(); addLink(); } });
  d.addEventListener("dragover", (e) => e.preventDefault());
  d.addEventListener("drop", (e) => { e.preventDefault(); if (e.dataTransfer.files.length) upload([...e.dataTransfer.files]); });
  return d;
};
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
const render = () => {
  const t = cur, rs = list(t), d = dlg();
  d.innerHTML = `<h3 style="margin:0 0 2px">📎 참고 자료</h3><p class="mut" style="margin:0 0 10px;font-size:13px">${esc(t.title || "할 일")}</p>
    <label class="btn refup">📤 파일 올리기<input type="file" id="refFile" multiple hidden></label>
    <small class="mut" style="display:block;margin:4px 0 10px">눌러서 고르거나 이 창에 끌어다 놓기 · 50MB까지 · 나만 볼 수 있어요</small>
    <div class="reflist">${rs.length ? rs.map((r, i) => `<div class="refrow${r.k === "note" && i === nd.i ? " on" : ""}"><span>${r.k === "file" ? "📄" : r.k === "note" ? "📝" : "🔗"}</span>
        <button class="reflink" data-ropen="${i}" title="${r.k === "note" ? "아래 글 칸에서 보기·고치기" : "열기"}">${esc(r.name)}</button><small class="mut">${r.k === "file" ? "파일" : r.k === "note" ? `글 · ${r.text.length.toLocaleString("ko-KR")}자` : esc(host(r.url))}</small>
        <button class="btn ghost" data-rdel="${i}" title="지우기">🗑</button></div>`).join("")
      : `<div class="mut" style="padding:10px 0;font-size:14px">아직 없어요 — 링크·파일을 올리거나 아래에 글로 정리해 두면 작업할 때 바로 열 수 있어요</div>`}</div>
    <div class="refadd"><input id="refUrl" placeholder="링크 붙여넣기 (https://…)"><input id="refName" placeholder="이름 (비우면 주소)">
      <button class="btn" data-radd>추가</button></div>
    <div class="refnote"><b>📝 글로 정리하기</b> <small class="mut">${nd.i >= 0 ? `「${esc(rs[nd.i]?.name ?? "")}」 고치는 중` : "발표할 내용·생각을 길게 적어 두세요 · 여러 개 만들 수 있어요"}</small>
      <input id="refNoteName" placeholder="제목 (예: 발표 내용 · 비우면 첫 줄)" value="${esc(nd.name)}">
      <textarea id="refNoteText" maxlength="20000" placeholder="여기에 길게 적어요. 줄바꿈 그대로 저장돼요.">${esc(nd.text)}</textarea>
      <div class="refadd" style="margin-top:6px"><span style="flex:1"></span>${nd.i >= 0 || nd.text ? `<button class="btn ghost" data-rnew>새 글 쓰기</button>` : ""}<button class="btn" data-rnote>📝 저장</button></div></div>
    <div class="refadd"><span style="flex:1"></span><button class="btn ghost" data-rx>닫기</button></div>`;
};
const put = async (refs) => { const row = await ad.save(refs); if (!row) return false; cur = row; render(); ad.after?.(); return true; };
async function addLink() {
  let u = document.getElementById("refUrl").value.trim(); if (!u) return toast("링크를 붙여 넣어 주세요");
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  const name = document.getElementById("refName").value.trim() || host(u) + (new URL(u).pathname.length > 1 ? new URL(u).pathname : "");
  await put([...list(cur), { k: "link", name, url: u, at: new Date().toISOString() }]);
}
async function saveNote(quiet) {
  if (!nd.text.trim()) { nd.dirty = false; return quiet || toast("글을 적어 주세요"); }
  const rs = list(cur), o = rs[nd.i]?.k === "note" ? rs[nd.i] : null, name = nd.name.trim() || nd.text.trim().split("\n")[0].slice(0, 40);
  const item = { k: "note", name, text: nd.text, at: o?.at ?? new Date().toISOString() };
  const next = o ? rs.map((r, j) => (j === nd.i ? item : r)) : [...rs, item];
  nd = { i: o ? nd.i : next.length - 1, name, text: nd.text, dirty: false };
  if (!(await put(next))) return (nd.dirty = true), false; // 실패하면 적던 글은 칸에 그대로
  if (!quiet) toast("📝 글을 저장했어요");
  return true;
}
async function upload(files) {
  if (!files.length) return; const add = [];
  for (const f of files) {
    if (f.size > 52428800) { toast(`${f.name}: 50MB 넘어요`); continue; }
    const ext = (f.name.match(/\.[A-Za-z0-9]{1,8}$/) ?? [""])[0], path = `${me.id}/${ad.folder()}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`; // 보관함 주소는 영문만 됨 → 원래 이름은 name 에
    toast(`올리는 중… ${f.name}`);
    const { error } = await sb.storage.from("task-files").upload(path, f, { contentType: f.type || undefined }); if (fail(error)) continue;
    add.push({ k: "file", name: f.name, path, at: new Date().toISOString() });
  }
  if (add.length && (await put([...list(cur), ...add]))) toast(`📎 ${add.length}개 올렸어요`);
}
async function onClick(e) {
  const b = e.target.closest("button"); if (!b) return;
  if (b.hasAttribute("data-rx")) return dlg().close();
  if (b.hasAttribute("data-radd")) return addLink();
  if (b.hasAttribute("data-rnote")) return saveNote();
  if (b.hasAttribute("data-rnew")) { if (nd.dirty && !(await saveNote(true))) return; nd = { i: -1, name: "", text: "", dirty: false }; render(); return document.getElementById("refNoteText").focus(); }
  const rs = list(cur);
  if (b.dataset.ropen) {
    const i = +b.dataset.ropen, r = rs[i];
    if (r.k === "note") { if (nd.dirty && nd.i !== i && !(await saveNote(true))) return; if (nd.i !== i) nd = { i, name: r.name, text: r.text, dirty: false }; render(); return document.getElementById("refNoteText").focus(); }
    if (r.k === "link") return window.open(r.url, "_blank", "noopener");
    const w = window.open("", "_blank"); // 팝업 막힘 피하려고 먼저 열고 주소는 뒤에
    const { data, error } = await sb.storage.from("task-files").createSignedUrl(r.path, 3600); if (fail(error)) return w?.close();
    w ? (w.location = data.signedUrl) : (location.href = data.signedUrl);
  }
  if (b.dataset.rdel) {
    const i = +b.dataset.rdel, r = rs[i]; if (!confirm(`"${r.name}" 지울까요?`)) return;
    if (r.k === "file") await sb.storage.from("task-files").remove([r.path]);
    if (i === nd.i) nd = { i: -1, name: "", text: "", dirty: false }; else if (i < nd.i) nd.i--; // 글 칸이 가리키는 번호 맞추기
    await put(rs.filter((_, j) => j !== i));
  }
}
REF.open = (t, how = TASKS) => { if (cur !== t && cur?.id !== t.id) nd = { i: -1, name: "", text: "", dirty: false }; cur = t; ad = how; render(); dlg().showModal(); setTimeout(() => document.getElementById("refUrl")?.focus(), 50); };
})();

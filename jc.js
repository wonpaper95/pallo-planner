// ✅ [조교체크리스트] 탭 (옛 이름 조체) — claude.ai 아티팩트 '조교 체크리스트'를 플래너로 옮김. 지점 공용(매니저·조교 링크·대표), 다른 기기 실시간 (DB 0060_jc)
// 평일오전·평일오후·주말 페이지마다: 할일 × 이번 주(월~일) 칸에 담당 조교 이름표 + 메모장 2개. 지점 공용: 조교 이름(색)·대타 명단·링크 모음·사진 모음(0067, 비공개 버킷 jc-photos)
// index.html 의 sb·me·myRole·isBoss·previewTeam·teams·myName·esc·toast·fail·today·W·view 를 씀 → window.JC
(() => {
const JC = (window.JC = { team: null, page: "am", names: [], tasks: [], cells: new Map(), memos: [], subs: [], links: [], photos: [], reads: [], readsDay: "", shell: "", editSub: null });
const V = () => document.getElementById("jcView");
const PAGES = [["am", "평일오전"], ["pm", "평일오후"], ["we", "주말"], ["links", "링크 모음"], ["photos", "사진 모음"]];
const COLORS = ["#ffb3ba", "#ffdfba", "#ffffba", "#d9ffb3", "#baffc9", "#baffe0", "#baf4ff", "#bad7ff", "#c2baff", "#e0baff", "#ffbaf2", "#ffbad4"];
const LANGS = ["일본어", "중국어"];
const SLOTS = ["10:40~13:10", "10:40~16:10(휴게1시간)", "17:40~20:10", "18:40~22:10", "19:40~22:10"];
const KD = ["일", "월", "화", "수", "목", "금", "토"];
// 📖 리딩 확인(신고 은서 11-15): 페이지마다 시간대 — 일중점 기준 고정 (지점마다 다르면 시간대 표로 옮기기). 날짜 칸이라 밤 12시가 지나면 오늘 칸은 새로 비어 시작
const READ_SLOTS = { am: ["11:00"], pm: ["18:00", "20:00"], pm2: ["18:00", "20:00"], we: ["11:00", "14:00"] };
// 평일오후 1팀·2팀 (신고 원빈·구미 #68, DB 0106): 2팀 할일이 있는 지점만 탭이 둘로. 2팀 할일을 다 지우면 다시 [평일오후] 하나
const hasPm2 = () => JC.tasks.some((t) => t.page === "pm2");
const pages = () => hasPm2() ? PAGES.flatMap((p) => p[0] === "pm" ? [["pm", "평일오후 1팀"], ["pm2", "평일오후 2팀"]] : [p]) : PAGES;
const LEVELS = ["1레벨", "2레벨", "3레벨", "4레벨"];
const SECS = [["🔥 우선순위", "red"], ["⏰ 오늘 하루 끝낼 일", "yellow"]]; // 할일 칸 나누기(신고 은서 11-15): 새 칸 = ■ 구간 제목 줄 (기존 기능) + 강조 색
const slotLabel = (s) => `${+s.split(":")[0]}시${s.endsWith(":00") ? "" : ` ${s.split(":")[1]}분`}`;
const admin = () => myRole === "admin";
const jo = () => myRole === "assistant";
try { JC.page = localStorage.getItem("jc-page") || "am"; } catch {}

const week = () => { const mon = W.monday(today()); return Array.from({ length: 7 }, (_, i) => { const k = W.add(mon, i), d = W.parse(k); return { k, label: `${d.getMonth() + 1}/${d.getDate()}(${KD[d.getDay()]})`, tag: WRC.dayTag(k) }; }); }; // 금 = 공식 휴무, 공휴일 = 빨강
const dLabel = (s) => { const d = W.parse(s); return `${d.getMonth() + 1}/${d.getDate()}(${KD[d.getDay()]})`; };
const ts = (s) => new Date(s).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
const opts = (list, sel) => list.map((v) => `<option value="${esc(v)}" ${v === sel ? "selected" : ""}>${esc(v)}</option>`).join("");
const chip = (n) => `<span class="jcchip" style="background:${esc(n.color)}">${esc(n.name)}</span>`;
const pinFirst = (a) => a.slice().sort((x, y) => (y.pinned ? 1 : 0) - (x.pinned ? 1 : 0));
// 🎨 할일 강조 색 (11-08, 제안 채림): 매니저·대표가 중요한 줄에 빨강·초록·파랑·노랑. 조교는 보기만 (DB 0097 트리거가 막음)
const MARKS = [["", "없음"], ["red", "빨강"], ["green", "초록"], ["blue", "파랑"], ["yellow", "노랑"]];
const mk = (t) => t.mark ? `mk-${t.mark}` : "";
const markBtn = (t) => jo() ? "" : `<button type="button" class="jcicon jcmk ${t.mark ? "on" : ""}" data-act="mark" title="강조 색 (중요한 줄 표시)">🎨</button>`;

JC.load = async function () {
  if (admin()) { if (!JC.team) { try { JC.team = +localStorage.getItem("jc-team") || null; } catch {} } if (!teams.some((t) => t.id === JC.team)) JC.team = teams[0]?.id ?? null; }
  else JC.team = previewTeam ?? (await sb.rpc("my_team")).data ?? (await sb.rpc("assistant_team")).data ?? null; // 매니저·미리보기: 우리 지점 · 조교: 링크 지점
  window.linkTeam?.("jc", JC.team); // 🔗 주소에 지점 (#jc/ulsan, 대표만)
  if (!JC.team) { JC.shell = ""; V().innerHTML = `<div class="jcbar"><h2>✅ 조교체크리스트</h2></div><div class="jcpanel mut">지점이 정해져야 볼 수 있어요 — 대표님께 말씀해 주세요</div>`; return; }
  const t = JC.team, mon = W.monday(today());
  const [n, tk, me2, s, l, ph, rd] = await Promise.all([
    sb.from("jc_names").select("*").eq("team_id", t).order("sort").order("id"),
    sb.from("jc_tasks").select("*").eq("team_id", t).order("sort").order("id"),
    sb.from("jc_memos").select("*").eq("team_id", t).order("created_at", { ascending: false }).limit(900),
    sb.from("jc_subs").select("*").eq("team_id", t).order("created_at", { ascending: false }),
    sb.from("jc_links").select("*").eq("team_id", t).order("sort").order("id"),
    sb.from("jc_photos").select("*").eq("team_id", t).order("created_at", { ascending: false }).limit(300),
    sb.from("jc_reads").select("*").eq("team_id", t).eq("day", today()).order("created_at")]);
  if ([n, tk, me2, s, l, ph].some((r) => fail(r.error))) return;
  if (rd.error) console.warn("리딩 확인", rd.error.message); // 0104 표가 아직 없는 서버면 이 칸만 비움 (다른 세션 배포가 먼저 나가도 체크리스트는 그대로 열리게)
  await signPhotos(ph.data);
  const c = tk.data.length ? await sb.from("jc_cells").select("*").in("task_id", tk.data.map((x) => x.id)).gte("day", mon).lte("day", W.add(mon, 6)) : { data: [] };
  if (fail(c.error)) return;
  if (t !== JC.team) return; // 그 사이 지점 바꿈
  Object.assign(JC, { names: n.data, tasks: tk.data, memos: me2.data, subs: s.data, links: l.data, photos: ph.data, reads: rd.data ?? [], readsDay: today(), cells: new Map(c.data.map((x) => [`${x.task_id}|${x.day}`, x.names])) });
  if (JC.page === "pm2" && !hasPm2()) JC.page = "pm"; // 2팀이 없는 지점(대표가 지점 바꿈·2팀 할일 다 지움)
  render();
  listen();
};

// ⚡ 실시간: 다른 사람이 바꾸면 0.3초 뒤 다시 읽기 (조교체크리스트 탭 보고 있을 때만)
let chan = null;
function listen() {
  if (chan) return;
  const soon = () => { clearTimeout(soon.t); soon.t = setTimeout(() => view === "jc" && !JC.editTask && JC.load(), 300); }; // 할일 고치는 중엔 표를 다시 안 그림 (끝날 때 다시 읽음)
  chan = sb.channel("jc");
  for (const tb of ["jc_names", "jc_tasks", "jc_cells", "jc_memos", "jc_subs", "jc_links", "jc_photos", "jc_reads"]) chan.on("postgres_changes", { event: "*", schema: "public", table: tb }, soon);
  chan.subscribe();
  setInterval(() => view === "jc" && JC.readsDay && JC.readsDay !== today() && !JC.editTask && JC.load(), 60000); // 밤 12시를 넘겨 켜 둔 화면 → 오늘 리딩 확인이 새로 비어 시작
}

// ＋ 평일오후 2팀: 지금 평일오후 할일(■ 칸·강조 색 포함)을 2팀에 복사해서 시작 — 담당 이름표·메모·리딩은 따로
async function splitPm() {
  const src = JC.tasks.filter((t) => t.page === "pm").sort(bySort);
  if (!src.length) return toast("평일오후 할일을 먼저 적어 주세요");
  if (!confirm("평일오후 체크리스트를 1팀 · 2팀으로 나눌까요?\n\n· 지금 평일오후 내용은 [평일오후 1팀]으로 그대로 남아요\n· [평일오후 2팀]은 지금 할일 목록을 복사해서 시작해요 (담당 조교 이름표·메모는 빼고)\n· 2팀 할일을 다 지우면 다시 하나로 돌아가요")) return;
  const { error } = await sb.from("jc_tasks").insert(src.map((t) => ({ team_id: JC.team, page: "pm2", body: t.body, mark: t.mark ?? "", sort: t.sort })));
  if (fail(error)) return;
  JC.page = "pm2"; try { localStorage.setItem("jc-page", "pm2"); } catch {}
  toast("✅ 평일오후 2팀 체크리스트를 만들었어요"); await JC.load(); renderGrid(true);
}

// 입력칸(폼)은 지점·페이지 바뀔 때만 새로 그림 → 실시간 새로고침에 적던 글자가 안 날아감
function render() {
  const key = `${JC.team}|${JC.page}|${admin()}|${hasPm2()}`;
  if (JC.shell !== key) { JC.shell = key; V().innerHTML = shell(); }
  V().querySelectorAll("[data-pg]").forEach((b) => b.classList.toggle("on", b.dataset.pg === JC.page));
  if (JC.page === "links") return renderLinks();
  if (JC.page === "photos") return renderPhotos();
  renderSubOpts(); renderSubs(); renderReads(); renderMemos(); renderNames(); renderGrid();
}
function shell() {
  const split = JC.page === "pm" && !hasPm2() && !jo() ? `<button type="button" class="jcsplit" data-act="pm2" title="평일오후 체크리스트를 1팀·2팀으로 나눠요">＋ 평일오후 2팀 추가</button>` : "";
  const tabs = `<nav class="jctabs">${pages().map(([id, label]) => `<button data-pg="${id}">${label}</button>`).join("")}${split}</nav>`;
  const top = `<div class="jcbar"><h2>✅ 조교체크리스트 <small class="mut">지점 공용 · 실시간</small></h2>
    ${admin() ? `<select id="jcTeam">${teams.map((t) => `<option value="${t.id}" ${t.id === JC.team ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select>` : ""}</div>`;
  if (JC.page === "links") return top + tabs + `<section class="jcpanel"><h3>링크 모음</h3>
    <form class="jcform" data-f="link"><input name="label" maxlength="40" placeholder="제목 (예: 네이버 예약 관리)"><input name="url" maxlength="500" inputmode="url" placeholder="https://..."><button class="btn">추가</button></form>
    <div id="jcLinks" class="jclist"></div></section>`;
  if (JC.page === "photos") return top + tabs + `<section class="jcpanel"><h3>사진 모음 <span class="mut">세팅·정리 기준 사진 등 · 지우기는 매니저만</span></h3>
    <form class="jcform" data-f="photo"><input name="label" maxlength="60" placeholder="설명 (선택, 예: 강의실 세팅 완성 모습)"><label class="btn jcfile">📷 사진 올리기<input type="file" name="file" accept="image/*" multiple hidden></label></form>
    <div id="jcPhotos" class="jcphotos"></div></section>`;
  const now = today();
  return top + tabs + `<section class="jcpanel"><h3>조교 대타 명단 <span class="mut">순서: 매니저에게 보고 → 대타 명단 작성 → 단톡에서 대타 부탁 → 대타 가능한 사람 이름 넣기</span></h3>
    <form class="jcform jcsubf" data-f="sub"><select name="out"></select><select name="lang">${opts(LANGS)}</select>
      <span class="mut">시작일</span><input type="date" name="start" value="${now}"><span class="mut">종료일</span><input type="date" name="end" value="${now}">
      <select name="slot">${opts(SLOTS)}</select><select name="in"></select><button class="btn">추가</button></form>
    <div id="jcSubs" class="jclist"></div></section>
  <section class="jcpanel jcreads"><h3>📖 리딩 확인 <span class="mut" id="jcReadDay"></span></h3>
    <p class="mut jcrdhint">누가 리딩에 들어갔는지 시간대마다 적고, <b>들어감</b> → <b>확인</b> 두 번 체크해요 · 밤 12시가 지나면 새로 비워져요 (지난 기록은 남아요)</p>
    <datalist id="jcNameDl"></datalist>
    <div class="jcrgrid">${(READ_SLOTS[JC.page] ?? []).map((sl) => `<div class="jcrs" data-slot="${sl}"><h4>${slotLabel(sl)} <small class="mut"></small></h4>
      <form class="jcform jcrdf" data-f="read" data-slot="${sl}"><input name="name" list="jcNameDl" maxlength="20" placeholder="이름" autocomplete="off"><select name="level" aria-label="레벨"><option value="">레벨</option>${opts(LEVELS)}</select><button class="btn">추가</button></form>
      <div class="jcrlist" data-slot="${sl}"></div></div>`).join("")}</div></section>
  <section class="jcpanel"><h3>메모장</h3><div class="jcmemo">
    <div><h4>매니저 → 조교님 <span class="mut">(체크박스 = 조교 이행 확인)</span></h4>
      <form class="jcform" data-f="memo" data-kind="manager"><select name="who" class="jcwho" aria-label="보내는 사람"></select><textarea name="body" maxlength="600" placeholder="조교님께 전달할 내용을 적어주세요"></textarea><button class="btn">추가</button></form>
      <div id="jcMemoM" class="jclist jcscroll"></div></div>
    <div><h4>조교님 → 매니저</h4>
      <form class="jcform" data-f="memo" data-kind="ta"><select name="who" class="jcwho" aria-label="보내는 사람"></select><textarea name="body" maxlength="600" placeholder="매니저님께 전달할 내용을 적어주세요"></textarea><button class="btn">추가</button></form>
      <div id="jcMemoT" class="jclist jcscroll"></div></div></div></section>
  <section class="jcpanel"><details id="jcNamesBox"><summary>조교 이름 관리 <span class="mut">(여기서 바꾸면 모든 탭 드롭다운에 바로 반영돼요)</span></summary>
    <div id="jcNames" class="jcnames"></div>
    <form class="jcform" data-f="name"><input name="name" maxlength="20" placeholder="조교 이름 입력"><button class="btn">이름 추가</button></form></details></section>
  <section class="jcpanel"><div class="jcgbar"><h3>체크리스트</h3><button type="button" class="btn ghost" data-act="today">오늘로 이동</button></div>
    <form class="jcform" data-f="task"><input name="body" maxlength="120" placeholder="할일 추가 (■ 로 시작하면 구간 제목 줄)"><select name="sec" class="jcsecsel" aria-label="넣을 칸" hidden></select><button class="btn">추가</button></form>
    ${jo() ? "" : `<div class="jcsecq"><button type="button" class="btn ghost" data-act="mksec" title="맨 위에 두 칸 제목 줄을 만들어요. 지금 할일은 ⏰ 칸 아래에 들어가고, 중요한 건 ⇅ 눌러서 🔥 칸으로 옮겨요">＋ 칸 나누기 (🔥 우선순위 · ⏰ 오늘 하루 끝낼 일)</button><form class="jcform jcsecadd" data-f="sec"><input name="body" maxlength="40" placeholder="새 칸 이름 (예: 📞 연락할 일)"><button class="btn ghost">＋ 칸 추가</button></form><span class="mut">할일 줄의 ⇅ 로 칸을 옮겨요</span></div>`}
    <div id="jcGrid"></div></section>`;
}

// 📖 리딩 확인: 시간대 칸마다 이름·레벨 + 1차 들어감 · 2차 확인 (jc_reads, 날짜별 — 오늘 것만 읽음)
const whoNow = () => { if (!jo()) return myName ?? "매니저"; try { return localStorage.getItem(whoKey()) || "조교"; } catch { return "조교"; } };
const ckBtn = (r, n, label) => { const who = r[`chk${n}`], at = r[`chk${n}_at`];
  return `<button type="button" class="jcck ${who ? "on" : ""}" data-act="rdck" data-n="${n}" title="${who ? `${esc(who)} · ${at ? ts(at) : ""} 체크 — 누르면 취소` : `${label} 했으면 누르기`}">${who ? "☑" : "☐"} ${label}${who ? ` <small>${esc(who)}</small>` : ""}</button>`; };
const rdRow = (r) => `<div class="jcrd ${r.chk1 && r.chk2 ? "done" : ""}" data-id="${r.id}"><span class="jcrdn"><b>${esc(r.name)}</b>${r.level ? `<span class="jclv">${esc(r.level)}</span>` : ""}</span>${ckBtn(r, 1, "들어감")}${ckBtn(r, 2, "확인")}<button type="button" class="jcicon" data-del="read" title="지우기">✕</button></div>`;
function renderReads() {
  const day = V().querySelector("#jcReadDay"); if (!day) return;
  const d = W.parse(JC.readsDay || today());
  day.textContent = `오늘 ${d.getMonth() + 1}/${d.getDate()}(${KD[d.getDay()]})`;
  V().querySelector("#jcNameDl").innerHTML = JC.names.map((n) => `<option value="${esc(n.name)}">`).join("");
  for (const list of V().querySelectorAll(".jcrlist")) {
    const rows = JC.reads.filter((r) => r.page === JC.page && r.slot === list.dataset.slot), ok = rows.filter((r) => r.chk1 && r.chk2).length;
    list.closest(".jcrs").querySelector("h4 small").textContent = rows.length ? `${rows.length}명 · 확인 끝 ${ok}/${rows.length}` : "";
    list.innerHTML = rows.length ? rows.map(rdRow).join("") : `<div class="mut jcempty">아직 적은 사람이 없어요</div>`;
  }
}
// 🔥/⏰ 칸: 할일 추가칸의 '넣을 칸' 고르기 + 칸 나누기 버튼 (둘 다 있으면 버튼 숨김)
function renderSecOpts() {
  const sel = V().querySelector("select[name=sec]"); if (!sel) return;
  const secs = JC.tasks.filter((t) => t.page === JC.page && t.body.startsWith("■")), cur = sel.value;
  sel.hidden = !secs.length;
  sel.innerHTML = `<option value="">칸: 맨 아래</option>` + secs.map((t) => `<option value="${t.id}" ${String(t.id) === cur ? "selected" : ""}>${esc(t.body.slice(1).trim())}</option>`).join("");
  const mk = V().querySelector("[data-act=mksec]"); if (mk) mk.hidden = SECS.every(([t]) => secs.some((x) => x.body === `■ ${t}`)); // 기본 두 칸이 있으면 그 버튼만 숨김 — ＋ 칸 추가는 계속 (신고 은서 #77)
}
const bySort = (a, b) => a.sort - b.sort || a.id - b.id;
async function saveOrder(list) { // 이 페이지 할일 새 순서 → 바뀐 줄만 저장
  const ch = []; list.forEach((x, i) => { if (x.sort !== i + 1) { x.sort = i + 1; ch.push(x); } });
  JC.tasks.sort(bySort); renderGrid();
  const rs = await Promise.all(ch.map((x) => sb.from("jc_tasks").update({ sort: x.sort }).eq("id", x.id))); rs.some((r) => fail(r.error));
  JC.load();
}
async function moveTask(id, secId) { // 그 칸(구간 제목 줄 ~ 다음 구간 제목 줄 앞) 맨 끝으로 · secId 0 = 칸 밖 맨 위
  const list = JC.tasks.filter((t) => t.page === JC.page).sort(bySort), t = list.find((x) => x.id === id); if (!t) return;
  const rest = list.filter((x) => x.id !== id); let at = 0;
  if (secId) { const i = rest.findIndex((x) => x.id === secId); if (i < 0) return; at = i + 1; while (at < rest.length && !rest[at].body.startsWith("■")) at++; }
  rest.splice(at, 0, t); return saveOrder(rest);
}
async function makeSections() { // 맨 위에 🔥·⏰ 제목 줄 (이미 있는 건 건너뜀). 지금 할일은 그 아래 = ⏰ 칸
  const mine = JC.tasks.filter((x) => x.page === JC.page).sort(bySort), add = SECS.filter(([t]) => !mine.some((x) => x.body === `■ ${t}`)); if (!add.length) return;
  const { data, error } = await sb.from("jc_tasks").insert(add.map(([t, mark]) => ({ team_id: JC.team, page: JC.page, body: `■ ${t}`, mark, sort: nextSort(mine) }))).select(); if (fail(error)) return;
  JC.tasks.push(...data); await saveOrder([...add.map(([t]) => data.find((x) => x.body === `■ ${t}`)), ...mine]);
}

function renderSubOpts() {
  const list = ["미정", ...JC.names.map((n) => n.name)];
  V().querySelectorAll(".jcsubf select[name=out], .jcsubf select[name=in]").forEach((s) => { const cur = s.value; s.innerHTML = opts(list, list.includes(cur) ? cur : "미정"); });
}
function renderSubs() {
  if (JC.editSub && JC.subs.some((s) => s.id === JC.editSub) && V().querySelector(".jcsub.editing")) return; // 고치는 중이면 그대로
  const names = ["미정", ...JC.names.map((n) => n.name)];
  V().querySelector("#jcSubs").innerHTML = JC.subs.length ? JC.subs.map((s) => s.id === JC.editSub
    ? `<div class="jcsub editing" data-id="${s.id}"><span><b>${esc(s.out_name)}</b> <span class="mut">(이름은 수정 후 고정)</span></span>
        <span class="jcrow"><select name="lang">${opts(LANGS, s.lang)}</select><span class="mut">시작일</span><input type="date" name="start" value="${s.start_day}"><span class="mut">종료일</span><input type="date" name="end" value="${s.end_day}">
        <select name="slot">${opts(SLOTS.includes(s.slot) ? SLOTS : [s.slot, ...SLOTS], s.slot)}</select><select name="in">${opts(names.includes(s.in_name) ? names : [s.in_name, ...names], s.in_name)}</select>
        <button class="btn" data-act="subsave">저장</button><button class="btn ghost" data-act="subcancel">취소</button></span></div>`
    : `<div class="jcsub" data-id="${s.id}"><span class="jcgrow"><b>${esc(s.out_name)}</b> → <b>${esc(s.in_name)}</b> · ${esc(s.start_day === s.end_day ? dLabel(s.start_day) : `${dLabel(s.start_day)} ~ ${dLabel(s.end_day)}`)} · ${esc(s.slot)} · ${esc(s.lang)}</span>
        <button class="jcicon" data-act="subedit" title="수정">✏️</button>${jo() ? "" : `<button class="jcicon" data-del="sub" title="삭제 (매니저만)">✕</button>`}</div>`).join("")
    : `<div class="mut jcempty">등록된 대타가 없어요.</div>`;
}
// ✍️ 보낸 사람: 매니저는 계정 이름 자동, 조교 링크(지점 공용 계정)는 조교 이름 목록에서 골라야 함 — 기기에 기억(jc-who)
const whoKey = () => `jc-who-${JC.team}`;
function renderWho() {
  let last = ""; try { last = localStorage.getItem(whoKey()) || ""; } catch {}
  V().querySelectorAll(".jcwho").forEach((sel) => {
    sel.classList.toggle("hidden", !jo());
    if (!jo() || sel === document.activeElement) return;
    const cur = sel.value || last;
    sel.innerHTML = `<option value="">✍️ 보내는 사람</option>` + JC.names.map((n) => `<option ${n.name === cur ? "selected" : ""}>${esc(n.name)}</option>`).join("");
  });
}
function renderMemos() {
  renderWho();
  const pg = JC.memos.filter((m) => m.page === JC.page);
  for (const [id, kind] of [["#jcMemoM", "manager"], ["#jcMemoT", "ta"]]) {
    const list = pinFirst(pg.filter((m) => m.kind === kind).slice(0, 150));
    V().querySelector(id).innerHTML = list.length ? list.map((m) => `<div class="jcmi ${m.done ? "done" : ""} ${m.pinned ? "pinned" : ""}" data-id="${m.id}">
        ${kind === "manager" ? `<input type="checkbox" data-act="memodone" ${m.done ? "checked" : ""}>` : ""}
        <div class="jcgrow"><div class="jcmt">${esc(m.body)}</div><div class="jcts">${m.by_name ? `<b class="jcby">✍️ ${esc(m.by_name)}</b> · ` : ""}${ts(m.created_at)}</div></div>
        <button class="jcicon jcpin ${m.pinned ? "on" : ""}" data-act="memopin" title="${m.pinned ? "고정 해제" : "고정"}">📌</button><button class="jcicon" data-del="memo" title="삭제">✕</button></div>`).join("")
      : `<div class="mut jcempty">아직 작성된 메모가 없어요.</div>`;
  }
}
function renderNames() {
  const box = V().querySelector("#jcNames");
  if (box.querySelector(".jcname-in")) return; // 이름 고치는 중
  box.innerHTML = JC.names.length ? JC.names.map((n) => `<span class="jcname" data-id="${n.id}"><button class="jcchip" data-act="rename" style="background:${esc(n.color)}" title="눌러서 이름 고치기">${esc(n.name)}</button>
      <button class="jcmv" data-act="mvl" title="앞으로">‹</button><button class="jcmv" data-act="mvr" title="뒤로">›</button><button class="jcdot" data-act="color" style="background:${esc(n.color)}" title="색상 변경"></button><button class="jcicon" data-del="name" title="삭제">✕</button></span>`).join("")
    : `<div class="mut jcempty">등록된 조교 이름이 없어요. 아래에서 추가해주세요.</div>`;
}
function renderGrid(toToday) {
  renderSecOpts();
  const box = V().querySelector("#jcGrid"), tasks = JC.tasks.filter((t) => t.page === JC.page), hasSec = tasks.some((t) => t.body.startsWith("■")), mvBtn = hasSec ? `<button type="button" class="jcicon jcmvt" data-act="tomove" title="다른 칸으로 옮기기">⇅</button>` : "";
  if (!tasks.length) { box.innerHTML = `<div class="mut jcempty jccenter">아직 등록된 할일이 없어요. 위 입력창에서 추가해보세요.</div>`; return; }
  const days = week(), tk = today(), keep = box.querySelector(".jcscrollx")?.scrollLeft ?? null;
  const cell = (t, d) => {
    const ids = JC.cells.get(`${t.id}|${d.k}`) ?? [], ns = ids.map((id) => JC.names.find((n) => n.id === id)).filter(Boolean);
    return `<td class="jccell ${d.tag?.cls ?? ""} ${d.k === tk ? "today" : ""}"><button class="jccb" data-act="cell" data-task="${t.id}" data-day="${d.k}">${ns.slice(0, 2).map(chip).join("")}${ns.length > 2 ? `<span class="jcmore">+${ns.length - 2}</span>` : ""}${ns.length ? "" : `<span class="jcplus">+</span>`}</button></td>`;
  };
  box.innerHTML = `<div class="jcscrollx"><table class="jcgrid"><thead><tr><th class="jctask">할일</th>${days.map((d) => `<th class="jcday ${d.tag?.cls ?? ""} ${d.k === tk ? "today" : ""}">${d.label}${d.tag ? `<em class="jctag">${d.tag.tag}</em>${d.tag.name ? `<small>${esc(d.tag.name)}</small>` : ""}` : ""}</th>`).join("")}</tr></thead>
    <tbody>${tasks.map((t) => t.body.startsWith("■") ? `<tr data-task="${t.id}" class="jcsec ${mk(t)}"><td colspan="8"><div class="jcrow"><span class="jcdrag" draggable="true" title="드래그해서 순서 바꾸기 (PC)">⠿</span><button type="button" class="jctasktxt" data-act="taskedit" title="눌러서 내용 고치기"><b>${esc(t.body.slice(1).trim())}</b></button>${markBtn(t)}<button class="jcicon" data-del="task" title="삭제">✕</button></div></td></tr>` // ■ 로 시작 = 구간 제목 줄 (칸 없음)
      : `<tr data-task="${t.id}" class="${mk(t)}"><td class="jctask"><div class="jcrow"><span class="jcdrag" draggable="true" title="드래그해서 순서 바꾸기 (PC)">⠿</span><button type="button" class="jcgrow jctasktxt" data-act="taskedit" title="눌러서 내용 고치기">${esc(t.body)}</button>${mvBtn}${markBtn(t)}<button class="jcicon" data-del="task" title="삭제">✕</button></div></td>${days.map((d) => cell(t, d)).join("")}</tr>`).join("")}</tbody></table></div>`;
  const sc = box.querySelector(".jcscrollx");
  if (toToday || keep === null) setTimeout(() => scrollToday(V().querySelector(".jcscrollx"), false)); else sc.scrollLeft = keep; // 그 사이 다시 그렸으면 새 표 기준
}
function scrollToday(sc, smooth) {
  const el = sc?.querySelector("th.today"); if (!el) return;
  const fix = sc.querySelector("th.jctask").offsetWidth, left = Math.max(0, el.offsetLeft - fix - (sc.clientWidth - fix - el.clientWidth) / 2); // 왼쪽 고정 칸에 안 가리게
  smooth ? sc.scrollTo({ left, behavior: "smooth" }) : (sc.scrollLeft = left);
}
function renderLinks() {
  const box = V().querySelector("#jcLinks");
  box.innerHTML = JC.links.length ? pinFirst(JC.links).map((l) => `<div class="jclink ${l.pinned ? "pinned" : ""}" data-link="${l.id}"><span class="jcdrag" draggable="true" title="드래그해서 순서 바꾸기 (PC)">⠿</span>
      <a class="jcgrow" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>
      <button class="jcicon jcpin ${l.pinned ? "on" : ""}" data-act="linkpin" title="${l.pinned ? "고정 해제" : "고정"}">📌</button><button class="jcicon" data-del="link" title="삭제">✕</button></div>`).join("")
    : `<div class="mut jcempty">저장된 링크가 없어요. 위에서 추가해주세요.</div>`;
}

// 📷 사진: 비공개 버킷이라 서명 주소(1시간)로 봄. 다시 읽을 때마다 새로 받으면 사진이 깜빡여서 50분 동안 재사용
const signed = new Map();
async function signPhotos(list) {
  const need = list.map((p) => p.path).filter((k) => !(signed.get(k)?.at > Date.now() - 50 * 60e3));
  if (!need.length) return;
  const { data, error } = await sb.storage.from("jc-photos").createSignedUrls(need, 3600);
  if (error) return console.warn("사진 주소", error);
  for (const d of data) if (d.signedUrl) signed.set(d.path, { url: d.signedUrl, at: Date.now() });
}
function renderPhotos() {
  const box = V().querySelector("#jcPhotos");
  box.innerHTML = JC.photos.length ? pinFirst(JC.photos).map((p) => { const u = signed.get(p.path)?.url ?? "";
    return `<figure class="jcph ${p.pinned ? "pinned" : ""}" data-id="${p.id}"><a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="${esc(p.label)}" loading="lazy"></a>
      <figcaption><span class="jcgrow">${p.label ? `<span class="jcmt">${esc(p.label)}</span>` : ""}<span class="jcts">${ts(p.created_at)}${p.by_name ? ` · ${esc(p.by_name)}` : ""}</span></span>
      <button class="jcicon jcpin ${p.pinned ? "on" : ""}" data-act="photopin" title="${p.pinned ? "고정 해제" : "고정"}">📌</button>${jo() ? "" : `<button class="jcicon" data-del="photo" title="삭제 (매니저만)">✕</button>`}</figcaption></figure>`; }).join("")
    : `<div class="mut jcempty">아직 사진이 없어요. 위에서 올려주세요.</div>`;
}
// 올리기 전에 긴 변 1600px JPG 로 줄임 (아이폰 HEIC 도 PHOTO 가 읽어 줌)
async function shrink(img) {
  const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.85));
}
async function uploadPhotos(f) {
  const files = [...f.file.files], label = f.label.value.trim(), t = JC.team; f.file.value = ""; if (!files.length) return;
  toast(`사진 ${files.length}장 올리는 중…`);
  let ok = 0;
  for (const p of await PHOTO.fromFiles(files)) {
    const path = `${t}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;
    const up = await sb.storage.from("jc-photos").upload(path, await shrink(p.img), { contentType: "image/jpeg" });
    if (fail(up.error)) break;
    const r = await sb.from("jc_photos").insert({ team_id: t, path, label, by_name: myName ?? "" });
    if (fail(r.error)) { await sb.storage.from("jc-photos").remove([path]); break; }
    ok++;
  }
  if (ok) { f.label.value = ""; toast(`사진 ${ok}장 올렸어요`); JC.load(); }
}

// ── 담당자 고르기·색 고르기 작은 창 (body 에 하나씩, 다시 그려도 안 닫힘) ──
const pop = (id) => document.getElementById(id) ?? document.body.appendChild(Object.assign(document.createElement("div"), { id, className: "jcpop", hidden: true }));
const place = (el, btn, w, h) => { const r = btn.getBoundingClientRect(); el.style.left = Math.max(16, Math.min(r.left, innerWidth - w - 16)) + "px"; el.style.top = (r.bottom + 6 + h > innerHeight ? Math.max(16, r.top - h - 6) : r.bottom + 6) + "px"; };
let cellCtx = null, colorId = null, markId = null, moveId = null;
function openCell(btn) {
  cellCtx = { task: +btn.dataset.task, day: btn.dataset.day };
  const sel = JC.cells.get(`${cellCtx.task}|${cellCtx.day}`) ?? [], el = pop("jcCellPop");
  el.innerHTML = `<div class="jcpt">담당자 선택</div><div class="jcplist">${JC.names.length ? JC.names.map((n) => `<label><input type="checkbox" value="${n.id}" ${sel.includes(n.id) ? "checked" : ""}>${chip(n)}</label>`).join("")
    : `<div class="mut">등록된 조교가 없어요. "조교 이름 관리"에서 먼저 추가해주세요.</div>`}</div><button class="btn ghost jcclose">닫기</button>`;
  el.hidden = false; el.style.width = "220px"; place(el, btn, 220, 260);
}
function openColor(btn, id) {
  colorId = id; const cur = JC.names.find((n) => n.id === id)?.color, el = pop("jcColorPop");
  el.innerHTML = `<div class="jcsw">${COLORS.map((c) => `<button data-color="${c}" class="${c === cur ? "on" : ""}" style="background:${c}"></button>`).join("")}</div>`;
  el.hidden = false; el.style.width = ""; place(el, btn, 142, 150);
}
function openMark(btn, id) {
  markId = id; const cur = JC.tasks.find((t) => t.id === id)?.mark ?? "", el = pop("jcColorPop");
  el.innerHTML = `<div class="jcpt">강조 색</div><div class="jcmks">${MARKS.map(([v, l]) => `<button type="button" data-mark="${v}" class="mk-${v || "none"} ${v === cur ? "on" : ""}">${l}</button>`).join("")}</div>`;
  el.hidden = false; el.style.width = ""; place(el, btn, 150, 60);
}
function openMove(btn, id) { // ⇅ 다른 칸(구간 제목 줄 아래)으로 옮기기
  moveId = id; const secs = JC.tasks.filter((t) => t.page === JC.page && t.body.startsWith("■")).sort(bySort), el = pop("jcMovePop");
  el.innerHTML = `<div class="jcpt">어느 칸으로 옮길까요?</div><div class="jcmvl">${secs.map((t) => `<button type="button" data-sec="${t.id}">${esc(t.body.slice(1).trim())}</button>`).join("")}<button type="button" data-sec="0" class="jcmvtop">⬆ 칸 밖 맨 위로</button></div>`;
  el.hidden = false; el.style.width = "230px"; place(el, btn, 230, 60 + secs.length * 40);
}
const closePops = () => { for (const id of ["jcCellPop", "jcColorPop", "jcMovePop"]) { const el = document.getElementById(id); if (el) el.hidden = true; } cellCtx = colorId = markId = moveId = null; };
document.addEventListener("change", async (e) => {
  if (!e.target.closest("#jcCellPop") || !cellCtx) return;
  const { task, day } = cellCtx, ids = [...document.querySelectorAll("#jcCellPop input:checked")].map((c) => +c.value);
  JC.cells.set(`${task}|${day}`, ids); renderGrid();
  fail((await sb.from("jc_cells").upsert({ task_id: task, day, names: ids })).error);
});
document.addEventListener("click", async (e) => {
  if (e.target.closest(".jcclose")) return closePops();
  const mkb = e.target.closest("#jcColorPop [data-mark]");
  if (mkb) { const id = markId; closePops(); if (id) { const t = JC.tasks.find((x) => x.id === id); t.mark = mkb.dataset.mark; renderGrid(); fail((await sb.from("jc_tasks").update({ mark: t.mark }).eq("id", id)).error); } return; }
  const mvb = e.target.closest("#jcMovePop [data-sec]");
  if (mvb) { const id = moveId; closePops(); if (id) moveTask(id, +mvb.dataset.sec); return; }
  const sw = e.target.closest("#jcColorPop [data-color]");
  if (sw) { const id = colorId; closePops(); if (id) { JC.names.find((n) => n.id === id).color = sw.dataset.color; render(); fail((await sb.from("jc_names").update({ color: sw.dataset.color }).eq("id", id)).error); } return; }
  if (!e.target.closest(".jcpop") && !e.target.closest("[data-act=cell]") && !e.target.closest("[data-act=color]") && !e.target.closest("[data-act=mark]") && !e.target.closest("[data-act=tomove]")) closePops();
});

// ── 지우기: 한 번 누르면 '확인?' 3초, 한 번 더 = 지움 ──
const armed = {};
const DEL = { task: "jc_tasks", name: "jc_names", memo: "jc_memos", link: "jc_links", sub: "jc_subs", photo: "jc_photos", read: "jc_reads" };
async function del(btn) {
  const row = btn.closest("[data-id],[data-task],[data-link]"), kind = btn.dataset.del, id = +(row.dataset.id ?? row.dataset.task ?? row.dataset.link), k = kind + id;
  if (!armed[k]) { const t = btn.textContent; btn.textContent = "확인?"; btn.classList.add("arm"); armed[k] = setTimeout(() => { delete armed[k]; btn.textContent = t; btn.classList.remove("arm"); }, 3000); return; }
  clearTimeout(armed[k]); delete armed[k];
  if (fail((await sb.from(DEL[kind]).delete().eq("id", id)).error)) return;
  if (kind === "photo") { const p = JC.photos.find((x) => x.id === id); if (p) fail((await sb.storage.from("jc-photos").remove([p.path])).error); }
  JC.load();
}
const nextSort = (list) => list.reduce((m, x) => Math.max(m, x.sort ?? 0), 0) + 1;
async function reorder(table, list, from, to) {
  const ids = list.map((x) => x.id), a = ids.indexOf(from), b = ids.indexOf(to); if (a < 0 || b < 0 || a === b) return;
  const next = list.slice(); next.splice(b, 0, ...next.splice(a, 1));
  next.forEach((x, i) => (x.sort = i + 1)); for (const a of [JC.tasks, JC.links, JC.names]) a.sort((x, y) => x.sort - y.sort); render();
  const errs = await Promise.all(next.map((x, i) => sb.from(table).update({ sort: i + 1 }).eq("id", x.id)));
  errs.some((r) => fail(r.error)); JC.load();
}

function bind() {
  const v = V(); if (v.dataset.bound) return; v.dataset.bound = 1;
  v.addEventListener("change", (e) => {
    if (e.target.id === "jcTeam") { JC.team = +e.target.value; try { localStorage.setItem("jc-team", JC.team); } catch {} closePops(); JC.load(); }
    if (e.target.name === "file" && e.target.form?.dataset.f === "photo") return uploadPhotos(e.target.form);
    const f = e.target.closest(".jcsubf"); if (f && e.target.name === "start" && (!f.end.value || f.end.value < f.start.value)) f.end.value = f.start.value;
  });
  v.addEventListener("submit", async (e) => {
    e.preventDefault(); const f = e.target, t = JC.team; let r;
    if (f.dataset.f === "task") { const body = f.body.value.trim(); if (!body) return; f.body.value = ""; const sec = +f.sec?.value || 0; r = await sb.from("jc_tasks").insert({ team_id: t, page: JC.page, body, sort: nextSort(JC.tasks.filter((x) => x.page === JC.page)) }).select().single(); if (!r.error && sec) { JC.tasks.push(r.data); return moveTask(r.data.id, sec); } }
    if (f.dataset.f === "sec") { const name = f.body.value.trim().replace(/^■\s*/, ""); if (!name) return toast("칸 이름을 적어 주세요"); f.body.value = ""; const mine = JC.tasks.filter((x) => x.page === JC.page), used = mine.filter((x) => x.body.startsWith("■")).map((x) => x.mark); // 새 칸 = 맨 아래 ■ 제목 줄, 아직 안 쓴 색
      r = await sb.from("jc_tasks").insert({ team_id: t, page: JC.page, body: `■ ${name}`, mark: ["blue", "green", "red", "yellow"].find((c) => !used.includes(c)) ?? "", sort: nextSort(mine) }); }
    if (f.dataset.f === "read") { const name = f.name.value.trim(); if (!name) return toast("이름을 적어 주세요"); const level = f.level.value; f.name.value = ""; f.level.value = ""; r = await sb.from("jc_reads").insert({ team_id: t, page: JC.page, day: today(), slot: f.dataset.slot, name, level, by_name: whoNow() }); }
    if (f.dataset.f === "name") { const name = f.name.value.trim(); if (!name) return; f.name.value = ""; r = await sb.from("jc_names").insert({ team_id: t, name, color: COLORS[JC.names.length % COLORS.length], sort: JC.names.length }); }
    if (f.dataset.f === "memo") { const body = f.body.value.trim(); if (!body) return; const who = jo() ? f.who.value : myName ?? ""; if (jo() && !who) return toast("✍️ 보내는 사람(내 이름)을 골라 주세요"); if (jo()) try { localStorage.setItem(whoKey(), who); } catch {} f.body.value = ""; r = await sb.from("jc_memos").insert({ team_id: t, page: JC.page, kind: f.dataset.kind, body, by_name: who }); }
    if (f.dataset.f === "link") {
      const label = f.label.value.trim(); let url = f.url.value.trim(); if (!label || !url) return toast("제목과 주소를 넣어 주세요");
      if (!/^https?:\/\//i.test(url)) url = "https://" + url; f.label.value = f.url.value = "";
      r = await sb.from("jc_links").insert({ team_id: t, label, url, sort: nextSort(JC.links) });
    }
    if (f.dataset.f === "sub") {
      r = await sb.from("jc_subs").insert({ team_id: t, out_name: f.out.value, lang: f.lang.value, start_day: f.start.value, end_day: f.end.value < f.start.value ? f.start.value : f.end.value, slot: f.slot.value, in_name: f.in.value });
      if (!r.error) f.start.value = f.end.value = today();
    }
    if (r && !fail(r.error)) JC.load();
  });
  v.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.target.matches(".jcform textarea")) { e.preventDefault(); e.target.form.requestSubmit(); } }); // 메모: Enter = 추가, Shift+Enter = 줄바꿈
  v.addEventListener("click", async (e) => {
    const pg = e.target.closest("[data-pg]");
    if (pg) { JC.page = pg.dataset.pg; try { localStorage.setItem("jc-page", JC.page); } catch {} closePops(); render(); if (!["links", "photos"].includes(JC.page)) renderGrid(true); return; }
    const d = e.target.closest("[data-del]"); if (d) return del(d);
    const b = e.target.closest("[data-act]"); if (!b) return;
    const act = b.dataset.act, id = +b.closest("[data-id]")?.dataset.id;
    if (act === "today") return scrollToday(v.querySelector(".jcscrollx"), true);
    if (act === "pm2") return splitPm();
    if (act === "cell") return openCell(b);
    if (act === "tomove") return openMove(b, +b.closest("tr[data-task]").dataset.task);
    if (act === "mksec") return makeSections();
    if (act === "rdck") { const r = JC.reads.find((x) => x.id === id), k = `chk${b.dataset.n}`; if (!r) return; // 📖 1차 들어감 · 2차 확인 — 다시 누르면 취소
      const patch = r[k] ? { [k]: "", [`${k}_at`]: null } : { [k]: whoNow(), [`${k}_at`]: new Date().toISOString() };
      Object.assign(r, patch); renderReads(); return fail((await sb.from("jc_reads").update(patch).eq("id", id)).error); }
    if (act === "color") return openColor(b, id);
    if (act === "mvl" || act === "mvr") { const i = JC.names.findIndex((x) => x.id === id), j = i + (act === "mvl" ? -1 : 1); if (j < 0 || j >= JC.names.length) return; return reorder("jc_names", JC.names, id, JC.names[j].id); }
    if (act === "mark") return openMark(b, +b.closest("tr[data-task]").dataset.task);
    if (act === "memodone") { const m = JC.memos.find((x) => x.id === id); m.done = b.checked; renderMemos(); return fail((await sb.from("jc_memos").update({ done: b.checked }).eq("id", id)).error); }
    if (act === "memopin" || act === "linkpin" || act === "photopin") {
      const lid = act === "linkpin" ? +b.closest("[data-link]").dataset.link : id, table = { linkpin: "jc_links", memopin: "jc_memos", photopin: "jc_photos" }[act], x = { linkpin: JC.links, memopin: JC.memos, photopin: JC.photos }[act].find((y) => y.id === lid);
      x.pinned = !x.pinned; render(); return fail((await sb.from(table).update({ pinned: x.pinned }).eq("id", lid)).error);
    }
    if (act === "subedit") { JC.editSub = id; v.querySelector(".jcsub.editing")?.classList.remove("editing"); renderSubs(); return; }
    if (act === "subcancel") { JC.editSub = null; v.querySelector(".jcsub.editing")?.classList.remove("editing"); return renderSubs(); }
    if (act === "subsave") {
      const row = b.closest(".jcsub"), q = (n) => row.querySelector(`[name=${n}]`).value, start = q("start"), end = q("end");
      JC.editSub = null; row.classList.remove("editing");
      if (!fail((await sb.from("jc_subs").update({ lang: q("lang"), start_day: start, end_day: end < start ? start : end, slot: q("slot"), in_name: q("in") }).eq("id", id)).error)) JC.load();
      return;
    }
    if (act === "taskedit") { // ✏️ 할일 바로 고치기 (신고 원빈): 칸 담당 기록을 그대로 두려고 지우고 새로 만들지 않음. Enter·밖 누르기 = 저장, Esc = 취소
      const t = JC.tasks.find((x) => x.id === +b.closest("tr[data-task]").dataset.task), sec = t.body.startsWith("■"), old = sec ? t.body.slice(1).trim() : t.body;
      const inp = Object.assign(document.createElement("textarea"), { className: "jctask-in", value: old, maxLength: sec ? 118 : 120, rows: 3 }); // ■ + 띄어쓰기 2자, DB 는 120자까지
      b.replaceWith(inp); inp.focus(); inp.select(); JC.editTask = true; let done = false;
      const end = async (save) => { if (done) return; done = true; JC.editTask = false;
        const body = inp.value.trim().replace(/\s*\n\s*/g, " ");
        if (save && body && body !== old) { t.body = sec ? `■ ${body}` : body; renderGrid(); fail((await sb.from("jc_tasks").update({ body: t.body }).eq("id", t.id)).error); } else renderGrid();
        JC.load(); };
      inp.onblur = () => end(true);
      inp.onkeydown = (ev) => { if (ev.key === "Enter" && !ev.isComposing) { ev.preventDefault(); inp.blur(); } else if (ev.key === "Escape") end(false); };
      return;
    }
    if (act === "rename") {
      const n = JC.names.find((x) => x.id === id), inp = Object.assign(document.createElement("input"), { className: "jcname-in", value: n.name, maxLength: 20 });
      b.replaceWith(inp); inp.focus(); inp.select(); let done = false;
      const commit = async () => { if (done) return; done = true; const name = inp.value.trim() || n.name; inp.remove(); n.name = name; renderNames(); renderSubOpts(); renderGrid();
        if (!fail((await sb.from("jc_names").update({ name }).eq("id", id)).error)) JC.load(); };
      inp.onblur = commit; inp.onkeydown = (ev) => { if (ev.key === "Enter" && !ev.isComposing) inp.blur(); };
    }
  });
  // ⠿ 끌어서 순서 바꾸기 (PC): 할일 줄 · 링크 줄
  let drag = null;
  const target = (el) => drag && el.closest(drag.sel);
  v.addEventListener("dragstart", (e) => {
    const h = e.target.closest?.(".jcdrag"); if (!h) return;
    const row = h.closest("[data-task],[data-link]"), task = row.dataset.task;
    drag = task ? { sel: "tr[data-task]", attr: "task", id: +task } : { sel: "[data-link]", attr: "link", id: +row.dataset.link };
    e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(drag.id)); row.classList.add("jcdragging");
  });
  v.addEventListener("dragover", (e) => { const row = target(e.target); if (!row) return; e.preventDefault(); v.querySelectorAll(".jcover").forEach((x) => x.classList.remove("jcover")); if (+row.dataset[drag.attr] !== drag.id) row.classList.add("jcover"); });
  v.addEventListener("drop", (e) => {
    const row = target(e.target); if (!row) return; e.preventDefault();
    const to = +row.dataset[drag.attr], { attr, id } = drag; drag = null;
    if (attr === "task") reorder("jc_tasks", JC.tasks.filter((t) => t.page === JC.page), id, to); else reorder("jc_links", pinFirst(JC.links), id, to);
  });
  v.addEventListener("dragend", () => { drag = null; v.querySelectorAll(".jcdragging,.jcover").forEach((x) => x.classList.remove("jcdragging", "jcover")); });
}
const load0 = JC.load;
JC.load = async () => { bind(); return load0(); };
})();

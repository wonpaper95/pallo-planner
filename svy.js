// 📝 멤버 설문 탭: 멤버가 survey.html?b=<지점> 에서 낸 답을 응답(사람별)·통계(문항별)로 보고, 대표는 문항을 고침 — 0111_survey.sql
// 매니저는 자기 지점(RLS), 대표는 지점 고르기 + 전체. index.html 의 sb·isBoss·previewTeam·previewUser·teams·esc·toast·fail 을 씀 → window.SVY
(() => {
const SVY = (window.SVY = { team: undefined, sub: "list", month: "", q: "", open: null, rows: [], form: null });
const V = () => document.getElementById("svyView");
const ID = "first_day";
const admin = () => isBoss && !previewTeam && !previewUser;
const TYPES = { short: "단답", long: "장문", one: "하나 고르기", many: "여러 개 고르기", scale: "점수 (1~5·1~10)" };
const top = (q) => (q.max === 10 ? 10 : 5); // 점수 문항 최고점
const kst = (t) => new Date(new Date(t).getTime() + 9 * 3600e3).toISOString(); // 화면은 한국 시간
const dayOf = (t) => { const s = kst(t); return `${+s.slice(5, 7)}/${+s.slice(8, 10)}`; };
const isNew = (t) => Date.now() - new Date(t) < 3 * 86400e3;
const ansText = (a) => Array.isArray(a) ? a.join(", ") : String(a ?? "");
const get = (r, id) => r.answers.find((x) => x.id === id)?.a;
const teamName = (id) => teams.find((t) => t.id === id)?.name ?? "";
const link = () => new URL(`survey.html?b=${SVY.team}`, location.href).href;

SVY.load = async function () {
  if (admin() && !teams.length) teams = (await sb.from("teams").select("*").order("sort")).data ?? [];
  if (!admin()) SVY.team = previewTeam ?? (await sb.rpc("my_team")).data ?? null;
  else if (SVY.team === undefined) { try { SVY.team = +localStorage.getItem("svy-team") || null; } catch { SVY.team = null; } } // null = 전 지점
  if (admin()) window.linkTeam?.("svy", SVY.team);
  let q = sb.from("survey_responses").select("*").eq("survey_id", ID).order("created_at", { ascending: false }).range(0, 4999); // ponytail: 5천 건 넘으면 달별로 나눠 읽기
  if (SVY.team) q = q.eq("team_id", SVY.team);
  const [r, f] = await Promise.all([q, sb.from("surveys").select("*").eq("id", ID).maybeSingle()]);
  if (fail(r.error) || fail(f.error)) return;
  SVY.rows = r.data ?? []; SVY.form = f.data;
  if (!SVY.form) { V().innerHTML = `<div class="card mut">설문이 아직 없어요.</div>`; return; }
  draw();
};

function draw() {
  const months = [...new Set(SVY.rows.map((r) => kst(r.created_at).slice(0, 7)))];
  if (SVY.month && !months.includes(SVY.month)) SVY.month = "";
  const rows = shown(), teamSel = admin() ? `<select id="svyTeam"><option value="">전 지점</option>${teams.map((t) => `<option value="${t.id}" ${t.id === SVY.team ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select>` : "";
  const linkBox = SVY.team ? `<div class="svylink"><span>📎 멤버에게 보낼 링크</span><input readonly value="${esc(link())}" id="svyUrl"><button class="btn" id="svyCopy">복사</button><a class="btn ghost" href="${esc(link())}" target="_blank" rel="noopener">열어 보기</a></div>`
    : `<div class="svylink mut">📎 지점을 고르면 그 지점 멤버에게 보낼 링크가 나와요.</div>`;
  V().innerHTML = `<div class="svybar"><div><h2>📝 멤버 설문 <span class="mut">· ${esc(SVY.form.title)}</span></h2><p class="mut">멤버가 첫 날 스터디 뒤 폰으로 답해요. ${admin() ? "대표님은 전 지점을 봐요." : "우리 지점 응답만 보여요."}</p></div>${teamSel}</div>
    ${linkBox}
    <div class="svytabs" role="tablist">${[["list", `응답 ${rows.length}`], ["stats", "통계"], ...(admin() ? [["edit", "문항 고치기"]] : [])].map(([k, l]) => `<button role="tab" data-sub="${k}" class="${SVY.sub === k ? "on" : ""}" aria-selected="${SVY.sub === k}">${l}</button>`).join("")}
      ${SVY.sub !== "edit" ? `<select id="svyMonth" aria-label="기간"><option value="">전체 기간</option>${months.map((m) => `<option value="${m}" ${m === SVY.month ? "selected" : ""}>${+m.slice(0, 4)}년 ${+m.slice(5)}월</option>`).join("")}</select>` : ""}</div>
    <div id="svyBody"></div>`;
  V().querySelector("#svyTeam")?.addEventListener("change", (e) => { SVY.team = +e.target.value || null; try { localStorage.setItem("svy-team", SVY.team ?? ""); } catch {} SVY.open = null; SVY.load(); });
  V().querySelector("#svyCopy")?.addEventListener("click", async () => { try { await navigator.clipboard.writeText(link()); toast("링크를 복사했어요 — 카톡으로 멤버에게 보내 주세요"); } catch { V().querySelector("#svyUrl").select(); } });
  V().querySelectorAll("[data-sub]").forEach((b) => (b.onclick = () => { SVY.sub = b.dataset.sub; draw(); }));
  V().querySelector("#svyMonth")?.addEventListener("change", (e) => { SVY.month = e.target.value; draw(); });
  ({ list: drawList, stats: drawStats, edit: drawEdit })[SVY.sub]();
}
const shown = () => SVY.rows.filter((r) => !SVY.month || kst(r.created_at).startsWith(SVY.month));

// ── 응답: 사람별 한 줄, 누르면 전체 답
function drawList() {
  const B = V().querySelector("#svyBody"), q = SVY.q.trim(), rows = shown().filter((r) => !q || r.name.includes(q));
  const qs = SVY.form.questions, nps = qs.find((x) => x.type === "scale"), lvl = qs.find((x) => x.id === "level");
  B.innerHTML = `<input type="search" id="svyQ" class="svysearch" placeholder="이름으로 찾기" value="${esc(SVY.q)}">
    ${rows.length ? `<div class="card svylist">${rows.map((r) => {
      const on = SVY.open === r.id, n = nps && get(r, nps.id), lv = lvl && ansText(get(r, lvl.id)).match(/^\d/)?.[0];
      return `<div class="svyrow${on ? " on" : ""}" data-id="${r.id}"><button class="svyhead" aria-expanded="${on}"><span class="svyday">${dayOf(r.created_at)}</span><b>${esc(r.name)}</b>${isNew(r.created_at) ? `<span class="svynew">새 응답</span>` : ""}${!SVY.team ? `<span class="mut">${esc(teamName(r.team_id))}</span>` : ""}<span class="svyspace"></span>${n ? `<span class="svychip" title="추천 점수">추천 ${n}/${top(nps)}</span>` : ""}${lv ? `<span class="svychip" title="난이도 답">난이도 ${lv}번</span>` : ""}</button>
        ${on ? `<div class="svydetail">${r.answers.map((x) => `<div class="svyqa"><div class="mut">${esc(x.q)}</div><div>${esc(ansText(x.a)) || '<span class="mut">(답 없음)</span>'}</div></div>`).join("")}
          <p class="mut svymeta">${esc(kst(r.created_at).slice(0, 16).replace("T", " "))} 제출${r.src === "google" ? " · 구글 폼에서 옮겨 옴" : ""}</p>${admin() ? `<button class="btn ghost svydel">🗑 이 응답 지우기</button>` : ""}</div>` : ""}</div>`;
    }).join("")}</div>` : `<div class="card mut">${q ? "찾는 이름이 없어요." : "아직 응답이 없어요. 위 링크를 멤버에게 보내 보세요."}</div>`}`;
  const s = B.querySelector("#svyQ"); s.oninput = (e) => { SVY.q = e.target.value; drawList(); const n = V().querySelector("#svyQ"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
  B.querySelectorAll(".svyhead").forEach((b) => (b.onclick = () => { const id = +b.closest(".svyrow").dataset.id; SVY.open = SVY.open === id ? null : id; drawList(); }));
  B.querySelector(".svydel")?.addEventListener("click", async (e) => {
    const r = SVY.rows.find((x) => x.id === +e.target.closest(".svyrow").dataset.id);
    if (!confirm(`${r.name}님의 응답을 지울까요? 되돌릴 수 없어요.`)) return;
    const { error } = await sb.from("survey_responses").delete().eq("id", r.id); if (fail(error)) return;
    SVY.rows = SVY.rows.filter((x) => x.id !== r.id); toast("지웠어요"); draw();
  });
}

// ── 통계: 고르는 문항은 막대, 점수는 평균, 글은 모아 보기
function drawStats() {
  const rows = shown(), B = V().querySelector("#svyBody");
  if (!rows.length) { B.innerHTML = `<div class="card mut">이 기간에 응답이 없어요.</div>`; return; }
  B.innerHTML = `<p class="mut">응답 ${rows.length}명 기준 · 여러 개 고르는 문항은 합이 100%를 넘어요</p>` + SVY.form.questions.map((q) => {
    const got = rows.map((r) => ({ r, a: get(r, q.id) })).filter((x) => x.a !== undefined && x.a !== "" && !(Array.isArray(x.a) && !x.a.length));
    let body;
    if (q.type === "one" || q.type === "many") {
      const cnt = new Map((q.options ?? []).map((o) => [o, 0])), others = [];
      for (const { r, a } of got) for (const v of [].concat(a)) cnt.has(v) ? cnt.set(v, cnt.get(v) + 1) : others.push({ r, v });
      if (others.length) cnt.set("기타", others.length);
      const max = Math.max(1, ...cnt.values());
      body = [...cnt].map(([o, n]) => `<div class="svybarrow"><span class="svylabel">${esc(o)}</span><span class="svytrack"><i style="width:${(n / max) * 100}%"></i></span><span class="svynum">${n}명 · ${Math.round((n / got.length) * 100) || 0}%</span></div>`).join("")
        + (others.length ? `<details class="svytexts"><summary>기타 답 ${others.length}개 보기</summary>${others.map(({ r, v }) => `<p><b>${esc(r.name)}</b> ${esc(v)}</p>`).join("")}</details>` : "");
    } else if (q.type === "scale") {
      const mx = top(q), vals = Array.from({ length: mx }, (_, i) => mx - i), nums = got.map((x) => +x.a).filter((n) => n >= 1 && n <= mx), avg = nums.reduce((s, n) => s + n, 0) / (nums.length || 1), max = Math.max(1, ...vals.map((v) => nums.filter((n) => n === v).length));
      body = `<p class="svyavg">평균 <b>${avg.toFixed(1)}</b> / ${mx} <span class="mut">(${nums.length}명)</span></p>` + vals.map((v) => { const n = nums.filter((x) => x === v).length; return `<div class="svybarrow"><span class="svylabel">${v}점</span><span class="svytrack"><i style="width:${(n / max) * 100}%"></i></span><span class="svynum">${n}명</span></div>`; }).join("");
    } else {
      body = got.length ? `<details class="svytexts" ${got.length <= 5 ? "open" : ""}><summary>답 ${got.length}개 보기</summary>${got.map(({ r, a }) => `<p><b>${esc(r.name)}</b> <span class="mut">${dayOf(r.created_at)}</span><br>${esc(ansText(a))}</p>`).join("")}</details>` : "";
    }
    return `<section class="card svystat"><h3>${esc(q.title)} <span class="mut">${got.length}명 답</span></h3>${body || '<p class="mut">답이 없어요</p>'}</section>`;
  }).join("");
}

// ── 문항 고치기 (대표만, 서버도 막음). 지운 문항의 옛 답은 응답에 그대로 남음
function drawEdit() {
  const B = V().querySelector("#svyBody"), f = SVY.draft ??= JSON.parse(JSON.stringify({ title: SVY.form.title, intro: SVY.form.intro, questions: SVY.form.questions }));
  B.innerHTML = `<div class="card svyedmeta"><label>설문 제목 <span class="mut">(앞에 '팔로 ○○점'이 자동으로 붙어요)</span><input id="svyT" maxlength="120" value="${esc(f.title)}"></label>
      <label>첫 안내문<textarea id="svyI" rows="8" maxlength="3000">${esc(f.intro)}</textarea></label>
      <p class="mut">맨 위 '0. 성함'은 항상 들어가요. 문항을 지워도 이미 받은 답은 응답에 그대로 남아요.${SVY.form.updated_name ? ` · 마지막 수정 ${esc(SVY.form.updated_name)} ${esc(kst(SVY.form.updated_at).slice(0, 16).replace("T", " "))}` : ""}</p></div>
    ${f.questions.map((q, i) => `<section class="card svyedq" data-i="${i}">
      <div class="svyedtop"><b>${i + 1}</b><textarea class="svyqt" maxlength="200" rows="2" placeholder="질문">${esc(q.title)}</textarea><select class="svyty">${Object.entries(TYPES).map(([k, l]) => `<option value="${k}" ${q.type === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      ${q.type === "one" || q.type === "many" ? `<label>선택지 <span class="mut">한 줄에 하나</span><textarea class="svyop" rows="${Math.max(3, (q.options ?? []).length + 1)}">${esc((q.options ?? []).join("\n"))}</textarea></label><label class="svychk"><input type="checkbox" class="svyot" ${q.other ? "checked" : ""}> '기타: 직접 적기' 넣기</label>` : ""}
      ${q.type === "scale" ? `<div class="svyends"><label>점수 범위<select class="svymx"><option value="5" ${top(q) === 5 ? "selected" : ""}>1~5</option><option value="10" ${top(q) === 10 ? "selected" : ""}>1~10</option></select></label><label>1점 쪽 글<input class="svylo" maxlength="30" value="${esc(q.low ?? "")}"></label><label>${top(q)}점 쪽 글<input class="svyhi" maxlength="30" value="${esc(q.high ?? "")}"></label></div>` : ""}
      <div class="svytools"><label class="svychk"><input type="checkbox" class="svyrq" ${q.required ? "checked" : ""}> 필수</label><span class="svyspace"></span>
        <button class="btn ghost svyup" ${i === 0 ? "disabled" : ""}>↑</button><button class="btn ghost svydn" ${i === f.questions.length - 1 ? "disabled" : ""}>↓</button><button class="btn ghost svyrm">🗑 문항 빼기</button></div></section>`).join("")}
    <div class="svyedfoot"><button class="btn ghost" id="svyAdd">+ 문항 추가</button><span class="svyspace"></span><button class="btn ghost" id="svyUndo">고친 것 취소</button><button class="btn" id="svySave">저장 (멤버 화면에 바로 반영)</button></div>`;
  B.querySelector("#svyT").oninput = (e) => (f.title = e.target.value);
  B.querySelector("#svyI").oninput = (e) => (f.intro = e.target.value);
  B.querySelectorAll(".svyedq").forEach((sec) => {
    const q = f.questions[+sec.dataset.i], on = (sel, ev, fn) => sec.querySelector(sel)?.addEventListener(ev, fn);
    on(".svyqt", "input", (e) => (q.title = e.target.value));
    on(".svyty", "change", (e) => { q.type = e.target.value; if ((q.type === "one" || q.type === "many") && !q.options?.length) q.options = ["선택지 1"]; drawEdit(); });
    on(".svyop", "input", (e) => (q.options = e.target.value.split("\n").map((s) => s.trim()).filter(Boolean)));
    on(".svyot", "change", (e) => (q.other = e.target.checked));
    on(".svyrq", "change", (e) => (q.required = e.target.checked));
    on(".svylo", "input", (e) => (q.low = e.target.value));
    on(".svyhi", "input", (e) => (q.high = e.target.value));
    on(".svymx", "change", (e) => { q.max = +e.target.value; drawEdit(); });
    const move = (d) => { const i = +sec.dataset.i; f.questions.splice(i + d, 0, f.questions.splice(i, 1)[0]); drawEdit(); };
    on(".svyup", "click", () => move(-1)); on(".svydn", "click", () => move(1));
    on(".svyrm", "click", () => { if (confirm(`'${q.title || "이 문항"}'을 뺄까요? 이미 받은 답은 남아요.`)) { f.questions.splice(+sec.dataset.i, 1); drawEdit(); } });
  });
  B.querySelector("#svyAdd").onclick = () => { f.questions.push({ id: "q" + Date.now().toString(36), type: "one", title: "", required: true, options: ["선택지 1"] }); drawEdit(); B.querySelector(".svyedq:last-of-type .svyqt").focus(); };
  B.querySelector("#svyUndo").onclick = () => { SVY.draft = null; drawEdit(); };
  B.querySelector("#svySave").onclick = async () => {
    if (!f.title.trim()) return toast("설문 제목을 적어 주세요");
    const bad = f.questions.findIndex((q) => !q.title.trim() || ((q.type === "one" || q.type === "many") && !q.options?.length));
    if (bad >= 0) return toast(`${bad + 1}번 문항: 질문${f.questions[bad].title.trim() ? "의 선택지" : ""}를 적어 주세요`);
    const questions = f.questions.map(({ id, type, title, required, options, other, low, high, max }) => ({ id, type, title: title.trim(), required: !!required,
      ...(type === "one" || type === "many" ? { options, other: !!other } : {}), ...(type === "scale" ? { low: low ?? "", high: high ?? "", ...(max === 10 ? { max } : {}) } : {}) }));
    const { data, error } = await sb.from("surveys").update({ title: f.title.trim(), intro: f.intro, questions }).eq("id", ID).select().maybeSingle();
    if (fail(error)) return;
    if (!data) return toast("저장하지 못했어요 — 대표님 계정에서만 고칠 수 있어요");
    SVY.form = data; SVY.draft = null; toast("저장했어요 · 멤버 설문 화면에 바로 반영돼요"); draw();
  };
}
})();

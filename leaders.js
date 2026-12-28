// 🧑‍🏫 리더 현황 보드 탭: 지점별 리더 명단 · 라포 ⭐ · 수업마다 출석(O/X 클릭) · 🚨 재관리(한 달 3번↑ 결석) · 🏆 개근 혜택
// 주간 / 월간 / 3달 보기. 계산은 leaders-core.js(LDC), index.html 의 sb·isBoss·previewTeam·previewUser·teams·myName·esc·toast·fail 을 씀 → window.LD
(() => {
const LD = (window.LD = { team: null, mode: "month", filter: "all", anchor: null, rows: [], att: new Map(), subs: new Map(), cover: new Map(), awards: new Map(), mon: new Map() }); // mon: `${id}:${달}` → 그달 라포·리더나잇
const V = () => document.getElementById("ldView");
const DOW = "일월화수목금토", md = (d) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`, dw = (d) => DOW[W.parse(d).getDay()];
const today = () => W.ymd(new Date());
const tmr = () => { let d = W.add(today(), 1); while (!grpOn(d)) d = W.add(d, 1); return d; }; // 내일 = 다음 수업 날 (금요일 휴무면 토요일)
const admin = () => isBoss && !previewTeam && !previewUser;
const ym = (m) => `${+m.slice(5, 7)}월`;
try { LD.mode = localStorage.getItem("ld-mode") === "q3" ? "q3" : "month"; LD.filter = localStorage.getItem("ld-filter") || "all"; LD.page = localStorage.getItem("ld-page") || "board"; LD.view = localStorage.getItem("ld-view") || "slot"; LD.mixOpen = localStorage.getItem("ld-mix") === "1"; } catch {} // 주간 보기는 없앰(10-26) — 월간 · 3달
// 📌 보드(기본, 조교도) / 📋 리더 리스트(라포·교육·자격증·시작일·출석 — 켜고 끔, 기기마다 기억 · 조교는 라포만 빼고 봄)
const listOn = () => LD.page === "list";
const rapOn = () => myRole !== "assistant";
const shOn = () => LD.page === "sheet" && rapOn(); // 📒 명단표 — 조교는 없음
const rapTh = () => rapOn() ? `<th>라포 <small class="agh">내 별점 · 밑에 매니저별</small></th>` : "";
const rapTd = (r, m) => rapOn() ? `<td>${stars(r, m)}</td>` : "";

// 보는 기간: 월간 = 그달, 3달 = 기준 달 포함 지난 3달
const range = () => LD.mode === "month" ? [LDC.monthStart(LD.anchor), LDC.monthEnd(LD.anchor)] : [LDC.addMonths(LD.anchor, -2), LDC.monthEnd(LD.anchor)];
const statMonth = () => LDC.monthStart(LD.anchor);

// PostgREST 는 한 번에 1000줄까지만 줌 → 3달치 출석(큰 지점 1000줄↑)이 잘려 몇몇 리더 출석이 안 보이고 눌러도 안 바뀌던 문제 (신고 채림·대구영어 #79). 정렬해서 쪽마다 받은 만큼 넘김
async function allRows(mk) { const out = [];
  for (;;) { const { data, error } = await mk().range(out.length, out.length + 999); if (error) return { error }; out.push(...data); if (!data.length) return { data: out }; } } // 서버가 1000보다 적게 줘도 안 빠지게 빈 쪽까지
LD.load = async function () {
  LD.anchor ??= today();
  if (admin() && !teams.length) teams = (await sb.from("teams").select("*").order("sort")).data ?? []; // 앱 켜자마자 이 탭이면 지점 목록이 아직 없을 수 있음
  if (admin() && !LD.team) { // 대표: 마지막에 본 지점, 처음이면 리더가 있는 첫 지점
    let saved = null; try { saved = +localStorage.getItem("ld-team") || null; } catch {}
    const has = new Set(((await sb.from("leaders").select("team_id").limit(2000)).data ?? []).map((x) => x.team_id));
    LD.team = teams.find((t) => t.id === saved)?.id ?? teams.find((t) => has.has(t.id))?.id ?? teams[0]?.id ?? null;
  }
  if (!admin()) LD.team = previewTeam ?? (await sb.rpc("my_team")).data ?? (await sb.rpc("assistant_team")).data ?? null; // 매니저·미리보기: 우리 지점 · 조교: 링크 지점
  window.linkTeam?.("ld", LD.team); // 🔗 주소에 지점 (#ld/ulsan, 대표만)
  if (!LD.team) { V().innerHTML = `<div class="ldbar"><h2>🧑‍🏫 리더 현황 보드</h2></div><div class="card mut">지점이 정해져야 볼 수 있어요 — 대표님께 말씀해 주세요</div>`; return; }
  const [from, to] = range(), aFrom = [from, LDC.addMonths(statMonth(), -2), today()].sort()[0], aTo = [to, LDC.monthEnd(statMonth()), tmr()].sort().at(-1); // 보드의 오늘·내일 대타도
  const { data: rows, error } = await sb.from("leaders").select("*").eq("team_id", LD.team).order("sort").order("id");
  if (fail(error)) return;
  const ids = rows.map((r) => r.id);
  const [a, w, mo, ce, rp, cf, ac, br, ms] = ids.length ? await Promise.all([allRows(() => sb.from("leader_att").select("leader_id, day, state, sub").in("leader_id", ids).gte("day", aFrom).lte("day", aTo).order("day").order("leader_id")),
    sb.from("leader_awards").select("*").in("leader_id", ids),
    sb.from("leader_months").select("*").in("leader_id", ids).gte("month", LDC.addMonths(aFrom, -1)).lte("month", aTo),
    sb.from("leader_certs").select("*").in("leader_id", ids),
    allRows(() => sb.from("leader_rapports").select("*").in("leader_id", ids).gte("month", LDC.addMonths(aFrom, -1)).lte("month", aTo).order("name").order("leader_id").order("month").order("user_id")),
    sb.from("leader_confirm").select("*").in("leader_id", ids).in("day", [today(), tmr()]),
    sb.from("leader_att_counts").select("*").in("leader_id", ids),
    rapOn() ? sb.from("leader_birth").select("*").in("leader_id", ids) : { data: [] },
    sb.from("leader_msg").select("*").in("leader_id", ids).in("day", [today(), tmr()])]) : Array.from({ length: 9 }, () => ({ data: [] })); // 지난달 라포도 (흐리게 보여 주려고)
  if (fail(a.error || w.error || mo.error || ce.error || rp.error || cf.error || ac.error || br.error || ms.error)) return;
  LD.cnt = LDC.counts(rows, ac.data); LD.birth = new Map(br.data.map((x) => [x.leader_id, x.birth]));
  LD.cfm = new Map(cf.data.map((x) => [`${x.leader_id}:${x.day}`, x])); // 오늘·내일 온다 확인
  LD.msg = new Map(ms.data.map((x) => [`${x.leader_id}:${x.day}:${x.kind}`, x])); // ✉️ 단체문자 보냈는지
  LD.raps = new Map(); rp.data.forEach((x) => { const k = `${x.leader_id}:${x.month}`; LD.raps.set(k, [...(LD.raps.get(k) ?? []), x]); });
  LD.certs = new Map(ce.data.map((x) => [`${x.leader_id}:${x.grade}`, x]));
  LD.mon = new Map(mo.data.map((x) => [`${x.leader_id}:${x.month}`, x]));
  LD.rows = rows; LD.att = new Map(rows.map((r) => [r.id, new Map()]));
  LD.subs = new Map(rows.map((r) => [r.id, new Map()])); LD.cover = new Map();
  const byId = new Map(rows.map((r) => [r.id, r])), credit = (id, day) => { const m = LDC.monthStart(day), c = LD.cover.get(id) ?? new Map(); c.set(m, (c.get(m) ?? 0) + 1); LD.cover.set(id, c); };
  a.data.forEach((x) => { LD.att.get(x.leader_id)?.set(x.day, x.state);
    const me_ = byId.get(x.leader_id); // 자기 반 요일이 아닌 날 나옴(전산 출석) = 다른 시간대 대타 → 인정
    if (x.state === "O" && me_?.grp && !LDC.DAYS[me_.grp].includes(W.parse(x.day).getDay())) credit(x.leader_id, x.day);
    if (!x.sub) return;
    LD.subs.get(x.leader_id)?.set(x.day, x.sub);
    const who = LDC.matchSub(x.sub, rows); if (who) credit(who.id, x.day); }); // 🔁 대타 해준 사람 → 그달 출석 인정 +1
  LD.awards = new Map(w.data.map((x) => [`${x.leader_id}:${x.month}`, x]));
  await mixLoad();
  LD.render();
};

// ⭐ 라포는 달마다 새로 매김 (그달 기록). 아직이면 지난달 별점을 흐리게 보여 줌
const mon = (r, m) => LD.mon.get(`${r.id}:${m}`);
// 매니저마다 따로 매김(leader_rapports): 별 = 내 별점 (조교에겐 라포 칸 자체가 없음) · 밑에 '채림 ★4 · 해민 ★3' · 예전 한 개짜리(시트)는 그 이름으로
const raps = (r, m) => LD.raps?.get(`${r.id}:${m}`) ?? [];
const myRap = (r, m) => raps(r, m).find((x) => x.user_id === me?.id)?.rapport ?? null;
const stars = (r, m) => { const c = mon(r, m), all = raps(r, m), pm = LDC.addMonths(m, -1);
  const v = myRap(r, m), g = v ? null : myRap(r, pm);
  const who = all.length ? all.map((x) => `<span class="${x.user_id === me?.id ? "me" : ""}">${esc(x.name || "?")} ★${x.rapport}</span>`).join(" · ") : c?.rapport ? `${esc(c.rapport_by || "예전")} ★${c.rapport}` : "";
  return `<span class="ldstars r${v ? (v <= 2 ? "low" : v === 3 ? "mid" : "high") : "none"} ${g ? "ghost" : ""}" title="${ym(m)} 내 라포 ${v ?? "아직"}/5${g ? ` · 지난달 ★${g} — 이번 달도 매겨 주세요` : ""}">`
  + [1, 2, 3, 4, 5].map((i) => `<button data-star="${i}">${i <= (v ?? g ?? 0) ? "★" : "☆"}</button>`).join("") + `</span>${who ? `<small class="rpwho">${who}</small>` : ""}`; };
// 👋 그만둠 버튼 (줄마다 보임) → 날짜·이유 창. 그만둔 줄은 ↩️ 취소 · 빈자리 줄은 없음
const endBtn = (r) => `<td class="endc"><button class="endb" data-ldedit title="✏️ 요일·시간대·레벨 등 고치기 (제안 은서 #48)">✏️</button>${r.end_day ? `<button class="endb back" data-endback title="${md(r.end_day)} 그만둠 취소 — 다시 활동">↩️</button>` : r.name === VACANT ? "" : `<button class="endb" data-end title="👋 그만둠 — 그만둔 날·이유 기록 (지우지 않고 남겨요)">👋</button>${isHold(r) || r.status === "구해야 함" ? "" : `<button class="endb" data-hold title="🧊 홀딩 — 장기로 쉬는 중. 표에서 빠지고 홀딩 칸에 남아요 (돌아오면 ↩️)">🧊</button>`}`}<button class="endb del" data-del title="줄 지우기 — 잘못 넣은 줄만">🗑</button></td>`;
const goneTag = (r) => r.end_day ? `<span class="gonetag" title="그만둠${r.end_reason ? ` · ${esc(r.end_reason)}` : ""}${r.end_note ? ` — ${esc(r.end_note)}` : ""}">👋 ${md(r.end_day)} 그만둠${r.end_reason ? ` · ${esc(r.end_reason)}` : ""}</span>` : "";
// 첫 시작일 강조: 3일 전부터 노랑, 첫날은 빨간 테두리 — 새 리더 첫 수업 챙기기
const sdCls = (r) => { const s = LDC.parseDay(r.start_day); if (!s) return ""; const n = Math.round((W.parse(s) - W.parse(today())) / 864e5); return n === 0 ? " sd-day" : n > 0 && n <= 3 ? " sd-soon" : ""; };
const noteTd = (r) => `<td class="nt ed1" data-f="note" title="누르면 특이사항 적기">${r.note ? `<span class="ntx">${esc(r.note)}</span>` : `<span class="addh">+ 적기</span>`}</td>`;
const eduBox = (r) => `<button class="edu ${r.edu_done ? "on" : ""}" data-edu title="리더교육 ${r.edu_done ? "했음" : "아직"}${r.edu ? ` · ${esc(r.edu)}` : ""} — 누르면 바뀜">${r.edu_done ? "✓" : ""}</button>`;
// 🔴 구해야 함 + 며칠째 (구해야 함이 된 날부터, 그날 = 1일째) · 줄 색: 🚨 재관리 주황, 구해야 함 분홍
const needDays = (r) => r.need_since ? Math.round((W.parse(today()) - W.parse(r.need_since)) / 864e5) + 1 : null;
const stBox = (r) => r.status !== "구해야 함" ? `<button class="st ok" data-st title="누르면 바뀜">🟢 확정</button>`
  : `<button class="st need" data-st title="누르면 바뀜">🔴 구해야 함</button>${needDays(r) ? `<b class="nd" title="${md(r.need_since)}부터">${needDays(r)}일째</b>` : ""}`;
const rowCls = (r, m) => `${r.status === "구해야 함" ? "need" : ""} ${stat(r, m).recheck ? "rerow" : ""} ${r.end_day ? "gone" : ""}`;
// 이름 칸: 이름 · 전화(더블클릭으로 고침, 📞 은 전화 걸기)
const nameCell = (r) => `<td class="nm"><b data-f="name">${esc(r.name)}</b>${goneTag(r)}${r.phone ? `<span class="ph"><span data-f="phone">${esc(r.phone)}</span><a href="tel:${r.phone.replace(/[^\d]/g, "").slice(0, 11)}" title="전화 걸기">📞</a></span>` : `<span class="ph ed1 addh" data-f="phone" title="누르면 전화번호 적기">+ 전화</span>`}</td>`;
const cov = (r, m) => LD.cover.get(r.id)?.get(m) ?? 0;
const stat = (r, m) => LDC.monthStat(r.grp, m, LD.att.get(r.id), today(), cov(r, m));
// ↩ 출석 되돌리기: 칸을 누른 뒤 8초 동안 아래에 [되돌리기] — 누르기 전 상태(비움·O·X·대타)로
const setAtt = (id, d, st, sub) => st ? sb.from("leader_att").upsert({ leader_id: id, day: d, state: st, sub: sub ?? "", by_name: myName ?? "", at: new Date().toISOString() })
  : sb.from("leader_att").delete().eq("leader_id", id).eq("day", d);
const attLabel = (st, sub) => !st ? "비움" : st === "X" && sub ? `대타(${sub})` : st;
function undoBar(msg, undo) {
  let el = document.getElementById("ldUndo");
  if (!el) { el = document.body.appendChild(Object.assign(document.createElement("div"), { id: "ldUndo" })); el.className = "hidden"; }
  el.innerHTML = `<span>${esc(msg)}</span><button type="button">↩ 되돌리기</button>`;
  el.classList.remove("hidden"); clearTimeout(undoBar.t); undoBar.t = setTimeout(() => el.classList.add("hidden"), 8000);
  el.querySelector("button").onclick = async () => { el.classList.add("hidden"); const { error } = await undo(); if (!fail(error)) { toast("↩ 되돌렸어요"); LD.load(); } };
}
// 출석 버튼: 누르면 O → X → X+대타(이름) → 비움
const attBtn = (r, d, label = "") => { const s = LD.att.get(r.id)?.get(d) ?? "", sb_ = LD.subs.get(r.id)?.get(d) ?? "", fut = d > today();
  return `<button class="att ${s === "O" ? "o" : s === "X" ? "x" : ""} ${sb_ ? "sub" : ""} ${fut ? "fut" : ""} ${d === today() ? "tdy" : ""}" data-att="${d}" title="${md(d)}(${dw(d)})${sb_ ? ` 대타 ${esc(sb_)}` : ""} · 누르면 O → X → 대타 → 비움">${label ? `<small>${label}</small>` : ""}${s || "·"}${sb_ ? `<i>${esc(sb_)}</i>` : ""}</button>`; };
// 월간 출석 칸: 두 줄 — 열 = 주, 윗줄 = 그 반 첫째 요일(월·화·토), 아랫줄 = 둘째 요일(수·목·일). 한눈에 보이게 폭 절반
function attGrid(r, ses, g) {
  const wks = [...new Set(ses.map((d) => W.monday(d)))], days = LDC.DAYS[g] ?? [];
  const at = (wk, row) => ses.find((d) => W.monday(d) === wk && days.indexOf(W.parse(d).getDay()) === row);
  return `<div class="ag" style="grid-template-columns:repeat(${wks.length},auto)">${[0, 1].map((row) => wks.map((wk) => { const d = at(wk, row); return d ? attBtn(r, d, md(d)) : `<span></span>`; }).join("")).join("")}</div>`;
}
function flags(r, m) {
  const st = stat(r, m), aw = LD.awards.get(`${r.id}:${m}`);
  return `<span class="ldfl">${st.recheck ? `<b class="re" title="${ym(m)} 결석 ${st.x} − 대타 ${st.cover}">🚨 재관리</b>` : st.x ? `<span class="mut">결석 ${st.x}</span>` : ""}`
    + `${st.cover ? `<span class="cv" title="${ym(m)} 다른 리더 대신 와준 횟수 — 출석으로 인정">🔁 대타 ${st.cover}</span>` : ""}`
    + `${st.award ? (aw ? `<button class="aw done" data-aw="${m}" title="${esc(aw.by_name)} · ${esc(aw.note)}">🎁 혜택 줌</button>` : `<button class="aw" data-aw="${m}">🏆 개근 · 혜택 주기</button>`)
      : st.onTrack ? `<span class="on" title="${ym(m)} 지금까지 다 나옴">🏆 개근 중</span>` : ""}</span>`;
}
function monthCell(r, m) {
  const st = stat(r, m);
  const c = mon(r, m), extra = rapOn() && c?.rapport ? `<span class="mrp">★${c.rapport}</span>` : ""; // 🌙 리더나잇은 필수 참여가 아니라 체크 안 함 (10-29)
  return `<td class="m">${st.o + st.x + st.cover ? `<span class="ldo">O ${st.o}</span> <span class="ldx">X ${st.x}</span>${st.blank ? ` <span class="mut">미체크 ${st.blank}</span>` : ""}` : `<span class="mut">–</span>`}${extra ? ` ${extra}` : ""}<br>${flags(r, m)}</td>`;
}

// 🔴 맨 위 구해야 함 현황표: 지금 비어 있는 자리 전부 (보기 필터·달과 상관없이) · 시간대별 색으로 묶고 그 안에서 오래 비어 있는 순
// 칸은 눌러서 바로 고침 (구해야 함 시작일·레벨·자리·이름·메모) · 반·시간대는 ✏️ → 고치기 창 · 팀 특이사항은 바로 적음
const ed = (r, f, txt, hint) => `<span class="ed1 nf" data-f="${f}" title="누르면 고치기">${txt || `<span class="addh">+ ${hint}</span>`}</span>`;
function needTable() {
  const td = today(), bi = (r) => LDC.BANDS.findIndex(([k]) => k === LDC.band(r));
  const rs = LD.rows.filter((r) => r.status === "구해야 함" && (!r.end_day || r.end_day >= td))
    .sort((a, b) => bi(a) - bi(b) || LDC.GRPS.indexOf(a.grp) - LDC.GRPS.indexOf(b.grp) || LDC.slotMin(a.slot) - LDC.slotMin(b.slot) || (needDays(b) ?? 0) - (needDays(a) ?? 0));
  if (!rs.length) return `<div class="ldneedtb ok">🎉 지금 리더 빈자리 없어요</div>`;
  const cnt = {}; rs.forEach((r) => { const k = LDC.band(r); cnt[k] = (cnt[k] ?? 0) + 1; });
  const legend = LDC.BANDS.filter(([k]) => cnt[k]).map(([k, l]) => `<span class="bdg b-${k}">${l} ${cnt[k]}</span>`).join("");
  let prev = "";
  const body = rs.map((r) => { const n = needDays(r), k = LDC.band(r), first = k !== prev; prev = k;
    return `${first ? `<tr class="bhead b-${k}"><td colspan="5">${LDC.BANDS.find(([x]) => x === k)[1]} <span>${cnt[k]}자리</span></td></tr>` : ""}`
      + `<tr data-id="${r.id}" class="b-${k}"><td class="ed1 nf" data-f="need_since" title="누르면 구해야 함 시작일 고치기"><b class="nd ${n >= 14 ? "long" : ""}">${n ? `${n}일째` : "–"}</b>${r.need_since ? `<small>${md(r.need_since)}부터</small>` : ""}</td>`
      + `<td><span class="slotchip b-${k}"><button class="goto" data-goto="${r.id}" title="보드에서 이 줄 보기">${esc([r.grp, r.slot].filter(Boolean).join(" ") || "반 없음")}</button><button class="slotedit" data-ldedit title="반·시간대 고치기">✏️</button></span></td>`
      + `<td>${ed(r, "level", esc(r.level), "레벨")} · ${ed(r, "seat", esc(r.seat), "자리")}</td>`
      + `<td>${ed(r, "name", r.name === VACANT ? `<span class="mut">빈자리</span>` : esc(r.name), "이름")}<small>${ed(r, "note", esc(r.note), "메모")}</small></td>`
      + `<td class="nn"><textarea data-nn="${r.id}" rows="1" maxlength="500" placeholder="이 팀 특이사항 — 구하는 이유 · 팀 분위기 · 원하는 리더 · 진행 상황">${esc(r.need_note ?? "")}</textarea></td></tr>`; }).join("");
  // 접었다 폈다 (기본 접힘 · 화면 다시 그려도 그대로) — 접힌 줄에도 자리 수·시간대 배지는 보임
  return `<details class="ldneedtb" ${LD.needOpen ? "open" : ""}><summary class="ldfold"><b>🔴 리더 구해야 함 현황</b> <span class="cnt">${rs.length}자리</span><span class="bdgs">${legend}</span><span class="fold"></span></summary>
    <p class="mut ldnh">시간대별 · 2주 넘으면 빨강 · 칸 누르면 고쳐요</p>
    <div class="ldtw"><table><tr><th>비어 있은 지</th><th>반 · 시간대</th><th>레벨 · 자리</th><th>원래 리더 · 메모</th><th>팀 특이사항</th></tr>${body}</table></div></details>`;
}

// 📜 자격증: 참여 48회 → 2급, 96회 → 1급 (같은 이름 줄은 한 사람). 발급하면 날짜·누가 남김 (누르면 취소) · 아직이면 다음 급까지 남은 횟수
const isSub = (r) => r.kind === "sub" || r.kind === "wait", isHold = (r) => r.kind === "hold", isLeader = (r) => r.kind !== "staff" && !isSub(r) && !isHold(r);
const isPerson = (r) => r.kind !== "staff" && r.status !== "구해야 함" && r.name !== VACANT && !/^구해야/.test(r.name); // 빈자리 줄('구해야됨 (유정)', 조교 이름을 적어 둔 칸)은 리더가 아님
const same = (r) => LD.rows.filter((x) => x.name === r.name);
const people = (rs) => [...new Map([...rs].sort((a, b) => isSub(b) - isSub(a)).map((r) => [r.name, r])).values()]; // 이름당 한 줄 (뒤 값이 이김 → 메인 리더 줄 우선)
const cntOf = (r) => LD.cnt?.get(r.name) ?? { base: r.att_base || 0, o: 0, sub: new Set(), n: r.att_base || 0 };
const certOf = (r, g) => same(r).map((x) => LD.certs?.get(`${x.id}:${g}`)).find(Boolean);
const dpTag = (sd, td = today()) => { const t = LDC.dPlus(sd, td), m = LDC.monthsSince(sd, td); return t ? `<b class="dp">${t}${m > 0 ? ` <small>· ${m}개월</small>` : ""}</b>` : ""; }; // 첫 시작일 D+491 · 16개월 (제안 은서 #81)
const birthOf = (r) => same(r).map((x) => LD.birth?.get(x.id)).find(Boolean);
const certDue = (r) => !isPerson(r) ? [] : LDC.certs(cntOf(r).n).filter((c) => c.ok && !certOf(r, c.grade));
const saveBirth = async (r, val) => { const id = same(r).find((x) => LD.birth?.has(x.id))?.id ?? r.id;
  const { error } = val ? await sb.from("leader_birth").upsert({ leader_id: id, birth: val }) : await sb.from("leader_birth").delete().eq("leader_id", id);
  if (!error) val ? LD.birth.set(id, val) : LD.birth.delete(id); return error; };
const birthLine = (r) => (rapOn() && r.name !== VACANT ? `<span class="ed1 nf bdl" data-f="birth" title="누르면 생년월일 적기 (조교에겐 안 보여요)">${birthOf(r) ? `🎂 ${esc(birthOf(r))}` : `<span class="addh">+ 생년월일</span>`}</span>` : "");
function certCell(r) { // ☑ 2급 ☐ 1급 체크 — 기준 횟수 전이어도 이미 받았으면 바로 체크 (제안 은서 #80)
  if (r.name === VACANT) return `<td></td>`;
  const c = cntOf(r), why = `이전 ${c.base} + 출석 ${c.o} + 대타 ${c.sub.size}`, cs = LDC.certs(c.n);
  const ck = cs.map((x) => { const done = certOf(r, x.grade); // 2급 먼저
    if (done) return `<button class="cert done" data-cert="${x.grade}" title="${x.grade}급 ${md(done.issued_on)} 취득${done.by_name ? ` · ${esc(done.by_name)}` : ""} — 누르면 취소">☑ ${x.grade}급</button>`;
    return `<button class="cert ${x.ok ? "due" : "ck"}" data-cert="${x.grade}" title="${x.ok ? `${x.grade}급 발급 대상 (${x.need}회)` : `${x.need}회부터 ${x.grade}급 — 이미 받았으면 눌러서 체크`}">☐ ${x.grade}급</button>`; }).join("");
  const next = r.end_day ? null : cs.find((x) => !x.ok && !certOf(r, x.grade));
  return `<td class="certc">${rapOn() ? `<button class="cntb" data-cnt title="${why} — 누르면 이전 횟수 넣기">${c.n}회</button>` : `<b class="cntb" title="${why}">${c.n}회</b>`}<span class="ckrow">${ck}</span>${next ? `<span class="cert wait" title="${next.need}회부터 ${next.grade}급">${next.grade}급까지 ${next.left}회</span>` : ""}</td>`;
}
// 🔢 이전 횟수: 플래너 기록(10월~) 전에 참여한 횟수. 같은 이름 줄 전부에 같이 저장
function cntDlg(r) {
  const c = cntOf(r);
  const d = dlg(`<form method="dialog" class="ldform"><h2>🔢 ${esc(r.name)} 참여 횟수</h2>
    <p class="mut" style="margin:0">플래너 기록 전에 참여한 횟수를 넣어 주세요. 지금 출석 ${c.o}회 + 대타 ${c.sub.size}회는 자동으로 더해요.</p>
    <label>이전 횟수<input type="number" name="base" min="0" max="5000" value="${c.base}" required></label>
    <div class="row"><span style="flex:1"></span><button type="button" class="btn ghost" id="ldX">취소</button><button class="btn">저장</button></div></form>`);
  const f = d.querySelector("form"); d.querySelector("#ldX").onclick = () => d.close();
  f.onsubmit = async (e) => { e.preventDefault();
    const { error } = await sb.from("leaders").update({ att_base: +f.base.value }).eq("team_id", r.team_id).eq("name", r.name); if (fail(error)) return;
    d.close(); toast("저장했어요"); LD.load(); };
}
// 📜 맨 위 발급 대상 표 (지금 받을 수 있는데 아직 안 준 리더 · 8회 안에 받을 리더 — 주 2회면 한 달)
function certTable() {
  const live = people(LD.rows.filter((r) => isPerson(r) && !r.end_day));
  const due = live.flatMap((r) => certDue(r).map((c) => ({ r, c })));
  const next = live.flatMap((r) => LDC.certs(cntOf(r).n).filter((c) => !c.ok && c.left <= 8 && !certOf(r, c.grade)).map((c) => ({ r, c })));
  if (!due.length && !next.length) return "";
  const row = ({ r, c }, ok) => `<tr data-id="${r.id}"><td><b>${esc(r.name)}</b>${isSub(r) ? ` <span class="mut">서브</span>` : ""}</td><td>${esc([r.grp, r.slot].filter(Boolean).join(" ") || "–")}</td><td>${cntOf(r).n}회</td>`
    + `<td>${ok ? `<button class="cert due" data-cert="${c.grade}">📜 ${c.grade}급 발급</button>` : `<span class="cert wait">${c.grade}급까지 ${c.left}회</span>`}</td></tr>`;
  // 기본은 접힘 · 눌러서 펼침 (펼친 상태는 화면 다시 그려도 유지, 새로고침하면 다시 접힘)
  return `<details class="ldcerttb" id="ldCert" ${LD.certOpen ? "open" : ""}><summary><h3>📜 자격증 발급 대상 <span class="mut">참여 48회 → 2급 · 96회 → 1급 · 발급 ${due.length}${next.length ? ` · 8회 안 ${next.length}` : ""} · 눌러서 ${LD.certOpen ? "접기" : "펼치기"}</span></h3></summary>
    <div class="ldtw"><table><tr><th>리더</th><th>반 · 시간대</th><th>참여</th><th>자격증</th></tr>${due.map((x) => row(x, true)).join("")}${next.map((x) => row(x, false)).join("")}</table></div></details>`;
}
// 🔁 서브리더 (대기·대타 풀): 반 없이 빈자리·결석을 채움 · 대타는 출석 칸 '대타' 이름으로 자동 집계 · ⭐ 승격 후보 → ✏️ 에서 구분을 리더로
function subTable(sm, gone = false) { // gone: 👋 그만둔 서브·대기만 (접힌 칸용)
  const [from, to] = range(), m3 = [LDC.addMonths(sm, -2), LDC.addMonths(sm, -1), sm];
  const rs = LD.rows.filter((r) => (isSub(r) || (gone && isHold(r))) && LDC.activeIn(r, from, LDC.showTo(to, today())) && LDC.goneBy(r, today(), to) === gone).sort((a, b) => (b.promote - a.promote) || m3.reduce((n, m) => n + cov(b, m) - cov(a, m), 0));
  const body = rs.map((r) => { const c3 = m3.reduce((n, m) => n + cov(r, m), 0);
    return `<tr data-id="${r.id}" class="${r.end_day ? "gone" : ""}">${nameCell(r).replace("</b>", `</b>${r.kind === "wait" ? ` <span class="mut">⏳ 대기</span>` : ""}`)}<td class="nt ed1" data-f="avail" title="누르면 가능 요일·시간 적기">${r.avail ? esc(r.avail) : `<span class="addh">+ 가능 시간</span>`}</td>`
      + `<td class="sd ed1${sdCls(r)}" data-f="start_day" title="누르면 첫 시작일 고치기${sdCls(r) ? " — 첫 수업이 곧이에요, 미리 챙기기" : ""}">${r.start_day ? esc(r.start_day) : `<span class="addh">+ 날짜</span>`}${dpTag(r.start_day)}${birthLine(r)}</td>`
      + `${rapTd(r, sm)}<td class="m"><b>${cov(r, sm)}</b>번 <small class="mut">· 3달 ${c3}</small></td>`
      + `<td><button class="promo ${r.promote ? "on" : ""}" data-promote title="메인 리더 승격 후보 — 누르면 바뀜">${r.promote ? "⭐ 후보" : "☆"}</button> <button class="slotedit" data-ldedit title="메인으로 올리기 = 구분을 리더로, 반·시간대 고르기">⬆️</button></td>`
      + `${certCell(r)}${endBtn(r)}<td class="nt ed1" data-f="note" title="누르면 메모 적기">${r.note ? esc(r.note) : `<span class="addh">+ 적기</span>`}</td></tr>`; }).join("");
  if (gone && !rs.length) return "";
  return `<section class="ldblk ldsubblk"><h3>🔁 서브리더 · ⏳ 대기 리더 ${gone ? "" : `<span class="mut">대기·대타 풀 ${rs.filter((r) => !r.end_day).length}명 · 대타는 출석 칸 '대타'에 이름을 적으면 자동으로 세요</span> <button class="btn ghost small" id="ldAddSub">+ 서브리더 추가</button>`}</h3>
    ${rs.length ? `<div class="ldtw"><table><tr><th>이름</th><th>가능 요일·시간 <small class="agh">✏️ 눌러서 적기</small></th><th>첫 시작일</th>${rapTh()}<th>${ym(sm)} 대타</th><th>승격 후보</th><th>🔢 참여 · 📜 자격증</th><th>그만둠</th><th>메모</th></tr>${body}</table></div>` : `<div class="card mut" style="padding:12px">아직 서브리더가 없어요 — <b>+ 서브리더 추가</b></div>`}</section>`;
}

// 📒 명단표 (제안 은서·대구일중 #72 → #74·#75 칸 나누기): 보드·리스트와 연동 없이 매니저가 직접 적고 지우는 리더 명단 — 엑셀처럼 칸마다 바로 저장 (DB 0108·0110 leader_sheet, 조교 X)
// 은서님이 보낸 시트 그대로: 월수·화목 오전/오후/저녁 + 토일 오전/오후 블록, 블록마다 레벨·이름·연락처·비고, 빈 줄은 9줄까지 채워 보여 줌
// 빈 줄에 적으면 그때 줄이 생기고, 한 줄을 다 지우면 그 줄도 없어짐. Enter·↓ 아래 칸(마지막 줄이면 빈 줄 하나 더) · Shift+Enter·↑ 위 칸 · Tab 옆 칸 · 엑셀에서 복사한 범위 = 그 칸부터 아래로 (모자라면 줄 추가)
const SH = [["level", "레벨", 40], ["name", "이름", 60], ["phone", "연락처", 60], ["note", "비고", 500]];
const SH_DAYS = [["월수", ["오전", "오후", "저녁"]], ["화목", ["오전", "오후", "저녁"]], ["토일", ["오전", "오후"]]], SH_MIN = 9;
const shEmpty = (r) => SH.every(([k]) => !String(r[k] ?? "").trim());
async function renderSheet() {
  const team = LD.team, { data, error } = await sb.from("leader_sheet").select("*").eq("team_id", team).order("sort").order("id");
  if (fail(error) || team !== LD.team || !shOn()) return;
  LD.sheet = data; drawSheet();
}
const shTr = (r) => `<tr data-sid="${r.id ?? ""}">${SH.map(([k, l, n]) => `<td><input data-sk="${k}" value="${esc(r[k] ?? "")}" maxlength="${n}" aria-label="${l}"></td>`).join("")}</tr>`;
function shBlock(slot) { // ponytail: 이 8칸 밖의 줄(예전 빈 줄 slot '')은 안 보임 — 칸 이름 바꾸면 옮기는 SQL 같이
  const rs = LD.sheet.filter((r) => r.slot === slot), n = rs.filter((r) => r.name.trim()).length;
  return `<section class="shblk" data-slot="${slot}"><div class="shtit"><b>${slot}</b>${n ? `<span class="mut">${n}명</span>` : ""}</div>
    <table><colgroup><col class="shlv"><col class="shnm"><col class="shph"><col></colgroup><thead><tr>${SH.map(([, l]) => `<th>${l}</th>`).join("")}</tr></thead>
    <tbody>${[...rs, ...Array.from({ length: Math.max(1, SH_MIN - rs.length) }, () => ({}))].map(shTr).join("")}</tbody></table></section>`;
}
function drawSheet() {
  const n = LD.sheet.filter((r) => r.name.trim()).length;
  V().innerHTML = bar("", false) + `<p class="mut ldhint">📒 직접 적는 리더 명단이에요 — 보드·리더 리스트와 <b>따로</b>예요 (서로 안 바뀌어요). 빈 줄에 바로 적으면 저장 · 한 줄을 다 지우면 그 줄도 없어져요 · <kbd>Enter</kbd> 아래 칸 · <kbd>↑</kbd><kbd>↓</kbd> 위아래 · <kbd>Tab</kbd> 옆 칸 · 엑셀에서 복사한 범위를 붙여 넣으면 그 칸부터 아래로 채워져요${n ? ` · 모두 <b>${n}명</b>` : ""}</p>
    <div class="ldsheet">${SH_DAYS.map(([d, ts]) => `<div class="shday">${ts.map((t) => shBlock(`${d} ${t}`)).join("")}</div>`).join("")}</div>`;
}
async function shAdd(rows) { // → 새 줄들 (실패면 null)
  const { data, error } = await sb.from("leader_sheet").insert(rows.map((v) => ({ team_id: LD.team, ...v }))).select("*");
  if (fail(error)) return null; LD.sheet.push(...data); return data;
}
async function shSave(inp) {
  const tr = inp.closest("tr"), k = inp.dataset.sk, v = inp.value.trim();
  if (tr._job) { await tr._job; return shSave(inp); } // 빈 줄에서 Enter·칸 떠나기가 겹쳐도 한 줄만
  const r = LD.sheet.find((x) => x.id == tr.dataset.sid);
  if (!r) { if (!v) return; tr._job = shAdd([{ slot: inp.closest(".shblk").dataset.slot, [k]: v }]); const [x] = (await tr._job) ?? []; tr._job = null; if (x) tr.dataset.sid = x.id; return; }
  if (r[k] === v) return;
  const old = r[k]; r[k] = v; // 먼저 바꿔 둠 → 저장 기다리는 사이 다시 그려도 적은 글자 그대로
  if (shEmpty(r)) { // 한 줄을 다 지움 = 그 줄 없애기 (엑셀처럼)
    tr._job = Promise.resolve(sb.from("leader_sheet").delete().eq("id", r.id)); const { error } = await tr._job; tr._job = null;
    if (fail(error)) { r[k] = old; inp.value = old; return; }
    LD.sheet = LD.sheet.filter((x) => x !== r); tr.dataset.sid = ""; return;
  }
  const { error } = await sb.from("leader_sheet").update({ [k]: v }).eq("id", r.id); if (fail(error)) { r[k] = old; inp.value = old; }
}
const shMove = (inp, dy) => { const tr = inp.closest("tr"), to = dy > 0 ? tr.nextElementSibling : tr.previousElementSibling; to?.querySelector(`[data-sk="${inp.dataset.sk}"]`)?.focus(); return !!to; };
document.addEventListener("change", (e) => { if (e.target.matches?.("#ldView .ldsheet input[data-sk]")) shSave(e.target); });
document.addEventListener("keydown", (e) => {
  const inp = e.target; if (!inp.matches?.("#ldView .ldsheet input[data-sk]") || e.isComposing) return;
  const down = (e.key === "Enter" && !e.shiftKey) || e.key === "ArrowDown", up = (e.key === "Enter" && e.shiftKey) || e.key === "ArrowUp";
  if (!down && !up) return;
  e.preventDefault();
  if (shMove(inp, down ? 1 : -1) || e.key !== "Enter" || !down) return;
  inp.closest("tbody").insertAdjacentHTML("beforeend", shTr({})); shSave(inp); shMove(inp, 1); // 블록 마지막 줄에서 Enter = 빈 줄 하나 더 (적으면 그때 저장)
});
document.addEventListener("paste", async (e) => {
  const inp = e.target; if (!inp.matches?.("#ldView .ldsheet input[data-sk]")) return;
  const grid = FNC.parseTsv(e.clipboardData?.getData("text/plain") ?? "").slice(0, 300);
  if (grid.length < 2 && (grid[0]?.length ?? 0) < 2) return; // 한 칸이면 그냥 붙이기
  e.preventDefault();
  const slot = inp.closest(".shblk").dataset.slot, keys = SH.map((x) => x[0]), c0 = keys.indexOf(inp.dataset.sk), trs = [...inp.closest("tbody").children], r0 = trs.indexOf(inp.closest("tr"));
  const fill = (line) => Object.fromEntries(line.slice(0, keys.length - c0).map((v, i) => [keys[c0 + i], String(v).trim().slice(0, SH[c0 + i][2])]));
  const jobs = [], fresh = [];
  grid.forEach((line, j) => { const r = LD.sheet.find((x) => x.id == trs[r0 + j]?.dataset.sid), v = fill(line); if (r) jobs.push(sb.from("leader_sheet").update(v).eq("id", r.id).then(({ error }) => !fail(error) && Object.assign(r, v))); else if (!shEmpty(v)) fresh.push({ slot, ...v }); });
  await Promise.all(jobs); if (fresh.length) await shAdd(fresh);
  drawSheet(); toast(`📋 ${grid.length}줄 붙였어요`);
});

LD.render = () => (shOn() ? renderSheet() : listOn() ? renderList() : renderBoard());
// 맨 위 줄: 지점(대표) · 📌 보드 / 📋 리더 리스트(조교 X) · 리스트일 때만 월간·필터·달 이동
function bar(extra = "", acts = true) {
  return `<div class="ldbar"><h2>🧑‍🏫 리더 현황</h2>
      ${admin() ? `<select id="ldTeam">${teams.map((t) => `<option value="${t.id}" ${t.id === LD.team ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select>` : ""}
      <span class="ldseg ldpage">${[["board", "📌 보드"], ["list", "📋 리더 리스트"], ...(rapOn() ? [["sheet", "📒 명단표"]] : [])].map(([k, l]) => `<button data-page="${k}" class="${LD.page === k ? "on" : ""}" title="${k === "list" ? `${rapOn() ? "라포 · " : ""}리더교육 · 자격증 · 첫 시작일 · 출석` : k === "sheet" ? "직접 적고 지우는 리더 명단 (레벨·이름·전번·비고) — 보드·리스트와 따로" : "오늘·내일 리더 · 요일별 리더 구성"}">${l}</button>`).join("")}</span>
      ${extra}
      ${acts ? `<span class="ldact">${myRole !== "assistant" ? `<button class="btn ai" id="ldAI" title="이 지점 리더 데이터를 AI 가 읽고 ${ym(statMonth())} 운영 전략을 써 줘요 (달마다 저장)">🤖 AI 전략</button>` : ""}<button class="btn" id="ldAdd">+ 리더 추가</button><button class="btn ghost" id="ldPaste">📋 시트에서 붙여넣기</button>${myRole !== "assistant" ? `<button class="btn ghost" id="ldRename" title="이 지점 레벨 이름을 한 번에 바꿔요 (예: 패턴 → 레벨)">🏷 레벨 이름 바꾸기</button>` : ""}</span>` : ""}</div>`;
}
// 📌 보드: 오늘·내일 리더 → 🔍 찾기 → 🔴 구해야 함 → 🔀 팀 믹싱 → 요일(월수·화목·토일) 한 페이지씩: 시간대 칸 안에 레벨순 리더 + 서브리더, 밑에 서브리더·대기 리더
// 칸 = 시간 + 언어 (11AM EN · 11AM JP, LDC.boardCells)
const lvTxt = (lv) => (/^\d+(\.\d+)?$/.test(lv ?? "") ? `${lv}레벨` : lv ?? "");
const tags = (r) => `${r.level ? `<span class="lv">${esc(lvTxt(r.level))}</span>` : ""}${LDC.langOf(r.slot) ? `<span class="lg">${LDC.langCode(r.slot)}</span>` : ""}`;
const tel = (r) => (r.phone ? `<button type="button" class="tel num" data-tel="${esc(r.phone)}" data-name="${esc(r.name)}" title="눌러서 연락처 보기" aria-label="${esc(r.name)} 연락처 보기">📞 ${esc(LDC.phoneTxt(r.phone)).replace(/\s*\/\s*/g, " /<br>")}</button>` : ""); // 보드에 번호까지 — 조교(11-02) → 모두(제안 #91 마야 12-28)
// 📞 → 바로 걸지 않고 연락처 창: PC 에서 tel: 은 전화 앱 묻는 창만 뜸(은서 11-04). 밖을 누르거나 Esc 면 닫힘
function showTel(b) {
  document.getElementById("ldTelPop")?.remove();
  const n = b.dataset.tel, p = document.createElement("div"), box = b.getBoundingClientRect();
  p.id = "ldTelPop"; p.setAttribute("popover", "auto");
  p.innerHTML = `<button type="button" class="ldtelx" aria-label="닫기">✕</button><b>${esc(b.dataset.name)}</b><div class="ldtelno">${esc(n)}</div><div class="ldtelbtns"><button type="button" class="btn ghost" data-copy>📋 번호 복사</button><a class="btn" href="tel:${n.replace(/[^\d]/g, "").slice(0, 11)}">📞 전화 걸기</a></div>`;
  document.body.append(p);
  p.ontoggle = (e) => { if (e.newState === "closed") p.remove(); };
  p.querySelector(".ldtelx").onclick = () => p.remove();
  p.querySelector("[data-copy]").onclick = async () => { try { await navigator.clipboard.writeText(n); toast("번호를 복사했어요"); } catch { toast("복사가 안 돼요. 번호를 길게 눌러 복사해 주세요"); } };
  p.showPopover?.();
  const w = p.offsetWidth, h = p.offsetHeight, m = 8; // 버튼 밑(자리 없으면 위), 화면 밖으로 안 나가게
  p.style.left = Math.max(m, Math.min(box.left, innerWidth - w - m)) + "px";
  p.style.top = (box.bottom + h + m < innerHeight ? box.bottom + 6 : Math.max(m, box.top - h - 6)) + "px";
}
const bySlot = (rs) => LDC.boardCells([...rs].sort((a, b) => LDC.lvNum(a.level) - LDC.lvNum(b.level) || LDC.slotMin(a.slot) - LDC.slotMin(b.slot) || a.sort - b.sort)).map((c) => [c.label, c.rows, c]);
const grpOn = (d) => LDC.GRPS.find((x) => LDC.DAYS[x].includes(W.parse(d).getDay()));
// 🔁 그 요일에 올 수 있는 서브리더 (요일 안 적은 사람 포함) · 레벨순
const workOn = (r, d) => LDC.activeIn(r, d, d) && !LDC.goneBy(r, d); // 그만둔 날부터는 오늘·내일 칸에서 빠짐
const subsOn = (g, d, on = (r) => workOn(r, d)) => LD.rows.filter((r) => r.kind === "sub" && on(r) && [g, ""].includes(LDC.subWhen(r, g).grp)).sort((a, b) => LDC.lvNum(a.level) - LDC.lvNum(b.level));
const noteLine = (r) => (r.note ? `<span class="cfnt ed1" data-id="${r.id}" data-f="note" title="누르면 특이사항·비고 고치기">📝 ${esc(r.note)}</span>` : ""); // 비고는 잘리지 않게 다 보임 (제안 은서 #41·#43)
const subLine = (ss, d, hint = "") => (ss.length ? `<div class="tdrow sbline"><b>서브</b><div class="tdc">${hint ? `<span class="mut">${hint}</span>` : ""}${ss.map((s) => { const c = LD.cfm?.get(`${s.id}:${d}`);
  return `<span class="sbc ${c ? "on" : ""}"><button data-cfm="${s.id}" data-day="${d}" title="${c ? `${hm(c.at)} ${esc(c.by_name)} 확인 — 누르면 취소` : "전화해서 와줄 수 있다고 하면 누르기"}">${c ? "✅" : "⬜"} ${esc(s.name)}</button>${tags(s)}${tel(s)}${noteLine(s)}</span>`; }).join("")}</div></div>` : "");
// ✉️ 단체문자 체크 (제안 은서 #40): 칩마다 전날 문자 · 10분 전(오늘 칸만) · 시간대마다 [전체 체크]
const MSG = { eve: ["전날", "✉️ 전날 문자"], ten: ["10분", "⏱ 10분 전"] }, msgOn = (id, d, k) => LD.msg?.get(`${id}:${d}:${k}`);
const msgKinds = (d) => (d === today() ? ["eve", "ten"] : ["eve"]);
const msgBox = (r, d, k) => { const m = msgOn(r.id, d, k); return `<button class="msgb ${m ? "on" : ""}" data-msg="${r.id}" data-day="${d}" data-k="${k}" title="${MSG[k][1]} — ${m ? `${hm(m.at)} ${esc(m.by_name)} 체크, 누르면 취소` : "보냈으면 누르기"}">${m ? "☑" : "☐"} ${MSG[k][0]}</button>`; };
const msgAll = (rs, d) => { const ok = rs.filter(onDuty); if (!ok.length) return "";
  return `<span class="msgall">${msgKinds(d).map((k) => { const n = ok.filter((r) => msgOn(r.id, d, k)).length; return `<button class="${n === ok.length ? "on" : ""}" data-msgall="${ok.map((r) => r.id).join(",")}" data-day="${d}" data-k="${k}" title="이 시간대 ${ok.length}명 한 번에 ${n === ok.length ? "취소" : "체크"}">${n === ok.length ? "☑" : "☐"} ${MSG[k][1]} 전체 <small>${n}/${ok.length}</small></button>`; }).join("")}</span>`; };
// 오늘·내일 칩: 아랫줄 📞 번호 · 📝 비고 / 윗줄 ⬜/✅ 온다 확인 · 이름 · 레벨 · 언어 · 🔁 대타 필요 → 🆘 구하는 중 → 🔁 대타 OOO (이름 넣으면 그날 출석 X + 대타 이름으로 남아 대타 해준 리더 출석 인정)
// ⭕ 오늘 실제 출석 (리더 리스트 출석 칸과 같은 값 · 참 → 불참 → 비움) — 대타를 넣은 날은 이미 불참이라 안 보임
const attTog = (r, d) => { const s = LD.att.get(r.id)?.get(d) ?? ""; return `<button class="batt ${s === "O" ? "atton" : s === "X" ? "attoff" : ""}" data-batt="${r.id}" data-day="${d}" title="실제 출석 — 누르면 참 → 불참 → 비움 (잘못 누르면 아래 되돌리기)">${s === "O" ? "⭕ 참" : s === "X" ? "❌ 불참" : "참·불참"}</button>`; };
// 🧑‍🎓 빈자리 줄에 사람 이름(조교 등)을 적어 둔 칸 = 그 사람이 대신 들어옴 → 확정 리더 칩과 똑같이 온다 확인·문자·대타·참불참을 씀 (신고 은서 11-15). 상태는 그대로 '구해야 함'(이름만으론 확정 안 됨), '구해야됨 (유정)' 같은 안내 줄은 제외
const covered = (r) => r.status !== "확정" && r.name !== VACANT && !/^구해야/.test(r.name), onDuty = (r) => r.status === "확정" || covered(r);
const offOn = (r, d) => !LD.subs.get(r.id)?.get(d) && LD.att.get(r.id)?.get(d) === "X"; // 그날 불참(대타 이름 없음)
const NEED = "대타 필요"; // ponytail: leader_confirm.note 로 표시 (칸 추가 없이) — 통계에 필요해지면 need_sub 칸으로 옮기기
function chip(r, d) {
  const td = d === today(), right = (x, y, z) => `<span class="cfr">${onDuty(r) ? `<span class="msgs">${msgKinds(d).map((k) => msgBox(r, d, k)).join("")}</span>` : ""}${x}${td ? `${y || `<i class="sl1"></i>`}${z || `<i class="sl2"></i>`}` : ""}</span>`; // 대타 · 참불참(오늘만) · 지각(오늘만) — 없어도 자리는 비워 둠 (오와열)
  if (!onDuty(r)) return `<span class="cfm vac ${r.name === VACANT ? "" : "named"}"><span class="vcn"><button data-vac="${r.id}" title="누르면 이 자리에 들어갈 사람 이름 적기 (조교 등) — 자리는 계속 구하는 중">${r.name === VACANT ? "빈자리" : `<b>${esc(r.name)}</b>`}</button>${tags(r)}</span>${right(`<span class="subslot"></span>`)}${noteLine(r)}${r.need_note ? `<span class="cfnt">🔴 ${esc(r.need_note)}</span>` : ""}</span>`;
  const c = LD.cfm?.get(`${r.id}:${d}`), sub = LD.subs.get(r.id)?.get(d) ?? "";
  const off = offOn(r, d), need = c?.note === NEED || off, on = c && !need; // 📋 리더 리스트에 미리 ❌ 불참 찍은 날 = 보드에서도 불참 · 대타 필요 (제안 은서 #78)
  return `<span class="cfm ${on ? "on" : ""} ${sub ? "hasub" : ""} ${need && !sub ? "needsub" : ""} ${covered(r) ? "cov" : ""}"><button data-cfm="${r.id}" data-day="${d}" title="${on ? `${hm(c.at)} ${esc(c.by_name)} 확인 — 누르면 취소` : "연락해서 온다고 하면 누르기"}">${on ? "✅" : "⬜"} <b>${esc(r.name)}</b>${tags(r)}${on && c.note ? ` <b class="cfnote">⏰ ${esc(c.note)}</b>` : ""}${off && !td ? ` <b class="cfnote">❌ 불참</b>` : ""}</button>${covered(r) ? `<button type="button" class="vcedit" data-vac="${r.id}" title="자리에 들어갈 사람 이름 고치기 (비우면 다시 빈자리) · 자리는 계속 구하는 중">✏️</button>` : ""}`
    + right(`<button class="${sub ? "subtag" : need ? "subneed" : "subadd"}" data-sub="${r.id}" data-day="${d}" title="${sub ? "대타 고치기·지우기" : need ? `${off ? "리더 리스트에 불참 표시됨" : `${hm(c.at)} ${esc(c.by_name)} 표시`} — 구하면 눌러서 이름 넣기` : "못 온다고 하면 누르기"}">${sub ? `🔁 대타 ${esc(sub)}` : need ? "🆘 대타 구하는 중" : `🔁 ${NEED}`}</button>`, !sub && attTog(r, d), on && lateSel(r.id, c.note)) + `${tel(r) || noteLine(r) ? `<span class="cfl2">${tel(r)}${noteLine(r)}</span>` : ""}${covered(r) ? `<span class="cfnt">🔴 정식 리더 구하는 중${r.need_note ? ` · ${esc(r.need_note)}` : ""}</span>` : ""}</span>`;
}
function dayCard(d, label) {
  const g = grpOn(d), head = (x = "") => `<h3>${label} <span class="dd">${md(d)}(${dw(d)})${g ? ` · ${g}` : ""}</span>${x}</h3>`;
  if (!g) return `<section class="ldday">${head()}<p class="mut">수업 없음</p></section>`;
  const rs = LD.rows.filter((r) => r.grp === g && isLeader(r) && workOn(r, d)), ok = rs.filter(onDuty);
  const attN = (st) => ok.filter((r) => LD.att.get(r.id)?.get(d) === st).length;
  const noteOf = (r) => LD.cfm?.get(`${r.id}:${d}`), hasSub = (r) => LD.subs.get(r.id)?.get(d);
  const done = ok.filter((r) => noteOf(r) && noteOf(r).note !== NEED && !offOn(r, d)).length, subs = ok.filter(hasSub).length, need = ok.filter((r) => (noteOf(r)?.note === NEED || offOn(r, d)) && !hasSub(r)).length;
  const msgN = msgKinds(d).map((k) => ` · ${MSG[k][1]} <b class="${ok.length && ok.every((r) => msgOn(r.id, d, k)) ? "on" : ""}">${ok.filter((r) => msgOn(r.id, d, k)).length}/${ok.length}</b>`).join("");
  const pool = subsOn(g, d), subOk = pool.filter((s) => LD.cfm?.has(`${s.id}:${d}`)).length, used = new Set(), times = bySlot(rs).map(([t, list, cell]) => { const ss = pool.filter((s) => LDC.subWhen(s, g).grp === g && LDC.cellHasSub(cell, s, g)); ss.forEach((s) => used.add(s.id));
    return `<div class="tdrow"><b>${esc(t || "시간 미정")}</b><div class="tdc">${msgAll(list, d)}${list.map((r) => chip(r, d)).join("")}</div></div>${subLine(ss, d)}`; }).join("");
  return `<section class="ldday">${head(` <span class="mut">온다 확인 <b class="${done === ok.length ? "on" : "re"}">${done}/${ok.length}</b>${need ? ` · 🆘 대타 필요 <b class="needn">${need}</b>` : ""}${subs ? ` · 🔁 대타 <b>${subs}</b>` : ""}${subOk ? ` · 서브 ✅ <b class="on">${subOk}</b>` : ""}${msgN}${d === today() ? ` · 참 <b class="on">${attN("O")}</b> · 불참 <b class="re">${attN("X")}</b>` : ""}</span>`)}`
    + `${times || `<p class="mut">리더 없음</p>`}${subLine(pool.filter((s) => !used.has(s.id)), d, "시간 무관")}</section>`;
}
const nameEd = (txt) => `<span class="ed1 nameed" data-f="name" title="누르면 이름 고치기">${txt}</span>`; // 💡 보드 이름 바로 고치기 (제안 은서·대구일중 11-04)
const editTd = `<td class="edc"><button class="slotedit" data-ldedit title="고치기">✏️</button></td>`;
const poolRow = (r) => `<tr data-id="${r.id}"><td class="nm"><b>${nameEd(esc(r.name))}</b>${soonTag(r)}${tel(r)}</td><td>${tags(r) || `<span class="mut">–</span>`}</td><td>${esc([LDC.subWhen(r).grp || "요일 무관", LDC.subWhen(r).time || "시간 무관"].join(" · "))}</td><td class="nt">${esc([r.avail, r.note].filter(Boolean).join(" · "))}</td>${isHold(r) ? `<td class="edc"><button class="slotedit" data-holdback title="다시 활동으로">↩️</button></td>` : editTd}</tr>`;
const poolBlk = (title, hint, rs, kind) => `<section class="ldblk ldpool"><h3>${title} <span class="mut">${rs.length}명 · ${hint}</span> <button class="btn ghost small" data-addk="${kind}">+ 추가</button></h3>`
  + (rs.length ? `<div class="ldtw"><table><tr><th>이름</th><th>레벨 · 언어</th><th>요일 · 시간대</th><th>비고</th><th></th></tr>${rs.map(poolRow).join("")}</table></div>` : "") + `</section>`;
// 📅 첫 시작일 전 리더 표시 (요일 구성 칸·서브·대기 칸만 — 오늘·내일 칸엔 시작일부터 나옴)
const soonTag = (r) => { const s = LDC.parseDay(r.start_day); return s && s > today() ? `<span class="ldsoon" title="첫 시작일 ${esc(s)} — 아직 시작 전">📅 ${md(s)}부터</span>` : ""; };
function dayPage(g) {
  const td = today(), live = (r) => LDC.activeIn(r, td, LDC.showTo(td, td)) && !LDC.goneBy(r, td); // 시작 전 리더도 요일 구성엔 보이게 (제안 은서 #72: '시작일보다 빠른 날짜는 보드에 안 떠서')
  const subs = subsOn(g, td, live), used = new Set();
  const cards = bySlot(LD.rows.filter((r) => r.grp === g && isLeader(r) && live(r))).map(([t, rs, cell]) => {
    const ss = subs.filter((s) => LDC.subWhen(s, g).grp === g && LDC.cellHasSub(cell, s, g)); ss.forEach((s) => used.add(s.id));
    const need = rs.filter((r) => r.status === "구해야 함").length;
    return `<section class="ldblk ldcard"><h3>${g} ${esc(t || "시간 미정")} <span class="mut">${rs.length}팀</span>${need ? ` <span class="ldneed">🔴 ${need}</span>` : ""}</h3><table>`
      + rs.map((r) => `<tr data-id="${r.id}" class="${r.status === "구해야 함" ? "need" : ""}"><td class="lvc">${esc(lvTxt(r.level)) || "–"}</td><td class="nm">${r.status === "구해야 함" ? `<span class="ldneed">🔴 ${nameEd(r.name === VACANT ? "빈자리" : esc(r.name))}</span>` : `<b>${nameEd(esc(r.name))}</b>`}${LDC.langOf(r.slot) ? `<span class="lg">${LDC.langCode(r.slot)}</span>` : ""}${soonTag(r)}${tel(r)}${noteLine(r)}</td>${editTd}</tr>`).join("")
      + (ss.length ? `<tr class="subrow"><td class="lvc">서브</td><td class="nm" colspan="2">${ss.map((s) => `<span class="sbc" data-id="${s.id}">${nameEd(esc(s.name))}${tags(s)}${soonTag(s)}${tel(s)}<button class="sbed" data-ldedit title="서브리더 고치기 · 구분 바꾸기 · 🗑 지우기">✏️</button>${noteLine(s)}</span>`).join("")}</td></tr>` : "") + `</table></section>`; }).join("");
  const waits = LD.rows.filter((r) => r.kind === "wait" && live(r) && (!r.grp || r.grp === g));
  return `<div class="ldcards">${cards || `<div class="card mut" style="padding:14px">${g} 리더가 아직 없어요</div>`}</div>`
    + poolBlk("🔁 서브리더", "대타 가능 · 요일·시간대가 맞으면 위 칸에도 보여요", subs.filter((s) => !used.has(s.id)), "sub") + poolBlk("⏳ 대기 리더", "팀 배정 기다림", waits, "wait")
    + poolBlk("🧊 홀딩 리더", "장기로 쉬는 중 · 오늘·내일 칸엔 안 나와요 · ↩️ 누르면 다시 활동", LD.rows.filter((r) => isHold(r) && live(r)), "hold");
}
function renderBoard() {
  if (!LDC.GRPS.includes(LD.day)) LD.day = grpOn(today()) ?? grpOn(tmr()) ?? "월수";
  V().innerHTML = bar() + `<p class="mut ldhint">📞 전날 전화: 온다고 하면 ⬜ 눌러 ✅ · 못 온다고 하면 [🔁 대타 필요] · 구하면 다시 눌러 이름 넣기 · 밑에 그 요일·시간대 서브리더 — 와줄 수 있다고 하면 ⬜ 눌러 ✅ · 오늘 수업 후 [참·불참] 누르면 출석에 바로 들어가요 · 빈자리를 누르면 들어갈 사람(조교 등) 이름을 적어요 · 아래 칸 리더 이름은 눌러서 바로 고쳐요 · ✉️ 단체문자를 보냈으면 전날·10분 칸을 눌러요 (시간대마다 전체 한 번에)</p><div class="ldtd2">${dayCard(today(), "📋 오늘")}${dayCard(tmr(), tmr() === W.add(today(), 1) ? "📅 내일" : "📅 다음 수업")}</div>${findHtml()}${needTable()}${mixHtml()}`
    + `<div class="ldseg lddays">${LDC.GRPS.map((g) => `<button data-dpg="${g}" class="${LD.day === g ? "on" : ""}">${g === "토일" ? "주말 (토일)" : g}</button>`).join("")}</div>${dayPage(LD.day)}`;
}
// 📋 리스트 보기: 시간대별(기존) / 📅 기간별(12개월↑·6개월↑·미만, 자격증 기준과 별개) / 📜 횟수별(96회↑·48회↑·미만) / 전체(가나다) — 지금 활동 중인 리더·서브·대기, 이름당 한 줄
const viewSeg = () => `<span class="ldseg ldview">${[["slot", "시간대별"], ["period", "📅 기간별"], ["count", "📜 횟수별"], ["all", "전체"]].map(([k, l]) => `<button data-view="${k}" class="${LD.view === k ? "on" : ""}">${l}</button>`).join("")}</span>`;
const KIND_L = { leader: "리더", sub: "서브", wait: "대기", hold: "🧊 홀딩" };
// 🧊 홀딩 칸 (리더 리스트 모든 보기 공통)
function holdBlock() {
  const td = today(), rs = LD.rows.filter((r) => isHold(r) && !LDC.goneBy(r, td));
  const row = (r) => `<tr data-id="${r.id}">${nameCell(r)}<td>${esc([r.grp, r.slot].filter(Boolean).join(" ")) || "–"}</td><td>${r.hold_day ? `${md(r.hold_day)}부터` : "–"}</td><td>${esc(lvTxt(r.level)) || "–"}</td>${certCell(r)}${noteTd(r)}<td class="endc"><button class="endb back" data-holdback title="다시 활동으로">↩️</button><button class="endb" data-end title="👋 그만둠으로 바꾸기">👋</button></td></tr>`;
  return `<section class="ldblk ldholdblk"><h3>🧊 홀딩 리더 <span class="mut">${rs.length}명 · 장기로 쉬는 중 · 표와 오늘·내일 칸에서 빠져요 · 기록은 그대로 · ↩️ 누르면 다시 활동</span> <button class="btn ghost small" data-addk="hold">+ 추가</button></h3>
    ${rs.length ? `<div class="ldtw"><table><tr><th>이름</th><th>원래 자리</th><th>홀딩</th><th>레벨</th><th>🔢 참여 · 📜 자격증</th><th>특이사항</th><th></th></tr>${rs.map(row).join("")}</table></div>` : ""}</section>`;
}
const goneWrap = (inner) => (inner ? `<details class="ldgoneb"${LD.goneOpen ? " open" : ""}><summary><h3>👋 그만둔 리더 <span class="mut">표에서 빠졌어요 · 출석·근속 기록은 그대로 남아요 · ↩️ 누르면 다시 활동</span></h3></summary>${inner}</details>` : "");
const goneListen = () => V().querySelector(".ldgoneb")?.addEventListener("toggle", (e) => { LD.goneOpen = e.target.open; }); // 출석 누를 때 다시 그려도 펼친 채로
const whereOf = (r, td) => [...new Set(same(r).filter((x) => LDC.activeIn(x, td, LDC.showTo(td, td))).map((x) => { const w = LDC.subWhen(x); return (x.kind === "leader" ? [x.grp, x.slot] : [w.grp, w.time]).filter(Boolean).join(" "); }).filter(Boolean))].join(" · ") || "–";
function renderFlat() {
  const td = today(), soon = LDC.showTo(td, td), rs = people(LD.rows.filter((r) => isPerson(r) && !isHold(r) && LDC.activeIn(r, td, soon) && !LDC.goneBy(r, td)));
  const on = new Set(rs.map((r) => r.name)), goneRs = people(LD.rows.filter((r) => isPerson(r) && LDC.goneBy(r, td) && !on.has(r.name))).sort((a, b) => b.end_day.localeCompare(a.end_day)); // 👋 그만둔 사람은 맨 아래 접힌 칸 (제안 은서 #42)
  const row = (r) => `<tr data-id="${r.id}">${nameCell(r)}<td>${KIND_L[r.kind] ?? ""}${r.end_day ? ` <button class="endb back" data-endback title="${md(r.end_day)} 그만둠 취소 — 다시 활동">↩️</button>` : ""}</td><td>${esc(whereOf(r, td))} <button class="slotedit" data-ldedit title="요일·시간대 고치기">✏️</button></td><td>${esc(lvTxt(r.level)) || "–"}</td>`
    + `${rapOn() ? `<td class="ed1" data-f="birth" title="누르면 생년월일 적기">${birthOf(r) ? esc(birthOf(r)) : `<span class="addh">+ 적기</span>`}</td>` : ""}`
    + `<td class="sd ed1" data-f="start_day" title="누르면 첫 시작일 고치기">${r.start_day ? esc(r.start_day) : `<span class="addh">+ 날짜</span>`}${dpTag(r.start_day, td)}</td>${certCell(r)}${noteTd(r)}</tr>`;
  const tbl = (title, list) => `<section class="ldblk ldflat"><h3>${title} <span class="mut">${list.length}명</span></h3>${list.length ? `<div class="ldtw"><table><tr><th>이름</th><th>구분</th><th>반 · 시간대</th><th>레벨</th>${rapOn() ? "<th>생년월일</th>" : ""}<th>첫 시작일</th><th>🔢 참여 · 📜 자격증</th><th>특이사항</th></tr>${list.map(row).join("")}</table></div>` : ""}</section>`;
  const n = (r) => cntOf(r).n, byN = [...rs].sort((a, b) => n(b) - n(a) || a.name.localeCompare(b.name, "ko"));
  const mo = (r) => LDC.monthsSince(r.start_day, td), byMo = rs.filter((r) => mo(r) != null).sort((a, b) => mo(b) - mo(a) || a.name.localeCompare(b.name, "ko")), noDay = rs.filter((r) => mo(r) == null);
  const body = LD.view === "all" ? tbl("👥 전체", [...rs].sort((a, b) => a.name.localeCompare(b.name, "ko")))
    : LD.view === "period" ? tbl("🌳 12개월 이상", byMo.filter((r) => mo(r) >= 12)) + tbl("🌿 6개월 이상", byMo.filter((r) => mo(r) >= 6 && mo(r) < 12)) + tbl("🌱 6개월 미만", byMo.filter((r) => mo(r) < 6)) + (noDay.length ? tbl("❓ 첫 시작일 없음", noDay) : "")
    : tbl("🥇 96회 이상 · 1급 기준", byN.filter((r) => n(r) >= 96)) + tbl("🥈 48회 이상 · 2급 기준", byN.filter((r) => n(r) >= 48 && n(r) < 96)) + tbl("🌱 48회 미만", byN.filter((r) => n(r) < 48));
  V().innerHTML = `${bar(viewSeg())}${findHtml()}${certTable()}<p class="mut ldhint">참여 = 이전 횟수 + 출석 O + 대타 해준 날 · 지금 활동 중인 리더·서브·대기 리더 · 날짜별 출석은 [시간대별] 에서 고쳐요${rapOn() ? " · 파란 횟수를 누르면 이전 횟수를 넣어요" : ""}</p>${body}${holdBlock()}${goneWrap(goneRs.length ? tbl("👋 그만둔 리더", goneRs) : "")}`;
  goneListen();
}
function renderList() {
  if (LD.view !== "slot") return renderFlat();
  const [from, to] = range(), sm = statMonth(), td = today();
  const months = [LDC.addMonths(LD.anchor, -2), LDC.addMonths(LD.anchor, -1), LDC.monthStart(LD.anchor)];
  const soon = LDC.showTo(to, td); // 이번 달·앞으로 보는 중이면 첫 시작일이 아직 안 온 리더도 보이게 (첫 시작일 D-n)
  const vis = LD.rows.filter((r) => !isHold(r) && LDC.passFilter(r, LD.filter) && LDC.activeIn(r, from, soon)); // 🔎 평일 오전·오후·주말·월수·화목 필터 · 📅 그 기간에 활동한 리더만 (시작 전·그만둔 뒤 달엔 안 보임)
  const leaders = vis.filter(isLeader), staff = vis.filter((r) => r.kind === "staff");
  const live = vis.filter((r) => !r.end_day || r.end_day > LDC.monthEnd(sm)), smEnd = LDC.monthEnd(sm);
  const cnt = { need: live.filter((r) => r.status === "구해야 함").length, re: 0, aw: 0,
    gone: vis.filter((r) => r.end_day && r.end_day >= sm && r.end_day <= smEnd).length,
    rp: live.filter((r) => r.status === "확정" && mon(r, sm)?.rapport).length, rpAll: live.filter((r) => r.status === "확정").length, cert: people(LD.rows.filter((r) => !r.end_day)).reduce((n, r) => n + certDue(r).length, 0) };
  vis.forEach((r) => { const s = stat(r, sm); if (s.recheck) cnt.re++; if (s.award || s.onTrack) cnt.aw++; });
  const title = LD.mode === "month" ? `${LD.anchor.slice(0, 4)}년 ${ym(LD.anchor)}` : `${ym(months[0])} ~ ${ym(months[2])}`;
  const blocks = [], gone = (r) => LDC.goneBy(r, td, to); // 👋 그만둔 사람은 표 맨 아래 접힌 칸으로 (기록은 그대로)
  const slotBlocks = (list) => { const out = [];
  for (const g of [...LDC.GRPS, ""]) { // "" = 반 없는 리더 (백업리더 등)
    for (const c of LDC.boardCells(list.filter((r) => r.grp === g))) {
      const rs = [...c.rows].sort((a, b) => LDC.lvNum(a.level) - LDC.lvNum(b.level) || a.sort - b.sort), need = rs.filter((r) => r.status === "구해야 함").length;
      const ses = LD.mode === "q3" ? [] : LDC.sessions(g, from, to);
      const head = `<tr><th>레벨</th><th>자리</th><th>리더</th><th>첫 시작일 <small class="agh">✏️ 눌러서 고치기</small>${rapOn() ? ` <small class="agh">· 🎂 생년월일</small>` : ""}</th>${rapTh()}<th>상태</th><th>그만둠</th>${LD.mode === "q3" ? months.map((m) => `<th>${ym(m)}</th>`).join("")
        : `<th>출석${g ? ` <small class="agh">윗줄 ${DOW[LDC.DAYS[g][0]]} · 아랫줄 ${DOW[LDC.DAYS[g][1]]}</small>` : ""}</th><th>${ym(sm)}</th>`}${LD.mode === "month" ? `<th>특이사항 <small class="agh">✏️ 눌러서 적기</small></th><th class="sm" title="리더교육 했음/아직 — 누르면 바뀜">교육</th><th class="sm" title="참여 횟수 · 자격증 — 48회 2급 · 96회 1급">🔢 참여 · 📜</th>` : ""}</tr>`;
      const body = rs.map((r) => `<tr data-id="${r.id}" class="${rowCls(r, sm)}"><td data-f="level"><span class="lddrag" draggable="true" title="끌어서 이 칸 안 순서 바꾸기 (PC)">⠿</span>${esc(r.level)}</td><td data-f="seat">${esc(r.seat)}</td>`
        + `${nameCell(r)}<td class="sd ed1${sdCls(r)}" data-f="start_day" title="누르면 첫 시작일 고치기${sdCls(r) ? " — 첫 수업이 곧이에요, 미리 챙기기" : ""}">${r.start_day ? esc(r.start_day) : `<span class="addh">+ 날짜</span>`}${dpTag(r.start_day)}${birthLine(r)}</td>`
        + `${rapTd(r, sm)}<td>${stBox(r)}</td>${endBtn(r)}`
        + (LD.mode === "q3" ? months.map((m) => monthCell(r, m)).join("") : `<td class="att2">${attGrid(r, ses, g)}</td><td>${flags(r, sm)}</td>`)
        + (LD.mode === "month" ? `${noteTd(r)}<td>${eduBox(r)}</td>${certCell(r)}` : "") + `</tr>`).join("");
      // 🔁 이 시간대 서브리더도 바로 보이게 (신고 은서 #38: 서브로 바꾸면 표에서 사라진 것처럼 보였음)
      const ss = g ? LD.rows.filter((x) => x.kind === "sub" && !LDC.goneBy(x, td) && LDC.subWhen(x, g).grp === g && LDC.cellHasSub(c, x, g)) : [];
      out.push(`<section class="ldblk"><h3>${g} ${esc(c.label || (g ? "시간 미정" : "반 없음"))} <span class="mut">${rs.length}팀</span>${need ? ` <span class="ldneed">🔴 리더 구해야 함 ${need}</span>` : ""}</h3><div class="ldtw"><table>${head}${body}</table></div>${ss.length ? `<div class="ldsubs"><b>🔁 서브</b>${ss.map((x) => `<span class="sbc" data-id="${x.id}"><b>${esc(x.name)}</b>${tags(x)}${tel(x)}${noteLine(x)}</span>`).join("")}</div>` : ""}</section>`);
    }
  }
  return out; };
  blocks.push(...slotBlocks(leaders.filter((r) => !gone(r))));
  if (LD.mode === "month") blocks.push(subTable(sm));
  blocks.push(holdBlock());
  const staffBlock = (staff) => { if (!staff.length) return ""; // 🧑‍💼 워킹스텝: 반이 저마다 달라서 출석은 한 칸에 날짜 버튼으로
    const head = `<tr><th>업무</th><th>이름</th><th>첫 시작일 <small class="agh">✏️ 눌러서 고치기</small></th>${rapTh()}<th>상태</th><th>그만둠</th>${LD.mode === "q3" ? months.map((m) => `<th>${ym(m)}</th>`).join("") : `<th>출석</th><th>${ym(sm)}</th>`}<th>비고 <small class="agh">✏️ 눌러서 적기</small></th></tr>`;
    const body = staff.map((r) => `<tr data-id="${r.id}" class="${rowCls(r, sm)}"><td data-f="slot">${esc([r.grp, r.slot].filter(Boolean).join(" "))}</td>`
      + `${nameCell(r)}<td class="sd ed1${sdCls(r)}" data-f="start_day" title="누르면 첫 시작일 고치기${sdCls(r) ? " — 첫 수업이 곧이에요, 미리 챙기기" : ""}">${r.start_day ? esc(r.start_day) : `<span class="addh">+ 날짜</span>`}${dpTag(r.start_day)}</td>`
      + `${rapTd(r, sm)}<td>${stBox(r)}</td>${endBtn(r)}`
      + (LD.mode === "q3" ? months.map((m) => monthCell(r, m)).join("")
        : `<td class="ina">${r.grp ? LDC.sessions(r.grp, from, to).map((d) => attBtn(r, d, `${md(d)}(${dw(d)})`)).join("") : `<span class="mut">–</span>`}</td><td>${flags(r, sm)}</td>`)
      + `${noteTd(r)}</tr>`).join("");
    return `<section class="ldblk"><h3>🧑‍💼 워킹스텝 <span class="mut">${staff.length}명</span></h3><div class="ldtw"><table>${head}${body}</table></div></section>`; };
  blocks.push(staffBlock(staff.filter((r) => !gone(r))));
  const goneInner = slotBlocks(leaders.filter(gone)).join("") + (LD.mode === "month" ? subTable(sm, true) : "") + staffBlock(staff.filter(gone));
  blocks.push(goneWrap(goneInner));
  V().innerHTML = `${bar(`${viewSeg()}<span class="ldseg">${[["month", "월간"], ["q3", "3달"]].map(([k, l]) => `<button data-mode="${k}" class="${LD.mode === k ? "on" : ""}">${l}</button>`).join("")}</span>
      <span class="ldseg ldflt">${LDC.FILTERS.map(([k, l]) => `<button data-flt="${k}" class="${LD.filter.split("+").includes(k) ? "on" : ""}" title="${k === "all" ? "필터 끄기" : "두 개 같이 고를 수 있어요 — 예: 평일 오후 + 월·수"}">${l}</button>`).join("")}</span>
      <span class="ldnav"><button data-nav="-1">‹</button><b>${title}</b><button data-nav="1">›</button><button data-nav="0">오늘</button></span>`)}
    ${findHtml()}
    ${certTable()}
    <div class="ldsum"><span>리더 <b>${leaders.filter((r) => live.includes(r)).length}</b>팀</span>${staff.length ? `<span>스텝 <b>${staff.length}</b>명</span>` : ""}<span class="ldneed">🔴 구해야 함 <b>${cnt.need}</b></span><span class="re">🚨 재관리 <b>${cnt.re}</b></span><span class="on">🏆 개근 <b>${cnt.aw}</b></span>${rapOn() ? `<span class="${cnt.rp < cnt.rpAll ? "re" : "on"}" title="${ym(sm)} 라포를 매긴 리더 / 확정 리더 — 달마다 전원 다시 매겨요">⭐ 라포 <b>${cnt.rp}/${cnt.rpAll}</b></span>` : ""}${cnt.cert ? `<span class="on" title="참여 48회 2급 · 96회 1급 — 아직 발급 안 함">📜 자격증 발급 <b>${cnt.cert}</b></span>` : ""}${cnt.gone ? `<span class="mut">👋 그만둠 <b>${cnt.gone}</b></span>` : ""}${LD.mode === "month" ? `<button class="ldjump" data-jump=".ldsubblk">🔁 서브 <b>${LD.rows.filter((r) => isSub(r) && !LDC.goneBy(r, td)).length}</b></button>` : ""}<button class="ldjump" data-jump=".ldholdblk">🧊 홀딩 <b>${LD.rows.filter((r) => isHold(r) && !LDC.goneBy(r, td)).length}</b></button>
      <small class="mut">${ym(sm)} 기준 · 한 달에 ${LDC.ABSENT_LIMIT}번 이상 빠지면 🚨 재관리 · 그달 수업을 다 나오면 🏆 개근 → 혜택 · 🔁 다른 리더 대신 와준(대타) 날은 출석으로 인정 · 출석 칸은 누르면 O → X → 대타 → 비움 (잘못 누르면 아래 <b>↩ 되돌리기</b>) · <b>✏️ 첫 시작일·특이사항·전화는 한 번 누르면 바로 고쳐요</b>(레벨·자리·이름은 더블클릭) → Enter 로 저장 · 줄 오른쪽 ✏️ (또는 오른쪽 클릭) → 요일·시간대 옮기기·지우기${rapOn() ? ` · ⭐ 1~2 빨강 · 3 주황 · 4~5 초록 · <b>라포는 달마다 · 매니저마다 따로 매겨요</b>(별 = 내 별점, 밑에 매니저 이름별 · 흐린 별 = 내 지난달 · 색·통계는 평균)` : ""} · 리더가 그만두면 상태 옆 <b>👋 그만둠</b> → 날짜·이유 (지우지 마세요 — 근속·이탈 기록이 남아야 해요)</small></div>
    ${blocks.join("") || `<div class="card mut" style="padding:16px">${LD.rows.length ? "이 필터에 맞는 리더가 없어요" : `아직 리더가 없어요 — <b>+ 리더 추가</b> 하거나, 구글시트에서 줄을 복사해 <b>📋 시트에서 붙여넣기</b> 하세요`}</div>`}`;
  goneListen();
};

// ── 고치기 · 붙여넣기 창 ──
function dlg(html) {
  let d = document.getElementById("ldDlg");
  if (!d) { d = document.createElement("dialog"); d.id = "ldDlg"; document.body.appendChild(d); }
  d.innerHTML = html; d.showModal(); return d;
}
const F = [["level", "레벨"], ["seat", "자리"], ["name", "리더 이름"], ["start_day", "첫 시작일"], ["phone", "전화번호"], ["avail", "가능 요일·시간 (서브리더)"], ["note", "특이사항 (상담조교 참고)"], ["edu", "리더교육 메모 (일정 등)"], ["memo", "메모"]];
// 🔁 서브리더 · ⏳ 대기 리더는 팀이 없어서 이름·연락처·레벨·언어·비고·요일·시간대만 (.lo = 리더·스텝만 보이는 칸)
const SUBF = new Set(["level", "name", "phone", "note"]), KINDS = [["leader", "리더"], ["staff", "워킹스텝"], ["sub", "🔁 서브리더 (대타)"], ["wait", "⏳ 대기 리더 (팀 배정 전)"], ["hold", "🧊 홀딩 (장기로 쉬는 중)"]];
function editDlg(r, kind) {
  if (!r && kind) r = { kind, grp: "" }; // + 서브리더·대기 리더 추가: 구분·요일 무관 미리 골라 둠
  const add = !r?.id, kl = KINDS.find(([k]) => k === (r?.kind ?? "leader"))[1].replace(/ \(.*/, "");
  const langs = LD.rows.some((x) => LDC.langOf(x.slot)); // 다른 언어 반이 있는 지점만 언어 칸
  const d = dlg(`<form method="dialog" class="ldform"><h2>${add ? `${kl} 추가` : `${kl} 고치기${isSub(r) ? " · ⬆️ 팀에 넣으려면 구분을 리더로" : ""}`}</h2>
    <label>구분<select name="kind">${KINDS.map(([k, l]) => `<option value="${k}" ${(r?.kind ?? "leader") === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
    ${langs ? `<label class="so">언어<select name="lang">${["", "일본어", "중국어", "스페인어", "한국어"].map((x) => `<option value="${x}" ${LDC.langOf(r?.slot) === x ? "selected" : ""}>${x || "영어 · 없음"}</option>`).join("")}</select></label>` : ""}
    <label>반 · 요일<select name="grp">${LDC.GRPS.map((g) => `<option ${r?.grp === g ? "selected" : ""}>${g}</option>`).join("")}<option value="" ${r && !r.grp ? "selected" : ""}>없음 (요일 무관 · 블로그스텝 등)</option></select></label>
    <label>시간대 · 업무<span class="slotpick"><select name="slotSel"></select><input name="slotOwn" placeholder="직접 입력 (예: 9PM · 블로그스텝)" maxlength="20" class="hidden"></span></label>
    ${F.map(([k, l]) => k === "start_day" ? `<label class="lo">${l}<input type="date" name="start_day" value="${LDC.parseDay(r?.start_day) ?? ""}"></label>`
      : `<label class="${SUBF.has(k) ? "" : "lo"}">${k === "note" ? "특이사항 · 비고" : l}<input name="${k}" value="${esc(r?.[k] ?? "")}" ${k === "name" ? "required" : ""}></label>`).join("")}
    ${rapOn() ? `<label>생년월일<input type="date" name="birth" value="${r?.name ? birthOf(r) ?? "" : ""}"></label><label>이전 횟수 <small class="mut">플래너 기록 전 참여</small><input type="number" name="att_base" min="0" max="5000" value="${r?.name ? cntOf(r).base : 0}"></label>` : ""}
    <label class="lo">리더교육<span><input type="checkbox" name="edu_done" ${r?.edu_done ? "checked" : ""}> 했음</span></label>
    <label class="lo">구해야 함 시작일<input type="date" name="need_since" value="${r?.need_since ?? ""}" title="누적일 계산 — 비우면 오늘부터"></label>
    <label class="lo">모집 경로<select name="source"><option value="">모름</option>${LDC.SOURCES.map((x) => `<option ${r?.source === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>
    <label class="lo">상태<select name="status"><option ${r?.status !== "구해야 함" ? "selected" : ""}>확정</option><option ${r?.status === "구해야 함" ? "selected" : ""}>구해야 함</option></select></label>
    <div class="row">${!add ? (r.end_day ? `<button type="button" class="btn ghost" id="ldBack" title="${md(r.end_day)} 그만둠 · ${esc(r.end_reason)}">↩️ 그만둠 취소</button>` : `<button type="button" class="btn ghost" id="ldEnd">👋 그만둠</button>`) + `<button type="button" class="btn ghost" id="ldDel" title="잘못 넣은 줄만 — 그만둔 리더는 👋 그만둠">🗑 지우기</button>` : ""}<span style="flex:1"></span><button type="button" class="btn ghost" value="cancel" id="ldX">취소</button><button class="btn">저장</button></div></form>`);
  const f = d.querySelector("form");
  d.querySelector("#ldX").onclick = () => d.close();
  // 시간대: 그 지점·반에서 이미 쓰는 칸 중 고르기 (처음이면 자주 쓰는 시간), 없으면 '직접 입력…'
  const subK = () => ["sub", "wait", "hold"].includes(f.kind.value);
  const fillSlots = (keep) => {
    const sk = subK(); d.querySelectorAll(".lo").forEach((x) => x.classList.toggle("hidden", sk)); d.querySelectorAll(".so").forEach((x) => x.classList.toggle("hidden", !sk));
    const used = sk ? LD.rows.filter((x) => isLeader(x) && x.slot && (!f.grp.value || x.grp === f.grp.value)).map((x) => LDC.timeKey(x.slot)) // 서브·대기: 언어 뺀 시간대 (언어는 따로 고름)
      : LD.rows.filter((x) => x.grp === f.grp.value && x.slot && (x.kind === "staff") === (f.kind.value === "staff")).map((x) => x.slot); // 리더·워킹스텝 따로
    if (sk && keep != null) keep = LDC.timeKey(keep);
    const opts = [...new Set(used.length ? used : f.grp.value ? ["오전", "11AM", "오후", "6PM", "7PM", "8PM", "저녁"] : [])].sort((a, b) => LDC.slotMin(a) - LDC.slotMin(b)); // 그 지점이 쓰는 칸만, 없으면 기본 목록
    const cur = keep ?? f.slotSel.value;
    f.slotSel.innerHTML = `<option value="">시간 미정</option>` + opts.map((o) => `<option ${o === cur ? "selected" : ""}>${esc(o)}</option>`).join("") + `<option value="__own">직접 입력…</option>`;
    if (cur && !opts.includes(cur)) { f.slotSel.value = "__own"; f.slotOwn.value = cur; }
    f.slotOwn.classList.toggle("hidden", f.slotSel.value !== "__own");
  };
  fillSlots(r?.slot ?? "");
  f.grp.onchange = f.kind.onchange = () => fillSlots();
  f.slotSel.onchange = () => { f.slotOwn.classList.toggle("hidden", f.slotSel.value !== "__own"); if (f.slotSel.value === "__own") f.slotOwn.focus(); };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f)); v.slot = v.slotSel === "__own" ? v.slotOwn.trim() : v.slotSel; delete v.slotSel; delete v.slotOwn; v.name = v.name.trim(); v.edu_done = f.edu_done.checked; v.need_since ||= null;
    if (subK()) v.slot = [v.lang, v.slot].filter(Boolean).join(" "); delete v.lang; // 서브·대기: 언어 + 시간대 = '일본어 오후'
    v.slot = v.slot.replace(/(\d)\s*(am|pm)/gi, (_, n, a) => n + a.toUpperCase()).trim(); // 11 am → 11AM ('일본어 11AM' 띄어쓰기는 그대로)
    if (v.kind === "leader" && isSub(r ?? {})) v.promote = false; // ⬆️ 메인 승격
    if (v.kind === "hold" && r?.kind !== "hold") Object.assign(v, { hold_day: today(), hold_prev: ["leader", "sub", "wait"].includes(r?.kind) ? r.kind : "" }); else if (v.kind !== "hold" && r?.hold_day) Object.assign(v, { hold_day: null, hold_prev: "" }); // 🧊
    const birth = v.birth, oldBirth = add ? "" : birthOf(r) ?? ""; delete v.birth; if (v.att_base !== undefined) v.att_base = +v.att_base || 0;
    const { data: sv, error } = !add ? await sb.from("leaders").update(v).eq("id", r.id).select("id, name, team_id").single() : await sb.from("leaders").insert({ ...v, team_id: LD.team }).select("id, name, team_id").single();
    if (fail(error)) return;
    if (v.att_base !== undefined && !add && v.att_base !== cntOf(r).base) { const { error: e2 } = await sb.from("leaders").update({ att_base: v.att_base }).eq("team_id", sv.team_id).eq("name", sv.name); if (fail(e2)) return; } // 같은 이름 줄도 같이
    if (birth !== undefined && (birth || "") !== oldBirth && fail(await saveBirth(sv, birth))) return;
    d.close(); toast(!add ? (v.kind === "leader" && isSub(r) ? "⬆️ 메인 리더로 올렸어요" : "고쳤어요") : "추가했어요"); LD.load();
  };
  d.querySelector("#ldEnd")?.addEventListener("click", () => endDlg(r));
  d.querySelector("#ldBack")?.addEventListener("click", async () => {
    const { error } = await sb.from("leaders").update({ end_day: null, end_reason: "", end_note: "" }).eq("id", r.id); if (fail(error)) return; d.close(); toast("다시 활동으로 바꿨어요"); LD.load();
  });
  d.querySelector("#ldDel")?.addEventListener("click", () => delRow(r, d));
}
// 🗑 줄 지우기 (보드 줄 🗑 · 고치기 창 공용)
async function delRow(r, d) {
  if (!confirm(`'${r.name}' 줄을 완전히 지울까요?\n잘못 넣은 줄만 지우세요. 그만둔 리더는 👋 그만둠으로 남겨야 근속·이탈 기록이 쌓여요.\n(출석·라포 기록도 같이 지워져요)`)) return;
  const auto = /^전산에서 자동 추가/.test(r.note ?? ""); // 🚫 전산이 넣은 줄(조교 등)을 지우면 다음 동기화에 다시 안 들어오게 (제안 마야·울산 #76)
  const { error } = await sb.from("leaders").delete().eq("id", r.id); if (fail(error)) return; d?.close();
  const skip = auto && !(await sb.from("leader_sync_skip").insert({ team_id: r.team_id, name: r.name ?? "", phone: r.phone ?? "", by_name: myName ?? "" })).error;
  toast(skip ? "줄을 지웠어요 — 전산에서 다시 안 넣어요" : "줄을 지웠어요"); LD.load();
}
// 👋 그만둠: 그만둔 날·이유 남김 (그날부터 표에서 빠지고 맨 아래 접힌 칸에 남음) + 그 자리 새로 구할 빈 줄
function endDlg(r) {
  const d = dlg(`<form method="dialog" class="ldform"><h2>👋 ${esc(r.name)} 그만둠</h2>
    <p class="mut" style="margin:0">지우지 않고 기록으로 남겨요 — 근속일·이탈 이유·어느 달에 많이 빠지는지 분석에 쓰여요</p>
    <label>그만둔 날<input type="date" name="end_day" value="${today()}" required></label>
    <label>이유<select name="end_reason" required><option value="">고르세요</option>${LDC.END_REASONS.map((x) => `<option>${x}</option>`).join("")}</select></label>
    <label>자세한 사유<textarea name="end_note" rows="3" maxlength="300" placeholder="예: 11월부터 회사 야근 많아짐 · 다음 학기 복귀 가능성 있음"></textarea></label>
    ${r.kind === "leader" ? `<label>빈 자리<span><input type="checkbox" name="seat" checked> 이 자리(${esc(r.grp)} ${esc(r.slot)}) 새 리더 구해야 함 줄 만들기</span></label>` : ""}
    <div class="row"><span style="flex:1"></span><button type="button" class="btn ghost" id="ldX">취소</button><button class="btn">그만둠 기록</button></div></form>`);
  const f = d.querySelector("form");
  d.querySelector("#ldX").onclick = () => d.close();
  f.onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await sb.from("leaders").update({ end_day: f.end_day.value, end_reason: f.end_reason.value, end_note: f.end_note.value.trim() }).eq("id", r.id); if (fail(error)) return;
    if (f.seat?.checked) { const { error: e2 } = await sb.from("leaders").insert({ team_id: r.team_id, kind: r.kind, grp: r.grp, slot: r.slot, level: r.level, seat: r.seat, name: VACANT, status: "구해야 함", note: `${r.name} 자리 (${md(f.end_day.value)} 그만둠)`, sort: r.sort + 0.001 });
      if (fail(e2)) return; }
    d.close(); toast("👋 표에서 뺐어요. 기록은 맨 아래 '그만둔 리더'에 남아요"); LD.load();
  };
}
// 🧊 홀딩: 장기로 쉬는 리더 (제안 은서 #41) · 그만둠과 달리 돌아올 사람 · 자리는 그대로 기억(grp·slot) → 그 자리 구할 빈 줄 선택
function holdDlg(r) {
  const d = dlg(`<form method="dialog" class="ldform"><h2>🧊 ${esc(r.name)} 홀딩</h2>
    <p class="mut" style="margin:0">표와 오늘·내일 칸에서 빠지고 홀딩 칸에 남아요. 출석·참여 횟수는 그대로예요. 돌아오면 ↩️ 를 누르세요.</p>
    <label>사유 · 돌아올 때 (특이사항에 남아요)<input name="note" maxlength="500" value="${esc(r.note)}" placeholder="예: 12월까지 야근, 1월에 복귀 희망"></label>
    ${r.kind === "leader" ? `<label>빈 자리<span><input type="checkbox" name="seat" checked> 이 자리(${esc(r.grp)} ${esc(r.slot)}) 새 리더 구해야 함 줄 만들기</span></label>` : ""}
    <div class="row"><span style="flex:1"></span><button type="button" class="btn ghost" id="ldX">취소</button><button class="btn">🧊 홀딩</button></div></form>`);
  const f = d.querySelector("form");
  d.querySelector("#ldX").onclick = () => d.close();
  f.onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await sb.from("leaders").update({ kind: "hold", hold_day: today(), hold_prev: r.kind, note: f.note.value.trim() }).eq("id", r.id); if (fail(error)) return;
    if (f.seat?.checked) { const { error: e2 } = await sb.from("leaders").insert({ team_id: r.team_id, kind: r.kind, grp: r.grp, slot: r.slot, level: r.level, seat: r.seat, name: VACANT, status: "구해야 함", note: `${r.name} 자리 (${md(today())} 홀딩)`, sort: r.sort + 0.001 });
      if (fail(e2)) return; }
    d.close(); toast("🧊 홀딩 칸으로 옮겼어요"); LD.load();
  };
}
// ↩️ 홀딩 끝: 원래 구분으로 · 그 자리에 빈 줄이 있으면 지울지 물음
async function holdBack(r) {
  const kind = r.hold_prev || (r.grp && r.slot ? "leader" : "sub"), vac = kind === "leader" && LD.rows.find((x) => x.status === "구해야 함" && x.name === VACANT && x.grp === r.grp && x.slot === r.slot && x.level === r.level);
  if (!confirm(`${r.name} 님을 다시 활동으로 바꿀까요?${kind === "leader" ? ` (${r.grp} ${r.slot})` : ""}`)) return;
  const { error } = await sb.from("leaders").update({ kind, hold_day: null, hold_prev: "" }).eq("id", r.id); if (fail(error)) return;
  if (vac && confirm(`${r.grp} ${r.slot} 빈자리 줄을 지울까요? (${r.name} 님이 그 자리로 돌아오면 확인)`)) { const { error: e2 } = await sb.from("leaders").delete().eq("id", vac.id); if (fail(e2)) return; }
  toast("다시 활동으로 바꿨어요"); LD.load();
}
// 📜 자격증 발급 기록 (발급일 고름) · 이미 발급했으면 취소
async function certDlg(r, g) {
  const done = certOf(r, g);
  if (done) { if (!confirm(`${r.name} ${g}급 자격증 체크(${md(done.issued_on)}${done.by_name ? ` · ${done.by_name}` : ""})을 취소할까요?`)) return;
    const { error } = await sb.from("leader_certs").delete().eq("leader_id", done.leader_id).eq("grade", g); if (fail(error)) return; LD.certs.delete(`${done.leader_id}:${g}`); return LD.render(); }
  const c = LDC.certs(cntOf(r).n).find((x) => x.grade === g);
  const d = dlg(`<form method="dialog" class="ldform"><h2>📜 ${esc(r.name)} ${g}급 자격증 취득</h2>
    <p class="mut" style="margin:0">참여 ${cntOf(r).n}회 · ${g}급 기준 ${c.need}회${c.ok ? "" : " — 기준 전이지만 이미 받았으면 체크해요"}</p>
    <label>취득일<input type="date" name="issued_on" value="${today()}" required></label>
    <div class="row"><span style="flex:1"></span><button type="button" class="btn ghost" id="ldX">취소</button><button class="btn">☑ 체크</button></div></form>`);
  const f = d.querySelector("form");
  d.querySelector("#ldX").onclick = () => d.close();
  f.onsubmit = async (e) => {
    e.preventDefault();
    const row = { leader_id: r.id, grade: g, issued_on: f.issued_on.value, by_name: myName ?? "" };
    const { error } = await sb.from("leader_certs").insert(row); if (fail(error)) return;
    LD.certs.set(`${r.id}:${g}`, row); d.close(); toast(`📜 ${r.name} ${g}급 체크했어요`); LD.render();
  };
}
const VACANT = "(구하는 중)"; // 빈 자리 줄 이름 → 확정 누르면 새 리더 이름 물어봄
// 🔀 팀 믹싱 메모 (지점·달마다 하나): 매니저·조교·대표가 같이 적음 — 시뮬레이터처럼 줄마다 쓴 사람 글자색(TB.color), 적는 중 글자는 비공개 채널 ldmix:<지점> 으로 실시간
// 0.15초 모아 전송(직전→지금 바뀐 줄만 받는 쪽에 적용) · 0.7초 뒤 저장(서버 최신 글 위에 내가 바꾼 줄만 얹음, SIMMERGE) · 12초마다 서버 글 다시 받아 맞춤(끊김 대비)
const ML = (t, who) => { const lines = String(t ?? "").split("\n"); return { lines, who: lines.map((_, i) => (Array.isArray(who) ? who[i] ?? "" : "")) }; };
async function mixLoad() {
  const month = statMonth(), m = LD.mix;
  if (m?.dirty && m.team === LD.team && m.month === month) return; // 적은 게 저장 전이면 그대로
  const { data } = await sb.from("leader_mix").select("body, who, by_name, updated_at").eq("team_id", LD.team).eq("month", month).maybeSingle();
  LD.mix = { team: LD.team, month, body: data?.body ?? "", who: data?.who ?? [], base: data?.body ?? "", sent: null, at: data?.updated_at ?? null, by: data?.by_name ?? "" };
  mixListen();
}
// 📋 오늘·내일 리더 사전 확인(보드 맨 위 chip): 연락해서 온다고 하면 ✅ (누가·몇 시) · 실제 출석 O/X 는 리더 리스트 출석 칸(전산 연동)
const hm = (t) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
// ⏰ 확인(✅)한 리더 이름 옆 짧은 표시 — '10분 지각' 등 (leader_confirm.note, 0074)
const LATE = ["5분 지각", "10분 지각", "15분 지각", "20분 지각", "30분 지각", "조퇴"];
const lateSel = (id, note) => `<select class="cflate" data-late="${id}" title="이름 옆 표시 (지각 등)"><option value="">⏰</option>${LATE.map((x) => `<option>${esc(x)}</option>`).join("")}<option value="__own">✏️ 직접 적기</option>${note ? `<option value="__clear">✕ 표시 지우기</option>` : ""}</select>`;
// 🔍 리더 찾기 (짧게 한 줄): 이름 일부·전화 뒷자리 → Enter/키보드 [검색], 또 누르면 다음 사람
const findHtml = () => `<div class="ldfind"><input id="ldFind" type="search" enterkeyhint="search" autocomplete="off" list="ldNames" placeholder="🔍 리더 찾기 · 이름 / 전화 뒷자리" value="${esc(LD.findQ ?? "")}">
  <datalist id="ldNames">${[...new Set(LD.rows.map((r) => r.name).filter((n) => n && n !== VACANT))].map((n) => `<option value="${esc(n)}">`).join("")}</datalist></div>`;
function mixHtml() { // 🔀 접었다 폈다 (기본 접힘 · 기기마다 기억)
  const m = LD.mix; if (!m) return "";
  const at = m.at && new Date(m.at), lines = m.body.split("\n").filter((l) => l.trim()).length;
  return `<details class="ldmix" ${LD.mixOpen ? "open" : ""}><summary><h3>🔀 팀 믹싱 <span class="mut">${ym(m.month)} · ${lines ? `${lines}줄` : "비어 있음"} · 매니저·조교 같이 · 실시간</span> <small id="mixWho">${at ? `${md(W.ymd(at))} ${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")} ${esc(m.by)} 저장` : "아직 없음"}</small></h3></summary>
    <div class="mixleg"></div><div class="mixw"><div class="tbbk" aria-hidden="true">${TB.bk(m.body, m.who)}</div><textarea id="ldMix" spellcheck="false" placeholder="팀 믹싱 계획을 같이 적어요 — 예: 월수 11AM 3팀 ↔ 화목 8PM 2팀 리더 교체 / 신규 리더 OO님 → 레벨1 반 …">${esc(m.body)}</textarea></div></details>`;
}
function mixPaint() {
  const m = LD.mix, v = V(), bk = v?.querySelector(".ldmix .tbbk"), leg = v?.querySelector(".ldmix .mixleg"); if (!bk) return;
  bk.innerHTML = TB.bk(m.body, m.who); bk.scrollTop = v.querySelector("#ldMix").scrollTop;
  const names = [...new Set(m.body.split("\n").map((l, i) => (l.trim() ? m.who[i] : "")))].filter((n) => n && n !== "대표");
  leg.innerHTML = names.map((n) => `<span style="color:${TB.color(n)}">● ${esc(n)}</span>`).join("");
}
const mixWho = (t) => { const el = document.getElementById("mixWho"); if (el) el.textContent = t; };
function mixSet(out) { // 받은 글을 칸에 — 적는 중이면 커서를 같은 줄에 둠
  const m = LD.mix, val = out.lines.join("\n"), el = document.getElementById("ldMix");
  m.body = val; m.who = out.who;
  if (el && el.value !== val) {
    if (el !== document.activeElement) el.value = val;
    else { const before = el.value.slice(0, el.selectionStart).split("\n"), line = before.length - 1, col = before.at(-1).length, cur = el.value.split("\n")[line];
      el.value = val; const nl = val.split("\n"); let i = nl.indexOf(cur); if (i < 0) i = Math.min(line, nl.length - 1);
      const off = nl.slice(0, i).reduce((a, x) => a + x.length + 1, 0) + Math.min(col, nl[i].length); el.setSelectionRange(off, off); }
  }
  mixPaint();
}
let mixChan = null, mixTopic = "";
function mixListen() {
  const t = `ldmix:${LD.team}`; if (mixTopic === t) return;
  if (mixChan) sb.removeChannel(mixChan); mixTopic = t;
  mixChan = sb.channel(t, { config: { private: true, broadcast: { self: false } } }).on("broadcast", { event: "mix" }, ({ payload: p }) => {
    const m = LD.mix; if (!m || p.month !== m.month || `ldmix:${m.team}` !== mixTopic) return;
    m.base = SIMMERGE.merge3(ML(p.from), ML(p.text), ML(m.base)).lines.join("\n");
    mixSet(SIMMERGE.merge3(ML(p.from), ML(p.text, p.who), ML(m.body, m.who)));
    mixWho(`✍️ ${p.by} 적는 중…`); clearTimeout(mixWho.t); mixWho.t = setTimeout(() => { const n = new Date(); mixWho(`${p.by} ${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")} 저장`); }, 2500);
  }).subscribe();
}
async function mixSave() {
  const m = LD.mix, { team, month } = m;
  const { data: sv, error: e1 } = await sb.from("leader_mix").select("body, who").eq("team_id", team).eq("month", month).maybeSingle(); if (fail(e1)) return;
  if (sv && sv.body !== m.base) mixSet(SIMMERGE.merge3(ML(m.base), ML(m.body, m.who), ML(sv.body, sv.who))); // 그 사이 남이 저장한 줄도 살림
  const body = m.body, row = { team_id: team, month, body, who: m.who, by_name: myName ?? "", updated_at: new Date().toISOString() };
  const { error } = await sb.from("leader_mix").upsert(row); if (fail(error)) return;
  m.base = body; m.at = row.updated_at; m.by = row.by_name; if (m.body === body) m.dirty = false;
  const n = new Date(); mixWho(`${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")} 저장됨`);
}
document.addEventListener("input", (e) => {
  if (e.target.id !== "ldMix" || !LD.mix) return;
  const m = LD.mix, el = e.target;
  m.who = TB.relines(m.body, el.value, m.who, myName ?? ""); m.body = el.value; m.dirty = true; mixPaint(); mixWho("적는 중…");
  clearTimeout(m.tSend); m.tSend = setTimeout(() => { mixChan?.send({ type: "broadcast", event: "mix", payload: { month: m.month, from: m.sent ?? m.base, text: m.body, who: m.who, by: myName ?? "" } }); m.sent = m.body; }, 150);
  clearTimeout(m.tSave); m.tSave = setTimeout(mixSave, 700);
});
document.addEventListener("scroll", (e) => { if (e.target?.id === "ldMix") e.target.previousElementSibling.scrollTop = e.target.scrollTop; }, true);
setInterval(async () => { // 🔁 실시간이 끊겨도 맞춤: 보드가 보이고, 안 적고 있을 때만
  const m = LD.mix; if (!m || m.dirty || !document.body.classList.contains("ldv") || document.hidden || document.activeElement?.id === "ldMix") return;
  const { data } = await sb.from("leader_mix").select("body, who, by_name, updated_at").eq("team_id", m.team).eq("month", m.month).maybeSingle();
  if (!data || data.body === m.body || LD.mix !== m || m.dirty) return;
  Object.assign(m, { base: data.body, at: data.updated_at, by: data.by_name }); mixSet(ML(data.body, data.who));
}, 12000);

// 🤖 AI 전략: 서버 함수 planner-leader-ai (Claude) 가 지점 리더 데이터를 읽고 그달 전략을 씀 · 지점·달마다 1개 저장, 다시 만들면 덮어씀
async function aiDlg(month = statMonth()) {
  const cur = LDC.monthStart(today()), tname = teams.find((t) => t.id === LD.team)?.name ?? (await sb.from("teams").select("name").eq("id", LD.team).maybeSingle()).data?.name ?? "우리 지점";
  const { data: list } = await sb.from("leader_ai").select("month, text, by_name, created_at").eq("team_id", LD.team).order("month", { ascending: false }).limit(24);
  const saved = new Map((list ?? []).map((x) => [x.month, x])), ms = [...new Set([cur, month, ...saved.keys()])].filter((m) => m <= cur).sort().reverse();
  if (month > cur) month = cur;
  const it = saved.get(month), fmt = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  const at = it && new Date(it.created_at);
  const d = dlg(`<div class="ldform ldai"><h2>🤖 ${esc(tname)} 리더 AI 전략</h2>
    <div class="row" style="margin:0;align-items:center"><select id="aiMonth">${ms.map((m) => `<option value="${m}" ${m === month ? "selected" : ""}>${m.slice(0, 4)}년 ${ym(m)}${saved.has(m) ? " ✓" : ""}</option>`).join("")}</select>
      <span class="mut" style="flex:1">${it ? `${at.getMonth() + 1}/${at.getDate()} ${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")} · ${esc(it.by_name)} 만듦` : "아직 없어요"}</span></div>
    <div class="aitext">${it ? fmt(it.text) : `<p class="mut">이 달 출석·라포·리더나잇·공석·그만둠 기록을 AI 가 읽고 <b>공석 채우기 · 신경 쓸 리더 · 핵심 리더 · 이번 달 체크리스트</b>를 써 줘요.<br>기록이 많을수록 정확해져요. 만드는 데 1분 정도 걸려요.</p>`}</div>
    <div class="row"><span class="mut" style="flex:1;font-size:12px">지점·달마다 하나 저장 · 다시 만들면 새 데이터로 덮어써요</span><button type="button" class="btn ghost" id="ldX">닫기</button><button type="button" class="btn" id="aiGo">${it ? "🔄 다시 만들기" : "✨ 전략 만들기"}</button></div></div>`);
  d.querySelector("#ldX").onclick = () => d.close();
  d.querySelector("#aiMonth").onchange = (e) => aiDlg(e.target.value);
  d.querySelector("#aiGo").onclick = async (e) => {
    if (it && !confirm(`${ym(month)} 전략을 지금 데이터로 다시 만들까요? (지금 것은 덮어써요)`)) return;
    const b = e.target; b.disabled = true; b.textContent = "🤖 만드는 중… (1분 정도)";
    const { error } = await sb.functions.invoke("planner-leader-ai", { body: { team: LD.team, month, force: !!it } });
    if (error) { let m = "전략을 만들지 못했어요"; try { m = (await error.context.json()).error || m; } catch {} b.disabled = false; b.textContent = it ? "🔄 다시 만들기" : "✨ 전략 만들기"; return toast(m); }
    aiDlg(month);
  };
}
function pasteDlg() {
  const d = dlg(`<div class="ldform"><h2>📋 구글시트에서 붙여넣기</h2>
    <p class="mut" style="margin:0">리더 시트에서 <b>구역 제목 줄부터</b>(예: ☀️ 오전 | 월수 11AM …) 리더 줄까지 드래그해 복사(⌘C) → 아래에 붙여넣기(⌘V). 여러 구역을 한 번에 넣어도 돼요. 이름 끝 숫자(예: 김주란4+)는 라포 ⭐로 바뀌어요.</p>
    <textarea id="ldTxt" rows="10" placeholder="여기에 붙여넣기"></textarea><div id="ldPrev" class="mut"></div>
    <div class="row"><span style="flex:1"></span><button type="button" class="btn ghost" id="ldX">취소</button><button class="btn" id="ldGo" disabled>추가</button></div></div>`);
  const t = d.querySelector("#ldTxt"), go = d.querySelector("#ldGo");
  let rows = [];
  t.oninput = () => {
    rows = LDC.parsePaste(t.value, LD.rows.map((x) => x.level ?? "")); go.disabled = !rows.length; go.textContent = `${rows.length}명 추가`;
    const by = {}; rows.forEach((r) => { const k = `${r.grp} ${r.slot}`; by[k] = (by[k] ?? 0) + 1; });
    d.querySelector("#ldPrev").textContent = rows.length ? `읽은 리더: ${Object.entries(by).map(([k, n]) => `${k} ${n}명`).join(" · ")}` : t.value.trim() ? "리더 줄을 못 찾았어요 — 구역 제목(월수 11AM 같은) 줄부터 같이 복사해 주세요" : "";
  };
  d.querySelector("#ldX").onclick = () => d.close();
  go.onclick = async () => {
    const base = Date.now() / 1000, by = myName ?? "";
    const { data: added, error } = await sb.from("leaders").insert(rows.map(({ att, ...r }, i) => ({ ...r, team_id: LD.team, sort: base + i, rapport_by: r.rapport ? by : "" }))).select("id, rapport");
    if (fail(error)) return;
    const rp = added.filter((x) => x.rapport).map((x) => ({ leader_id: x.id, month: LDC.monthStart(today()), rapport: x.rapport, rapport_by: by })); // 시트 별점 → 이번 달 라포
    if (rp.length && fail((await sb.from("leader_months").upsert(rp)).error)) return; d.close(); toast(`${rows.length}명 추가했어요`); LD.load();
  };
}
// 🏷 레벨 이름 한 번에 바꾸기: 이 지점만, 값이 같은 줄끼리 update (리더별 변경 이력에 남음)
async function renameDlg() {
  const { data, error } = await sb.from("leaders").select("level").eq("team_id", LD.team);
  if (fail(error)) return;
  const levels = data.map((x) => x.level ?? "");
  const d = dlg(`<div class="ldform"><h2>🏷 레벨 이름 바꾸기</h2>
    <p class="mut" style="margin:0">이 지점 리더의 레벨 이름을 한 번에 바꿔요. 다른 지점은 안 바뀌어요.</p>
    <label>바꿀 글자 <input id="ldRnF" placeholder="예: 패턴"></label><label>새 글자 <input id="ldRnT" placeholder="예: 레벨"></label>
    <div id="ldRnP" class="mut"></div>
    <div class="row"><span style="flex:1"></span><button type="button" class="btn ghost" id="ldX">취소</button><button class="btn" id="ldGo" disabled>바꾸기</button></div></div>`);
  const f = d.querySelector("#ldRnF"), t = d.querySelector("#ldRnT"), go = d.querySelector("#ldGo"), p = d.querySelector("#ldRnP");
  let list = [];
  f.oninput = t.oninput = () => {
    list = LDC.renames(levels, f.value, t.value);
    const n = list.reduce((a, x) => a + x.n, 0), bad = list.some((x) => !x.next || x.next.length > 40);
    go.disabled = !list.length || bad; go.textContent = n ? `${n}명 바꾸기` : "바꾸기";
    p.innerHTML = !f.value.trim() ? "" : !list.length ? "바뀌는 레벨이 없어요" : list.map((x) => `<div>${esc(x.old)} → <b>${esc(x.next || "(빈 칸)")}</b> · ${x.n}명${x.merge ? ` <b>⚠️ 이미 있는 '${esc(x.next)}'에 합쳐져요 (되돌리기 어려워요)</b>` : ""}</div>`).join("") + (bad ? "<div><b>레벨 이름이 비거나 40자를 넘으면 바꿀 수 없어요</b></div>" : "");
  };
  d.querySelector("#ldX").onclick = () => d.close();
  go.onclick = async () => {
    go.disabled = true;
    for (const x of list) if (fail((await sb.from("leaders").update({ level: x.next }).eq("team_id", LD.team).eq("level", x.old)).error)) { go.disabled = false; return LD.load(); }
    d.close(); toast(`${list.reduce((a, x) => a + x.n, 0)}명 레벨 이름을 바꿨어요`); LD.load();
  };
}

document.addEventListener("click", async (e) => {
  const v = V(); if (!v || !v.contains(e.target)) return;
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.flt) { LD.filter = LDC.toggleFilter(LD.filter, b.dataset.flt); try { localStorage.setItem("ld-filter", LD.filter); } catch {} return LD.render(); }
  if (b.dataset.mode) { LD.mode = b.dataset.mode; try { localStorage.setItem("ld-mode", LD.mode); } catch {} return LD.load(); }
  if (b.dataset.nav !== undefined) {
    const n = +b.dataset.nav;
    LD.anchor = !n ? today() : LDC.addMonths(LD.anchor, n);
    return LD.load();
  }
  if (b.dataset.tel) return showTel(b);
  if (b.id === "ldAdd") return editDlg(null);
  if (b.id === "ldAddSub") return editDlg(null, "sub");
  if (b.dataset.addk) return editDlg(null, b.dataset.addk); // 보드 🔁 서브리더 · ⏳ 대기 리더 + 추가
  if (b.dataset.view) { LD.view = b.dataset.view; try { localStorage.setItem("ld-view", LD.view); } catch {} return LD.render(); }
  if (b.dataset.page) { LD.page = b.dataset.page; try { localStorage.setItem("ld-page", LD.page); } catch {} return LD.render(); }
  if (b.dataset.dpg) { LD.day = b.dataset.dpg; return LD.render(); } // 요일 페이지 (월수·화목·토일)
  if (b.dataset.vac) { const r = LD.rows.find((x) => x.id === +b.dataset.vac); // 🔴 빈자리 칸에 들어갈 사람 이름 (조교 등) · 비우면 다시 빈자리
    const v = prompt("이 자리에 들어갈 사람 이름은요? (조교 등)\n비우고 확인하면 다시 빈자리로 보여요", r.name === VACANT ? "" : r.name); if (v === null) return;
    const name = v.trim().slice(0, 40) || VACANT; if (name === r.name) return;
    const { error } = await sb.from("leaders").update({ name }).eq("id", r.id); if (fail(error)) return; toast("저장했어요"); return LD.load(); }
  if (b.dataset.batt) { const id = +b.dataset.batt, d = b.dataset.day, r = LD.rows.find((x) => x.id === id), cur = LD.att.get(id)?.get(d) ?? "", cs = LD.subs.get(id)?.get(d) ?? "", nx = cur === "" ? "O" : cur === "O" ? "X" : ""; // ⭕ 보드 참·불참
    const { error } = await setAtt(id, d, nx, ""); if (fail(error)) return;
    nx ? LD.att.get(id)?.set(d, nx) : LD.att.get(id)?.delete(d); LD.subs.get(id)?.delete(d); LD.render(); // 다시 불러오는 동안 또 눌러도 맞게 바로 반영
    undoBar(`${md(d)} ${r.name}: ${attLabel(cur, cs)} → ${attLabel(nx, "")}`, () => setAtt(id, d, cur, cs)); return LD.load(); }
  if (b.dataset.sub) { // 🔁 오늘·내일 대타: 그날 출석 X + 대타 이름 (대타 해준 리더는 출석 인정) · 비우면 기록 지움
    const id = +b.dataset.sub, d = b.dataset.day, r = LD.rows.find((x) => x.id === id), cur = LD.subs.get(id)?.get(d) ?? "", st = LD.att.get(id)?.get(d) ?? "", k = `${id}:${d}`, need = LD.cfm.get(k)?.note === NEED || offOn(r, d);
    if (!cur && !need) { const { data, error } = await sb.from("leader_confirm").upsert({ leader_id: id, day: d, by_name: myName ?? "", at: new Date().toISOString(), note: NEED }).select().single(); if (fail(error)) return; LD.cfm.set(k, data); return LD.render(); }
    const v = prompt(`${md(d)}(${dw(d)}) ${r.name} 대신 들어갈 대타 이름은요?\n(비우고 확인하면 ${cur ? "대타를" : "'대타 필요' 표시를"} 지워요)`, cur); if (v === null) return;
    const s = v.trim().slice(0, 40);
    if (!s && !cur) { const { error } = await sb.from("leader_confirm").delete().match({ leader_id: id, day: d }); if (fail(error)) return; LD.cfm.delete(k); return LD.render(); }
    if (s === cur) return;
    const { error } = await setAtt(id, d, s ? "X" : "", s); if (fail(error)) return;
    undoBar(`${md(d)} ${r.name}: ${s ? `대타 ${s}` : "대타 지움"}`, () => setAtt(id, d, st, cur)); return LD.load(); }
  if (b.id === "ldPaste") return pasteDlg();
  if (b.id === "ldRename") return renameDlg();
  if (b.id === "ldAI") return aiDlg();
  if (b.dataset.goto) { // 현황표 → 보드의 그 줄 (지금 보기 필터·달에 없으면 알려 줌)
    const t = v.querySelector(`.ldblk tr[data-id="${b.dataset.goto}"]`); if (!t) return toast("지금 보기(필터·달)에는 없는 줄이에요 — 전체 · 오늘로 바꿔 보세요");
    t.scrollIntoView({ behavior: "smooth", block: "center" }); t.classList.add("flash"); return setTimeout(() => t.classList.remove("flash"), 1600); }
  if (b.dataset.cfm) { const id = +b.dataset.cfm, d = b.dataset.day, k = `${id}:${d}`, c = LD.cfm.get(k), on = c && c.note !== NEED; // 📋 오늘·내일 온다 확인 · 다시 누르면 취소 · 🆘 대타 필요였으면 온다로 바뀜
    const { data, error } = on ? await sb.from("leader_confirm").delete().match({ leader_id: id, day: d }) : await sb.from("leader_confirm").upsert({ leader_id: id, day: d, by_name: myName ?? "", at: new Date().toISOString(), note: "" }).select().single(); if (fail(error)) return;
    on ? LD.cfm.delete(k) : LD.cfm.set(k, data); return LD.render(); }
  if (b.dataset.jump) return v.querySelector(b.dataset.jump)?.scrollIntoView({ behavior: "smooth", block: "start" });
  if (b.dataset.msg || b.dataset.msgall) { // ✉️ 단체문자 체크: 칩 하나 또는 시간대 전체 · 다시 누르면 취소 
    const ids = (b.dataset.msg ?? b.dataset.msgall).split(",").map(Number), d = b.dataset.day, kind = b.dataset.k, off = ids.every((id) => msgOn(id, d, kind));
    const rows = ids.filter((id) => !msgOn(id, d, kind)).map((id) => ({ leader_id: id, day: d, kind, by_name: myName ?? "", at: new Date().toISOString() }));
    const { data, error } = off ? await sb.from("leader_msg").delete().eq("day", d).eq("kind", kind).in("leader_id", ids) : await sb.from("leader_msg").upsert(rows).select(); if (fail(error)) return;
    if (off) ids.forEach((id) => LD.msg.delete(`${id}:${d}:${kind}`)); else data.forEach((x) => LD.msg.set(`${x.leader_id}:${d}:${kind}`, x));
    return LD.render(); }
  const tr = b.closest("[data-id]"), r = tr && LD.rows.find((x) => x.id == tr.dataset.id); if (!r) return; // 줄(tr) 또는 보드 서브 칸(.sbc) — 서브 ✏️ (제안 은서 #70)
  const sm = statMonth();
  if (b.dataset.star) { // 그달 내 라포 · 같은 별 다시 누르면 지움 → 평균은 서버가 leader_months 에
    const n = +b.dataset.star === myRap(r, sm) ? null : +b.dataset.star, key = { leader_id: r.id, month: sm, user_id: me.id };
    const { error } = n ? await sb.from("leader_rapports").upsert({ ...key, name: myName ?? "", rapport: n, at: new Date().toISOString() }) : await sb.from("leader_rapports").delete().match(key); if (fail(error)) return;
    const [rp, mo] = await Promise.all([sb.from("leader_rapports").select("*").match({ leader_id: r.id, month: sm }).order("name"), sb.from("leader_months").select("*").match({ leader_id: r.id, month: sm }).maybeSingle()]);
    LD.raps.set(`${r.id}:${sm}`, rp.data ?? []); if (mo.data) LD.mon.set(`${r.id}:${sm}`, mo.data);
    if (sm >= LDC.monthStart(today())) Object.assign(r, { rapport: mo.data?.rapport ?? null, rapport_by: mo.data?.rapport_by ?? "" }); return LD.render(); }
  if (b.dataset.promote !== undefined) { const v = !r.promote; // ⭐ 서브리더 → 메인 승격 후보
    const { error } = await sb.from("leaders").update({ promote: v }).eq("id", r.id); if (fail(error)) return; r.promote = v; return LD.render(); }
  if (b.dataset.cert) return certDlg(r, +b.dataset.cert);
  if (b.dataset.cnt !== undefined) return cntDlg(r);
  if (b.dataset.edu !== undefined) { const v = !r.edu_done; // 🎓 리더교육 했는지
    const { error } = await sb.from("leaders").update({ edu_done: v }).eq("id", r.id); if (fail(error)) return; r.edu_done = v; return LD.render(); }
  if (b.dataset.hold !== undefined) return holdDlg(r);
  if (b.dataset.holdback !== undefined) return holdBack(r);
  if (b.dataset.end !== undefined) return endDlg(r);
  if (b.dataset.del !== undefined) return delRow(r);
  if (b.dataset.ldedit !== undefined) return editDlg(r);
  if (b.dataset.endback !== undefined) { if (!confirm(`${r.name} 그만둠(${md(r.end_day)} · ${r.end_reason || "이유 없음"})을 취소하고 다시 활동으로 바꿀까요?`)) return;
    const { error } = await sb.from("leaders").update({ end_day: null, end_reason: "", end_note: "" }).eq("id", r.id); if (fail(error)) return; toast("다시 활동으로 바꿨어요"); return LD.load(); }
  if (b.dataset.st !== undefined) { const s = r.status === "구해야 함" ? "확정" : "구해야 함", up = { status: s };
    if (s === "확정" && r.name === VACANT) { const n = prompt("새 리더 이름은요? (오늘이 첫 시작일로 들어가요)", ""); if (!n?.trim()) return; Object.assign(up, { name: n.trim(), start_day: today() }); } // 빈 자리 줄 → 새 리더
    const { data: nr, error } = await sb.from("leaders").update(up).eq("id", r.id).select("status, need_since, name, start_day").single(); if (fail(error)) return; Object.assign(r, nr); return LD.render(); } // need_since 는 서버가 정함
  if (b.dataset.att) { // O → X → X+대타 → 비움
    const d = b.dataset.att, m = LD.att.get(r.id), cur = m.get(d) ?? "", cs = LD.subs.get(r.id).get(d) ?? "";
    let nx = cur === "" ? "O" : cur === "O" ? "X" : "", sub = "";
    if (cur === "X" && !cs) { const v = prompt(`${md(d)}(${dw(d)}) ${r.name} 대신 누가 와줬나요? (대타 이름 — 그 리더는 출석으로 인정돼요)\n비우고 확인하면 기록을 지워요`, ""); if (v === null) return;
      if (v.trim()) { nx = "X"; sub = v.trim().slice(0, 40); } }
    const { error } = await setAtt(r.id, d, nx, sub);
    if (fail(error)) return;
    undoBar(`${md(d)} ${r.name}: ${attLabel(cur, cs)} → ${attLabel(nx, sub)}`, () => setAtt(r.id, d, cur, cs)); // ↩ 잘못 눌렀을 때 (신고 10-29 올리비아)
    return LD.load(); // 대타 인정은 다른 리더 줄에도 반영돼서 다시 불러옴
  }
  if (b.dataset.aw) { const k = `${r.id}:${b.dataset.aw}`, aw = LD.awards.get(k);
    if (aw) { if (!confirm(`${ym(b.dataset.aw)} 개근 혜택 기록을 지울까요? (${aw.by_name} · ${aw.note || "메모 없음"})`)) return;
      const { error } = await sb.from("leader_awards").delete().eq("leader_id", r.id).eq("month", b.dataset.aw); if (fail(error)) return; LD.awards.delete(k); return LD.render(); }
    const note = prompt(`${r.name} 리더 ${ym(b.dataset.aw)} 개근 🏆 — 어떤 혜택을 줬나요? (예: 커피 쿠폰)`, ""); if (note === null) return;
    const row = { leader_id: r.id, month: b.dataset.aw, note: note.trim(), by_name: myName ?? "" };
    const { error } = await sb.from("leader_awards").insert(row); if (fail(error)) return; LD.awards.set(k, row); toast("🎁 혜택 기록했어요"); return LD.render();
  }
});
// 🔄 전산 리더 출석 → 플래너 (매일 예약 작업이 전산 탭에서 모은 걸 넘겨줌, 대표 계정에서만)
// data = { branches: { DAEGUDSR: { r: [[이름, 전화], …], a: [[날짜, r번호, 'O'|'X', 전산 수업 이름], …] }, … } }
LD.syncJeonsan = async function (data) {
  const report = {};
  if (!teams.length) teams = (await sb.from("teams").select("*").order("sort")).data ?? [];
  for (const [code, b] of Object.entries(data.branches ?? {})) {
    if (b.error) { report[code] = "전산 오류: " + b.error; continue; }
    const team = teams.find((t) => t.name === LDC.JEONSAN[code]); if (!team) { report[code] = "플래너 지점 없음"; continue; }
    const { data: rows, error } = await sb.from("leaders").select("id, name, phone, grp, slot").eq("team_id", team.id); if (error) { report[code] = error.message; continue; }
    const first = (i) => b.a.find((x) => x[1] === i)?.[3] ?? "";
    const hit = b.r.map(([n, p], i) => LDC.matchJeonsan(n, p, rows, first(i))), up = new Map(), miss = new Set(), added = [];
    const skips = (await sb.from("leader_sync_skip").select("name, phone").eq("team_id", team.id)).data ?? [], skip = new Set(); // 🚫 매니저가 지운 자동 추가 줄(조교 등) — 표가 아직 없어도 동기화는 그대로
    // 플래너에 없는 전산 리더 → 자동 추가 (전산 수업 이름으로 반·시간대 칸 찾기). 이름 없는 리더('?')·막은 사람은 건너뜀
    for (const [i, [n, p]] of b.r.entries()) {
      if (hit[i] || !n || n === "?") continue;
      if (LDC.skipped(n, p, skips)) { skip.add(i); continue; }
      const course = first(i), { grp, slot } = LDC.courseSlot(course, rows);
      const { data: nl, error: e2 } = await sb.from("leaders").insert({ team_id: team.id, kind: "leader", grp, slot, name: n, phone: p, note: `전산에서 자동 추가 (${course || "수업 모름"})` }).select("id, name, phone, grp, slot").single();
      if (e2) { miss.add(n); continue; } hit[i] = nl; rows.push(nl); added.push(n);
    }
    for (const [d, i, st, course] of b.a) { if (d < LDC.SYNC_START) continue; if (!hit[i]) { if (!skip.has(i)) miss.add(b.r[i][0]); continue; }
      const l = LDC.matchJeonsan(b.r[i][0], b.r[i][1], rows, course) ?? hit[i]; // 같은 사람 여러 줄이면 그날 수업 반에 맞는 줄
      up.set(`${l.id}:${d}`, { leader_id: l.id, day: d, state: st, by_name: "전산", at: new Date().toISOString(), ...(st === "O" ? { sub: "" } : {}) }); }
    const list = [...up.values()], os = list.filter((x) => x.state === "O"), xs = list.filter((x) => x.state === "X"); // X 는 sub(대타) 안 건드림 — 열이 다르면 한 번에 못 보냄
    const errs = (await Promise.all([os, xs].filter((l) => l.length).map((l) => sb.from("leader_att").upsert(l)))).map((r) => r.error?.message).filter(Boolean);
    report[team.name] = errs.length ? errs.join(" / ") : { 반영: list.length, 새로추가: added, 못찾은리더: [...miss], 안넣음: [...skip].map((i) => b.r[i][0]) };
  }
  if (V() && document.body.classList.contains("ldv")) LD.load();
  return report;
};
// 예약 작업용: ① 1회용 표 받기(대표) → 전산 탭이 그 표로 전달함에 넣음 → ② 꺼내서 반영하고 지움
LD.syncTicket = async () => { const { data, error } = await sb.rpc("leader_sync_ticket"); if (error) throw error; return data; };
LD.syncInbox = async function (ticket) {
  const { data, error } = await sb.from("leader_sync_inbox").select("payload").eq("ticket", ticket).maybeSingle();
  if (error) return { error: error.message }; if (!data?.payload) return { error: "전달함이 비어 있어요 (전산 탭에서 못 넣음)" };
  if (data.payload.error) return { error: data.payload.error };
  const report = await LD.syncJeonsan(data.payload);
  await sb.from("leader_sync_inbox").delete().eq("ticket", ticket);
  return { 모은시각: data.payload.at, ...report };
};
document.addEventListener("click", (e) => { const c = e.target.closest(".ed1"); if (c && V()?.contains(c) && !e.target.closest("a")) cellEdit(e); }); // ✏️ 첫 시작일·특이사항·전화: 한 번 누르면 고침
document.addEventListener("dblclick", (e) => cellEdit(e));
// ⠿ 끌어서 순서 바꾸기 (PC): 같은 반·시간대 칸 안에서만. 숨은 줄(그만둔 리더 등)까지 그 칸 전체를 1,2,3… 으로 다시 매김
let drag = null;
const sameBlk = (a, b) => isLeader(a) && isLeader(b) && a.grp === b.grp && a.slot === b.slot;
const dropRow = (e) => { const tr = drag && V()?.contains(e.target) && e.target.closest?.("tr[data-id]"), r = tr && LD.rows.find((x) => x.id == tr.dataset.id); return r && sameBlk(r, drag) ? tr : null; };
document.addEventListener("dragstart", (e) => {
  const h = e.target.closest?.(".lddrag"); if (!h || !V()?.contains(h)) return;
  const tr = h.closest("tr[data-id]"); drag = LD.rows.find((x) => x.id == tr.dataset.id);
  e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(drag.id)); tr.classList.add("lddragging");
});
document.addEventListener("dragover", (e) => { const tr = dropRow(e); if (!tr) return; e.preventDefault(); V().querySelectorAll(".ldover").forEach((x) => x.classList.remove("ldover")); if (tr.dataset.id != drag.id) tr.classList.add("ldover"); });
document.addEventListener("drop", async (e) => {
  const tr = dropRow(e); if (!tr) return; e.preventDefault();
  const from = drag, list = LD.rows.filter((x) => sameBlk(x, from)), a = list.indexOf(from), b = list.findIndex((x) => x.id == tr.dataset.id); drag = null;
  if (a < 0 || b < 0 || a === b) return;
  list.splice(b, 0, ...list.splice(a, 1));
  list.forEach((x, i) => (x.sort = i + 1)); LD.rows.sort((x, y) => x.sort - y.sort || x.id - y.id); LD.render();
  const res = await Promise.all(list.map((x, i) => sb.from("leaders").update({ sort: i + 1 }).eq("id", x.id)));
  if (!res.some((r) => fail(r.error))) toast("순서를 바꿨어요"); LD.load();
});
document.addEventListener("dragend", () => { drag = null; V()?.querySelectorAll(".lddragging,.ldover").forEach((x) => x.classList.remove("lddragging", "ldover")); });
function cellEdit(e) {
  const v = V(); if (!v || !v.contains(e.target)) return;
  const c = e.target.closest("[data-f]"), tr = c?.closest("[data-id]"), r = tr && LD.rows.find((x) => x.id == tr.dataset.id); if (!r || c.querySelector("input")) return;
  const f = c.dataset.f, inp = document.createElement("input");
  inp.className = "ldin"; if (f === "start_day" || f === "need_since" || f === "birth") inp.type = "date"; inp.value = f === "birth" ? birthOf(r) ?? "" : f === "start_day" ? LDC.parseDay(r[f]) ?? "" : f === "name" && r.name === VACANT ? "" : r[f] ?? ""; inp.placeholder = { name: "이름", phone: "010-0000-0000", start_day: "2026-10-26", note: "특이사항", slot: "시간대·업무", level: "레벨", seat: "자리", avail: "예) 화목 저녁 · 주말 오전" }[f] ?? "";
  c.replaceChildren(inp); inp.focus(); inp.select();
  let done = false;
  const save = async () => {
    if (done) return; done = true; const val = inp.value.trim() || (f === "name" && r.status === "구해야 함" ? VACANT : ""); // 빨간 줄 이름을 비우면 다시 빈자리 (이름만으론 확정 안 됨, 오늘·내일 칸과 같음)
    if (f === "birth") { if (val !== (birthOf(r) ?? "") && !fail(await saveBirth(r, val))) toast("저장했어요"); return LD.render(); }
    if (val === (r[f] ?? "") || (f === "name" && !val)) return LD.render();
    const { data: nr, error } = await sb.from("leaders").update({ [f]: f === "need_since" ? val || null : val }).eq("id", r.id).select(f).single(); if (fail(error)) return LD.render(); // 구해야 함 시작일 비우면 서버가 오늘로
    r[f] = nr[f]; toast("저장했어요"); LD.render();
  };
  inp.onkeydown = (k) => { if (k.key === "Enter" && !k.isComposing) { k.preventDefault(); save(); } if (k.key === "Escape") { done = true; LD.render(); } };
  inp.onblur = save;
}
// 🔍 리더 찾기: 이름 일부·전화 뒷자리 → 보드에서 그 줄로 이동·깜빡 (Enter 또 누르면 다음 사람) · 지금 보기에 없으면 어디 있는지 알려 줌
function findLeader(q) {
  const n = (x) => String(x ?? "").replace(/\s/g, "").toLowerCase(), k = n(q), dg = q.replace(/\D/g, "");
  if (!k) return;
  const hit = LD.rows.filter((r) => r.name !== VACANT && (n(r.name).includes(k) || (dg.length >= 4 && String(r.phone ?? "").replace(/\D/g, "").includes(dg))));
  if (!hit.length) return toast(`'${q}' 리더가 없어요`);
  const look = () => hit.map((r) => V().querySelector(`.ldblk [data-id="${r.id}"]`)).filter(Boolean);
  let trs = look();
  if (!trs.length && !listOn()) { const g = hit.find((r) => LDC.GRPS.includes(r.grp))?.grp; // 보드: 다른 요일 페이지에 있으면 그 페이지로
    if (g && g !== LD.day) { LD.day = g; LD.render(); document.getElementById("ldFind").value = q; trs = look(); } }
  if (!trs.length) { const r = hit[0]; return toast(`${r.name}: ${r.end_day ? `${md(r.end_day)} 그만둔 리더 — 그 달로 가 보세요` : "지금 보기(필터·달)에는 없어요 — 전체 · 오늘로 바꿔 보세요"}`); }
  LD.findI = LD.findQ === q ? (LD.findI + 1) % trs.length : 0; LD.findQ = q;
  const t = trs[LD.findI]; t.closest("details")?.setAttribute("open", ""); t.scrollIntoView({ behavior: "smooth", block: "center" }); t.classList.add("flash"); setTimeout(() => t.classList.remove("flash"), 1600);
  if (trs.length > 1) toast(`${LD.findI + 1}/${trs.length}번째 — Enter 누르면 다음`);
}
document.addEventListener("keydown", (e) => { if (e.target.id === "ldFind" && e.key === "Enter" && !e.isComposing) { e.preventDefault(); findLeader(e.target.value.trim()); } });
document.addEventListener("search", (e) => { if (e.target.id === "ldFind") findLeader(e.target.value.trim()); }, true); // 폰 키보드 [검색]: 한글 조합 중 Enter 는 위에서 걸러지므로 여기서 (keydown 이 막은 경우엔 안 옴)
document.addEventListener("toggle", (e) => { if (e.target.classList?.contains("ldneedtb")) LD.needOpen = e.target.open; }, true);
document.addEventListener("toggle", (e) => { if (!e.target.classList?.contains("ldmix")) return; LD.mixOpen = e.target.open; try { localStorage.setItem("ld-mix", LD.mixOpen ? "1" : "0"); } catch {} }, true); // 🔀 팀 믹싱 접힘 기억 (기기마다) // 🔴 구해야 함 현황 접힘 기억 (toggle 은 안 퍼져서 capture)
document.addEventListener("change", (e) => { if (e.target.id === "ldFind" && LD.rows.some((r) => r.name === e.target.value)) findLeader(e.target.value); }); // 자동완성 목록에서 고르면 바로
document.addEventListener("toggle", (e) => { if (e.target.id !== "ldCert") return; LD.certOpen = e.target.open; const t = e.target.querySelector("summary .mut"); if (t) t.textContent = t.textContent.replace(/눌러서 \S+$/, `눌러서 ${LD.certOpen ? "접기" : "펼치기"}`); }, true); // toggle 은 버블 안 됨 → capture
document.addEventListener("contextmenu", (e) => {
  const v = V(); if (!v || !v.contains(e.target) || e.target.closest("input")) return;
  const tr = e.target.closest("tr[data-id]"), r = tr && LD.rows.find((x) => x.id == tr.dataset.id); if (!r) return;
  e.preventDefault(); editDlg(r);
});
document.addEventListener("change", async (e) => { // ⏰ 오늘 리더 확인: 이름 옆 표시
  const id = e.target.dataset?.late; if (!id) return;
  let note = e.target.value === "__clear" ? "" : e.target.value; if (!e.target.value) return;
  if (note === "__own") { note = (prompt("이름 옆에 붙일 표시 (30자까지, 예: 10분 지각 · 교재 안 가져옴)", LD.cfm.get(`${id}:${today()}`)?.note || "") ?? null); if (note === null) return LD.render(); note = note.trim().slice(0, 30); }
  const { data, error } = await sb.from("leader_confirm").update({ note }).match({ leader_id: +id, day: today() }).select().single(); if (fail(error)) return LD.render();
  LD.cfm.set(`${id}:${today()}`, data); LD.render(); toast(note ? `표시했어요: ${note}` : "표시를 지웠어요");
});
document.addEventListener("change", async (e) => {
  const id = e.target.dataset?.nn; if (!id) return; // 🔴 현황표 팀 특이사항 (칸에서 나가면 저장)
  const r = LD.rows.find((x) => x.id == id), val = e.target.value.trim();
  const { error } = await sb.from("leaders").update({ need_note: val }).eq("id", id); if (fail(error)) return; if (r) r.need_note = val; toast("팀 특이사항 저장했어요");
});
document.addEventListener("change", (e) => { if (e.target.id === "ldTeam") { LD.team = +e.target.value; try { localStorage.setItem("ld-team", LD.team); } catch {} LD.load(); } });
})();

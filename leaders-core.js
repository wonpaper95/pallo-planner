// 🧑‍🏫 리더 현황 보드 계산 (브라우저·node 테스트 공용): 수업 날짜, 달마다 결석·개근, 구글시트 붙여넣기 해석
(() => {
const D = typeof module !== "undefined" ? require("./week.js") : W; // week.js 의 W (전역 const 라 window.W 아님)
const LDC = {
  GRPS: ["월수", "화목", "토일"],
  DAYS: { 월수: [1, 3], 화목: [2, 4], 토일: [6, 0] },
  ABSENT_LIMIT: 3, // 한 달에 3번 이상 빠지면 🚨 재관리
  // from~to(포함) 사이 그 반 수업 날짜
  sessions(grp, from, to) {
    const out = [], days = LDC.DAYS[grp] ?? [];
    for (let d = from; d <= to; d = D.add(d, 1)) if (days.includes(D.parse(d).getDay())) out.push(d);
    return out;
  },
  monthStart: (d) => d.slice(0, 8) + "01",
  monthEnd(d) { const p = D.parse(LDC.monthStart(d)); p.setMonth(p.getMonth() + 1); p.setDate(0); return D.ymd(p); },
  addMonths(d, n) { const p = D.parse(LDC.monthStart(d)); p.setMonth(p.getMonth() + n); return D.ymd(p); },
  // 그달 성적. att: Map(day → 'O'|'X'). 지난 수업만 셈 (오늘은 체크했을 때만)
  // cover = 그달 다른 리더 대신 와준(대타) 횟수 → 결석을 그만큼 메움 (시트 규칙: 빠지면 다른 시간대 대타 와줘야 함)
  monthStat(grp, month, att, today, cover = 0) {
    const all = LDC.sessions(grp, LDC.monthStart(month), LDC.monthEnd(month)), past = all.filter((d) => d < today || (d === today && att.has(d))); // 오늘 수업은 체크해야 셈
    const o = past.filter((d) => att.get(d) === "O").length, x = past.filter((d) => att.get(d) === "X").length;
    const made = Math.min(cover, x), ended = LDC.monthEnd(month) < today, perfect = past.length > 0 && o + made === past.length;
    return { total: all.length, past: past.length, o, x, blank: past.length - o - x, cover, net: x - made,
      recheck: x - made >= LDC.ABSENT_LIMIT, award: perfect && ended, onTrack: perfect && !ended };
  },
  // 시트 출석 칸 → { state, sub }. 'X / 소희'·'소희' = 빠짐 + 대타 소희
  attOf(v) {
    v = String(v ?? "").trim(); if (!v) return null;
    return /^o$/i.test(v) ? { state: "O", sub: "" } : { state: "X", sub: v.replace(/^[xo]\s*\/?\s*/i, "").replace(/\s+/g, " ").trim().slice(0, 40) };
  },
  // 대타 이름 → 그 지점 리더 한 명 (못 찾거나 여러 명이면 null). '지우랑' → 지우, '김정화(목)' 같은 이름도
  matchSub(sub, rows) {
    const n = (x) => String(x).replace(/\(.*?\)|\s/g, ""), s = n(sub).replace(/(이랑|랑|님|리더)$/, "");
    if (s.length < 2) return null;
    const same = rows.filter((r) => n(r.name).split("/").some((p) => p === s)); if (same.length === 1) return same[0]; // 이름이 딱 맞으면 우선 ('민지' vs '민지2')
    const hit = rows.filter((r) => n(r.name).split("/").some((p) => p.includes(s)));
    return hit.length === 1 ? hit[0] : null;
  },
  // 이름 끝 숫자(예: '김주란4+', '백지훈 3+')는 시트에서 쓰던 라포 → 별점으로
  splitName(raw) {
    const m = String(raw ?? "").trim().match(/^(.*?)\s*([1-5])\s*[+-]?\s*$/);
    return m && m[1] ? { name: m[1].trim(), rapport: +m[2] } : { name: String(raw ?? "").trim(), rapport: null };
  },
  // 구글시트에서 복사한 줄(탭 구분) → 리더 목록. 시간대 칸이 비면 위(구역 제목·이전 줄) 것을 이어 씀
  // known: 이 지점 지금 레벨 값. 지점이 패턴 없이 레벨N 만 쓰면 시트의 패턴N 도 레벨N 으로 받음 (지점마다 다름, 울산은 패턴 유지 11-03)
  parsePaste(text, known = []) {
    const toLv = known.some((x) => /레벨\d/.test(x)) && !known.some((x) => /패턴/.test(x));
    const rows = [], cur = { grp: "", slot: "" };
    const grpOf = (s) => (s.match(/월수|화목|토일/) ?? [s.includes("주말") ? "토일" : ""])[0];
    const slotOf = (s) => (s.match(/\d{1,2}(:\d{2})?\s*(AM|PM)/i) ?? [""])[0].replace(/\s+/g, "").toUpperCase();
    // 시간대: 11AM 같은 시각, 없으면 남은 말('주말 오후 15팀' → 오후, '대기', '중국어 스터디')
    const label = (s) => slotOf(s) || s.replace(/월수|화목|토일|주말|총|\d+\s*팀|[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim().slice(0, 20);
    for (const line of String(text).split(/\r?\n/)) {
      const c = line.split("\t").map((x) => x.trim());
      if (!c.some(Boolean)) continue;
      if (c[0].startsWith("시간대/업무")) { cur.staff = true; continue; } // 워킹스텝 시트 머리줄 → 아래는 스텝
      if (cur.staff) { if (!c[0] && !c[1]) continue; const st = LDC.splitName(c[1] || "(미정)");
        rows.push({ kind: "staff", grp: grpOf(c[0]), slot: label(c[0]), level: "", seat: "", name: st.name, rapport: st.rapport,
          status: /구해야/.test(c[2] + c[1]) ? "구해야 함" : "확정", start_day: c[3] ?? "", phone: c[4] ?? "", note: c[5] ?? "", edu: "", memo: "", att: [] });
        continue; }
      if (c[0].includes("|")) { const h = c[0].split("|")[1] ?? ""; cur.grp = grpOf(h) || cur.grp; cur.slot = label(h); } // 구역 제목 줄 (☀️ 오전 | 월수 11AM 9팀 | …)
      else if (grpOf(c[0])) { cur.grp = grpOf(c[0]); cur.slot = label(c[0]); } // 시간대 칸 ('월수 11AM', '주말 오전')
      if (c.length < 5 || c[3] === "리더" || c[1] === "레벨" || (!c[1] && !c[3])) continue; // 제목·머리줄·빈 줄
      if (!cur.grp) continue;
      const { name, rapport } = LDC.splitName(c[3] || "구해야됨");
      rows.push({ kind: "leader", grp: cur.grp, slot: cur.slot, level: toLv ? (c[1] ?? "").replace(/패턴/g, "레벨") : c[1] ?? "", seat: c[2] ?? "", name, rapport,
        status: /구해야/.test(c[4] + c[3]) ? "구해야 함" : "확정", start_day: c[5] ?? "", phone: c[6] ?? "", note: c[7] ?? "",
        edu: [c[18], c[19]].filter(Boolean).join(" · "), memo: c[20] ?? "", att: c.slice(8, 18) }); // att: 1주①~5주② 칸 그대로 (저장 땐 뺌)
    }
    return rows;
  },
  // 🔄 전산 리더 출석 연동: 전산 지점 코드 ↔ 플래너 지점, 이 날부터 전산 값이 우선 (그 전은 시트에서 옮긴 기록 유지)
  JEONSAN: { DAEGUDSR: "대구영어점", DAEGUJPCH: "대구일중점", ULSAN: "울산점" },
  SYNC_START: "2026-10-27",
  phoneTxt: (p) => String(p ?? "").trim().replace(/^(\d{3})(\d{4})(\d{4})$/, "$1-$2-$3"), // 보이는 모양만: 01012345678 → 010-1234-5678, 다른 모양은 적힌 그대로
  // 전산 리더(이름·전화) → 플래너 리더: 전화 뒤 8자리 → 이름 정확히 → 이름 들어간 사람 한 명.
  // 같은 사람이 여러 줄(여러 시간대)이면 전산 수업과 반·시간대가 맞는 줄
  matchJeonsan(name, phone, rows, course = "") {
    const p8 = String(phone ?? "").replace(/\D/g, "").slice(-8), n = (x) => String(x).replace(/\(.*?\)|\s/g, "");
    const pick = (h) => { if (h.length < 2) return h[0] ?? null; const { grp, slot } = LDC.courseSlot(course, h); return h.find((r) => r.grp === grp && r.slot === slot) ?? h.find((r) => r.grp === grp) ?? h[0]; };
    if (p8.length === 8) { const h = rows.filter((r) => String(r.phone ?? "").replace(/\D/g, "").includes(p8)); if (h.length) return pick(h); }
    const e = rows.filter((r) => n(r.name).split("/").includes(n(name))); if (e.length) return pick(e);
    return LDC.matchSub(name, rows);
  },
  // 🚫 전산 자동 추가 막은 사람인지 (제안 마야·울산 #76): 전화 뒤 8자리가 같거나, 전화가 없으면 이름이 정확히 같을 때만 (비슷한 이름은 안 막음)
  skipped(name, phone, skips) {
    const p8 = (x) => String(x ?? "").replace(/\D/g, "").slice(-8), n = (x) => String(x ?? "").replace(/\(.*?\)|\s/g, "");
    return skips.some((s) => (p8(phone).length === 8 && p8(s.phone).length === 8 ? p8(phone) === p8(s.phone) : !!n(name) && n(name) === n(s.name)));
  },
  // 보기 필터 (3지점 공통): 평일 오전 = 월수·화목 12시 전, 평일 오후 = 12시부터(저녁 포함), 주말 = 토일
  FILTERS: [["all", "전체"], ["am", "평일 오전"], ["pm", "평일 오후"], ["we", "주말"], ["mw", "월·수"], ["tt", "화·목"]],
  // 두 개 같이 고르기 (제안 세연 #50): 'pm+mw' = 평일 오후 그리고 월수. 시간(오전·오후) 하나 + 요일(월수·화목·주말) 하나, 같은 줄은 바꿔 끼움, 다시 누르면 끔
  passFilter(r, f) {
    if (!f || f === "all") return true;
    const wd = r.grp === "월수" || r.grp === "화목", t = LDC.slotMin(r.slot);
    return f.split("+").every((f) => f === "am" ? wd && t < 720 : f === "pm" ? wd && t >= 720 && t < 9999 : f === "we" ? r.grp === "토일" : f === "mw" ? r.grp === "월수" : f === "tt" ? r.grp === "화목" : true);
  },
  toggleFilter(cur, k) {
    if (k === "all") return "all";
    const on = (cur || "all").split("+").filter((x) => x !== "all"), grp = (x) => ["am", "pm"].includes(x) ? "t" : "d";
    const next = on.includes(k) ? on.filter((x) => x !== k) : [...on.filter((x) => grp(x) !== grp(k) && !(k === "we" && grp(x) === "t") && !(x === "we" && grp(k) === "t")), k];
    return LDC.FILTERS.map(([x]) => x).filter((x) => next.includes(x)).join("+") || "all";
  },
  // 첫 시작일 글자 → 'YYYY-MM-DD' (시트마다 형식이 다름: 2026-05-04 · 2025. 8. 6 · 26/3/4 · 20261026 · 260504). 못 읽으면 null
  parseDay(v) {
    const t = String(v ?? "").trim(); let m, y, mo, d;
    if ((m = t.match(/^(\d{4})\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})/))) [, y, mo, d] = m;
    else if ((m = t.match(/^(\d{2})\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})$/))) [, y, mo, d] = ["", "20" + m[1], m[2], m[3]];
    else if ((m = t.match(/^(\d{4})(\d{2})(\d{2})$/))) [, y, mo, d] = m;
    else if ((m = t.match(/^(\d{2})(\d{2})(\d{2})$/))) [, y, mo, d] = ["", "20" + m[1], m[2], m[3]];
    else return null;
    if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31) return null;
    return `${y}-${String(+mo).padStart(2, "0")}-${String(+d).padStart(2, "0")}`;
  },
  // 🎨 시간대 묶음 (구해야 함 현황표 색 구분): 평일 오전 < 12시 · 오후 12~18시 · 저녁 18시~ · 주말 · 기타(반 없음·시간 미정)
  BANDS: [["am", "평일 오전"], ["pm", "평일 오후"], ["ev", "평일 저녁"], ["we", "주말"], ["etc", "기타"]],
  band(r) {
    if (r.grp === "토일") return "we";
    const t = LDC.slotMin(r.slot);
    return !r.grp || t >= 9999 ? "etc" : t < 720 ? "am" : t < 1080 ? "pm" : "ev";
  },
  // 📊 기록용 고르기 칸 (DB check 와 같게)
  END_REASONS: ["취업·이직", "이사", "학업·시험", "건강", "개인 사정", "불만·갈등", "연락 두절", "기타"],
  SOURCES: ["회원 전환", "지인 추천", "알바몬", "인스타", "당근", "기타"],
  // 그 기간(from~to)에 활동한 리더인가: 시작일이 기간 끝 전 · 그만둔 날이 기간 시작 뒤 (시작일 모르면 있는 걸로)
  // 👋 그만둔 날이 지났거나 오늘 → 표 본문 말고 접힌 칸으로. upto = 보는 기간 끝 (그 뒤에 그만둔 사람은 그 기간엔 아직 활동 중)
  goneBy(r, today, upto = today) {
    return !!r.end_day && r.end_day <= today && r.end_day <= upto;
  },
  // 📅 보는 기간이 지금·앞으로면 첫 시작일이 아직 안 온 리더도 보이게 (마야 신고: 12-01 시작 리더를 넣었는데 11월 보드에서 사라짐). 지난 기간은 그대로
  showTo: (to, today) => (to >= today ? "9999-12-31" : to),
  activeIn(r, from, to) {
    const s = LDC.parseDay(r.start_day);
    return (!s || s <= to) && (!r.end_day || r.end_day >= from);
  },
  // 첫 시작일부터 며칠 지났나: D+30 · 오늘이면 D-day · 앞으로면 D-3
  dPlus(start, today) {
    const s = LDC.parseDay(start); if (!s) return "";
    const n = Math.round((D.parse(today) - D.parse(s)) / 864e5);
    return n > 0 ? `D+${n}` : n === 0 ? "D-day" : `D${n}`;
  },
  // 첫 시작일부터 꽉 찬 개월 수 (기간별 보기). 시작일 못 읽으면 null, 앞으로 시작하면 음수
  monthsSince(start, today) {
    const s = LDC.parseDay(start); if (!s) return null;
    const [y, m, d] = s.split("-").map(Number), [Y, M, DD] = today.split("-").map(Number);
    return (Y - y) * 12 + M - m - (DD < d ? 1 : 0);
  },
  // 📜 자격증: 참여 2급 48회 · 1급 96회. left = 앞으로 몇 회. 시작일은 판단에 안 씀
  CERTS: [[2, 48], [1, 96]],
  certs: (n) => LDC.CERTS.map(([grade, need]) => ({ grade, need, ok: n >= need, left: Math.max(0, need - n) })),
  // 🔢 참여 횟수 (이름별 — 같은 사람이 여러 줄이면 합침): 이전 횟수 + 출석 O + 대타 해준 날. 그날 이미 O 면 대타는 안 더함(전산 O·대타 이름 이중 집계 방지)
  // agg = leader_att_counts 뷰 [{ leader_id, state, sub, days }]
  counts(rows, agg) {
    const by = new Map(), nameOf = new Map(rows.map((r) => [r.id, r.name])), uniq = [...new Map(rows.map((r) => [r.name, r])).values()]; // matchSub 은 같은 이름이 두 줄이면 못 찾으므로 이름당 한 줄로
    const get = (name) => by.get(name) ?? by.set(name, { base: 0, o: 0, days: new Set(), sub: new Set(), n: 0 }).get(name);
    rows.forEach((r) => { const p = get(r.name); p.base = Math.max(p.base, r.att_base || 0); });
    agg.filter((a) => a.state === "O" && nameOf.has(a.leader_id)).forEach((a) => { const p = get(nameOf.get(a.leader_id)); p.o += a.days.length; a.days.forEach((d) => p.days.add(d)); });
    agg.filter((a) => a.sub).forEach((a) => { const who = LDC.matchSub(a.sub, uniq); if (who) a.days.forEach((d) => { if (!get(who.name).days.has(d)) get(who.name).sub.add(d); }); });
    by.forEach((p) => { p.n = p.base + p.o + p.sub.size; });
    return by;
  },
  // 시간대 정렬용 (11AM < 6PM < 8PM, 오전 < 오후, 대기·스터디는 맨 뒤)
  slotMin(s) {
    s = String(s ?? ""); const m = s.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i), lang = s.includes("중국어") ? 1 : 0; // 같은 시간이면 일본어 → 중국어
    if (m) return ((+m[1] % 12) + (/pm/i.test(m[3]) ? 12 : 0)) * 60 + (+m[2] || 0) + lang;
    const pm = s.match(/오후\s*(\d{1,2})/); if (pm) return ((+pm[1] % 12) + 12) * 60 + lang;
    return (s.includes("오전") ? 600 : s.includes("오후") ? 840 : s.includes("저녁") ? 1140 : 9999) + lang; // 대기·스터디는 맨 뒤
  },
  // 📌 보드 칸 = 시간 + 언어 (11AM EN · 11AM JP, 제안 마야 #46). 언어를 안 적은 칸은 영어
  langOf: (s) => (String(s ?? "").match(/일본어|중국어|스페인어|한국어/) ?? [""])[0],
  timeKey: (s) => String(s ?? "").replace(/영어|일본어|중국어|스페인어|한국어/g, "").replace(/\s+/g, " ").trim(),
  LANG_CODE: { "": "EN", 일본어: "JP", 중국어: "CH", 스페인어: "SP", 한국어: "KOR" }, // 한국어 = 코리안클래스 (제안 마야 #82)
  langCode: (s) => LDC.LANG_CODE[LDC.langOf(s)],
  // 한 반의 리더 rows → 칸 목록 (시간순, 같은 시간은 EN·JP·CH·SP 순). '오전'·'오후'·'저녁'은 그 때의 시각 칸이 하나뿐이면 그 시각으로 합침 ('오전'+'일본어 11AM' → 11AM EN·11AM JP)
  // times: 이 칸의 시간 이름들, lang: 언어. 시간이 아닌 칸('대기' 등)은 언어를 적었을 때만 표시
  boardCells(rows) {
    const band = (t) => { const m = LDC.slotMin(t); return m >= 9999 ? "" : m < 720 ? "am" : m < 1080 ? "pm" : "ev"; };
    const keys = [...new Set(rows.map((r) => LDC.timeKey(r.slot)))], nums = keys.filter((t) => /\d\s*(AM|PM)/i.test(t));
    const alias = (t) => { if (!["오전", "오후", "저녁"].includes(t)) return t; const n = nums.filter((x) => band(x) === band(t)); return n.length === 1 ? n[0] : t; };
    const by = new Map(); rows.forEach((r) => { const t = alias(LDC.timeKey(r.slot)); by.set(t, [...(by.get(t) ?? []), r]); });
    return [...by].sort((a, b) => LDC.slotMin(a[0]) - LDC.slotMin(b[0])).flatMap(([t, rs]) => {
      const times = new Set([t, ...rs.map((r) => LDC.timeKey(r.slot)), ...["오전", "오후", "저녁"].filter((w) => alias(w) === t)]); // 가능 시간에 '월수 오전'이라 적은 서브도 11AM 칸으로
      return Object.keys(LDC.LANG_CODE).map((l) => ({ label: [t, band(t) || l ? LDC.LANG_CODE[l] : ""].filter(Boolean).join(" "), times, lang: l, rows: rs.filter((r) => LDC.langOf(r.slot) === l) })).filter((c) => c.rows.length);
    });
  },
  cellHasSub: (c, s, g) => c.times.has(LDC.subWhen(s, g).time) && LDC.langOf(s.slot) === c.lang,
  // 🔁 서브리더 요일·시간대: 칸(grp·slot)이 비었거나 '백업리더'처럼 시간이 아니면 가능 시간 글('화목 패턴1', '월수 오전')에서 읽음
  // g: 지금 보는 반 — 글에 요일을 여러 개 적었으면('월수 화목') 그 반도 가능
  subWhen(s, g) { const a = String(s.avail ?? ""), t = LDC.timeKey(s.slot), all = [...(a.match(/월수|화목|토일/g) ?? []), ...(a.includes("주말") ? ["토일"] : [])];
    return { grp: s.grp || (all.includes(g) ? g : all[0] ?? ""), time: LDC.slotMin(t) < 9999 ? t : (a.match(/오전|오후|저녁|\d{1,2}\s*(?:AM|PM)/i) ?? [""])[0].replace(/\s/g, "").toUpperCase() }; },
  // 🏷 레벨 이름 일괄 변경 미리보기: 값마다 { old, next, n, merge } · merge = 이미 있는 다른 값과 합쳐짐(되돌리기 어려움)
  renames(levels, from, to) {
    const f = String(from ?? "").trim(), t = String(to ?? "").trim(), c = new Map();
    if (!f) return [];
    for (const x of levels) if (x) c.set(x, (c.get(x) ?? 0) + 1);
    return [...c].filter(([old]) => old.includes(f) && old.split(f).join(t) !== old).map(([old, n]) => { const next = old.split(f).join(t); return { old, next, n, merge: c.has(next) }; }).sort((a, b) => LDC.lvNum(a.old) - LDC.lvNum(b.old) || a.old.localeCompare(b.old));
  },
  // 레벨 정렬: 숫자(0 · 0.5 · 레벨1 · 2) 순, 같은 숫자면 - → 그대로 → + (레벨2-- < 레벨2- < 레벨2 < 레벨2+), 그다음 프토(프리토킹), 숫자 없으면(땜빵리더) 맨 뒤
  lvNum(lv) { const s = String(lv ?? "").trim(), m = s.match(/\d+(\.\d+)?/);
    if (/^(프토|프리)/.test(s)) return 50;
    return m ? +m[0] + ((s.match(/\+/g) ?? []).length - (s.match(/-/g) ?? []).length) * 0.01 : 99; },
  // 전산 수업 이름('월수 오전', '월수 오후6', '일본어 월수 18시', '영어 화목 11:00') → 반·시간대. 그 반에 비슷한 시간(±90분)·같은 언어 칸이 있으면 그걸 씀
  courseSlot(course, rows) {
    const c = String(course ?? "").replace(/코리안\s*클래스|korean\s*class/gi, "한국어"), grp = (c.match(/월수|화목|토일/) ?? [c.includes("주말") ? "토일" : ""])[0], lang = (c.match(/일본어|중국어|스페인어|한국어/) ?? [""])[0];
    const pm = c.match(/오후\s*(\d{1,2})/), hm = c.match(/(\d{1,2})\s*(?:시|:\d{2})/);
    const label = pm ? `${+pm[1]}PM` : hm ? (+hm[1] < 12 ? `${+hm[1]}AM` : `${+hm[1] === 12 ? 12 : +hm[1] - 12}PM`) : (c.match(/오전|오후|저녁/) ?? [""])[0];
    const want = LDC.slotMin(label); if (!grp || want >= 9999) return { grp, slot: label };
    let cand = [...new Set(rows.filter((r) => r.grp === grp).map((r) => r.slot))];
    if (cand.some((x) => /일본어|중국어|스페인어|한국어/.test(x))) cand = cand.filter((x) => lang ? x.includes(lang) : !/일본어|중국어|스페인어|한국어/.test(x)); // 언어별 칸이면 같은 언어만
    const near = cand.map((x) => [x, Math.abs(LDC.slotMin(x) - LDC.slotMin(label + (x.includes("중국어") ? " 중국어" : "")))]).filter(([, d]) => d <= 90).sort((a, b) => a[1] - b[1])[0];
    const word = want < 720 ? "오전" : want < 1080 ? "오후" : "저녁"; // 언어별 칸은 오전·오후·저녁 이름
    return { grp, slot: near ? near[0] : (lang && cand.length ? `${lang} ${word}` : label) };
  },
};
if (typeof module !== "undefined") module.exports = LDC; else window.LDC = LDC;
})();

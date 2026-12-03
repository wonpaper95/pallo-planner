// 💰 인센티브 탭 (대표만, 12-03) — 매니저 인센티브·대표 몫 실시간 계산. 계산은 inc-core.js(INCC)
// 바꾼 값은 대표 계정 설정(prefs.inc)에 저장 → 맥·폰 같이. prefs.inc0 = 처음 넣어 둔 값(되돌리기용). 금액 단위 = 만 원, 세전
(() => {
const INC = (window.INC = {});
const BR = [
  ["thr", "인센티브 기준 매출", "판정 매출이 이 밑이면 인센 0"],
  ["adBase", "광고비 (5,000만일 때)", ""], ["adStep", "광고비 증가 (1,000만당)", ""],
  ["joBase", "조교 인건비 (5,000만일 때)", ""], ["joStep", "조교 인건비 증가 (1,000만당)", ""],
  ["fixed", "고정비", "월세·직원 급여·관리비 등"], ["leaders", "인정 리더 수", "1명 = 판정 매출 100만", "명"],
];
const CM = [
  ["fee", "결제수수료", "", "%"], ["roy", "로얄티", "순매출 대비", "%"], ["ins", "4대보험", "인센에 붙는 회사 부담", "%"],
  ["base", "매니저 기본급", ""], ["mgr", "매니저 수", "똑같이 나눔", "명"], ["cap", "1인 월 총액 상한", "기본급 + 인센"],
];
const PAY = [["55", "55% 이상 (+1%p)"], ["45", "45~55% (그대로)"], ["40", "40~45% (−1%p)"], ["lt40", "40% 미만 (인센 0)"]];
let st = null, box = null, timer = 0;
const num = (v) => (Number.isFinite(+v) ? +v : 0);
const f = (v) => (v < 0 ? "−" : "") + Math.round(Math.abs(v)).toLocaleString("ko-KR");
const won = (v) => (Math.abs(v) >= 10000 ? (v < 0 ? "−" : "") + (Math.abs(v) / 10000).toFixed(2).replace(/\.?0+$/, "") + "억" : f(v) + "만");
const field = (id, label, hint, u, val) => `<div class="incf"><label for="inc_${id}">${label}${hint ? `<small>${hint}</small>` : ""}</label><span class="incu" data-u="${u || "만"}"><input id="inc_${id}" type="number" step="any" inputmode="decimal" value="${val}"></span></div>`;
const save = () => { clearTimeout(timer); timer = setTimeout(() => savePrefs({ ...prefs(), inc: st }), 800); }; // 칠 때마다 저장하지 않게

INC.load = async function () {
  box = document.getElementById("incView");
  if (myRole !== "admin") { box.innerHTML = `<p class="incmsg">대표만 볼 수 있어요.</p>`; return; }
  const { data } = await sb.auth.getUser(); // 폰에서 바꾼 값까지 (이 기기 me 가 옛것일 수 있음)
  if (data?.user) me = data.user;
  st = INCC.merge(prefs().inc);
  render();
};

function render() {
  const b = st.b[st.cur], c = st.c;
  box.innerHTML = `<div class="inchead"><h2>💰 매니저 인센티브 계산기</h2><p>왼쪽 숫자를 바꾸면 결과와 표가 바로 다시 계산돼요. 금액은 모두 만 원, 세전. 바꾼 값은 대표 계정에 저장돼서 폰에서도 같아요. (대표만 보여요)</p></div>
  <div class="inctabs">${Object.entries(st.b).map(([k, v]) => `<button type="button" data-k="${k}" aria-pressed="${k === st.cur}">${esc(v.name)}</button>`).join("")}</div>
  <div class="incgrid">
    <div class="incside">
      <fieldset><legend>${esc(b.name)} 설정</legend>${BR.map(([k, l, h, u]) => field("b_" + k, l, h, u, b[k])).join("")}</fieldset>
      <fieldset><legend>세 지점 공통</legend>${CM.map(([k, l, h, u]) => field("c_" + k, l, h, u, c[k])).join("")}
        <div class="incf stack"><label for="inc_c_pay">이번 달 결제율</label><select id="inc_c_pay">${PAY.map(([v, t]) => `<option value="${v}"${c.pay === v ? " selected" : ""}>${t}</option>`).join("")}</select></div></fieldset>
      <fieldset><legend>매출 구간별 비율</legend>
        <div class="inctiers"><span>하한 (만)</span><span>비율 (%)</span>${c.tiers.map((t, i) => `<span class="incu" data-u="만"><input id="inc_t_0_${i}" type="number" step="100" value="${t[0]}" aria-label="${i + 1}구간 하한"></span><span class="incu" data-u="%"><input id="inc_t_1_${i}" type="number" step="0.5" value="${t[1]}" aria-label="${i + 1}구간 비율"></span>`).join("")}</div>
        <p class="incnote">판정 매출이 하한 이상이면 그 비율. 지점 기준은 넘었는데 첫 구간 하한보다 낮으면 첫 구간 비율.</p></fieldset>
      ${prefs().inc0 ? `<button type="button" class="btn ghost" id="incReset">처음 넣어 둔 값으로 되돌리기</button>` : ""}
    </div>
    <section class="incmain">
      <div class="incnow">
        <div class="incin"><label for="inc_S">한 달 순매출</label><span class="incu" data-u="만"><input id="inc_S" type="number" step="100" min="0" inputmode="numeric" value="${b.S}"></span>
          <input id="inc_Sr" type="range" min="2000" max="15000" step="100" value="${b.S}" aria-label="한 달 순매출 슬라이더"></div>
        <div class="inctiles" id="incTiles"></div>
        <p class="incflag" id="incFlag" hidden></p>
      </div>
      <div class="incsec"><h3>매출별 표</h3>
        <div class="incrange"><span class="incu" data-u="만"><input id="inc_from" type="number" step="500" value="${c.from}" aria-label="시작 매출"></span> 부터
          <span class="incu" data-u="만"><input id="inc_to" type="number" step="500" value="${c.to}" aria-label="끝 매출"></span> 까지
          <span class="incu" data-u="만"><input id="inc_step" type="number" step="500" min="100" value="${c.step}" aria-label="간격"></span> 간격</div>
        <div class="inctw"><table class="inctable"><thead><tr><th>순매출</th><th>광고비</th><th>조교<br>인건비</th><th>로얄티</th><th>공헌이익</th><th>비율</th><th>인센<br>합계</th><th>매니저 1인<br>인센</th><th>매니저 1인<br>세전</th><th>대표 몫</th></tr></thead><tbody id="incRows"></tbody></table></div>
      </div>
      <div class="incnote"><b>계산식</b><ul>
        <li>판정 매출 = 순매출 + 리더 수 × 100</li>
        <li>공헌이익 = 판정 매출 − 광고비 − 조교 인건비 − 로얄티</li>
        <li>인센 합계 = 공헌이익 × 비율(구간 비율 ± 결제율 조정), 매니저 수로 똑같이 나눔. 1인 월 총액 상한까지만</li>
        <li>대표 몫 = 순매출 − 결제수수료 − 로얄티 − 고정비 − 광고비 − 조교 인건비 − 인센 합계 × (1 + 4대보험)</li>
        <li>광고비·조교 인건비는 순매출 5,000만일 때 값에서 1,000만 늘 때마다 정한 만큼 늘어요(5,000만 밑에선 그대로).</li>
      </ul></div>
    </section>
  </div>`;
  out();
}

function out() {
  const b = st.b[st.cur], c = st.c, x = INCC.calc(b.S, b, c);
  box.querySelector("#incTiles").innerHTML = [
    ["공헌이익", won(x.contrib), "판정 매출 − 광고비 − 조교 − 로얄티"],
    ["적용 비율", x.rate + "%", x.rate ? "구간 비율 ± 결제율" : "인센 없음"],
    ["매니저 1인 인센", won(x.per), `${Math.max(1, Math.round(c.mgr))}명 합계 ${won(x.inc)}${x.capped ? " · 상한 걸림" : ""}`],
    ["매니저 1인 세전", won(x.pay), `기본급 ${f(c.base)}만 + 인센`],
    ["대표 몫", won(x.owner), b.note ? esc(b.note) : "비용·인센 다 내고 남는 돈", 1],
  ].map(([k, v, s, key]) => `<div class="inctile${key ? " key" : ""}"><span class="k">${k}</span><span class="v">${v}</span><span class="s">${s}</span></div>`).join("");
  const flag = box.querySelector("#incFlag"), empty = !b.adBase && !b.joBase && !b.fixed;
  const msg = [!x.rate && (c.pay === "lt40" ? "결제율 40% 미만이라 인센이 없어요." : `판정 매출 ${f(x.judge)}만 < 기준 ${f(b.thr)}만 — 인센 없어요.`), empty && "광고비·조교 인건비·고정비가 0이에요. 왼쪽에 넣어 주세요."].filter(Boolean);
  flag.hidden = !msg.length; flag.textContent = msg.join(" ");
  const from = num(c.from), to = num(c.to), step = Math.max(100, num(c.step)), rows = [];
  for (let S = from, i = 0; S <= to + 1e-9 && i < 200; S += step, i++) {
    const r = INCC.calc(S, b, c);
    rows.push(`<tr${Math.abs(S - b.S) < step / 2 ? ' class="cur"' : ""}><td class="b">${won(S)}</td><td>${f(r.ad)}</td><td>${f(r.jo)}</td><td>${f(r.roy)}</td><td>${f(r.contrib)}</td><td>${r.rate}%</td><td>${f(r.inc)}</td><td>${f(r.per)}</td><td class="b">${f(r.pay)}</td><td class="b${r.owner < 0 ? " neg" : ""}">${f(r.owner)}</td></tr>`);
  }
  box.querySelector("#incRows").innerHTML = rows.join("") || `<tr><td colspan="10">시작·끝 매출을 확인해 주세요.</td></tr>`;
}

// 입력: 결과·표만 다시 그림(입력칸은 그대로 → 커서 안 튐)
document.addEventListener("input", (e) => {
  if (!st || !e.target.id?.startsWith("inc_")) return;
  const id = e.target.id.slice(4), v = e.target.value, b = st.b[st.cur];
  if (id === "c_pay") st.c.pay = v;
  else if (id.startsWith("b_")) b[id.slice(2)] = num(v);
  else if (id.startsWith("c_")) st.c[id.slice(2)] = num(v);
  else if (id.startsWith("t_")) { const [, k, i] = id.split("_"); st.c.tiers[+i][+k] = num(v); }
  else if (id === "S" || id === "Sr") { b.S = num(v); box.querySelector(id === "S" ? "#inc_Sr" : "#inc_S").value = b.S; }
  else if (["from", "to", "step"].includes(id)) st.c[id] = num(v);
  else return;
  out(); save();
});
document.addEventListener("change", (e) => { if (st && e.target.id === "inc_c_pay") { st.c.pay = e.target.value; out(); save(); } });
document.addEventListener("click", (e) => {
  if (!st || !box?.contains(e.target)) return;
  const k = e.target.closest(".inctabs button")?.dataset.k;
  if (k) { st.cur = k; render(); save(); return; }
  if (e.target.id === "incReset" && confirm("처음 넣어 둔 값으로 되돌릴까요? 지금 바꾼 값은 사라져요.")) { st = INCC.merge(prefs().inc0); render(); save(); }
});
})();

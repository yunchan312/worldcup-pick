// 2026 월드컵 승부 찜하기 — 프론트엔드
const $ = sel => document.querySelector(sel);
let NAME = localStorage.getItem("wc_name") || null;
let MATCHES = [], CLAIMS = {}, SKEW = 0, OPEN_BEFORE = 3600000;
let filter = "all", groupSel = "";
let editing = null;          // {mid, k}
let lastClaimsSig = "", lastOpenSig = "";

const now = () => Date.now() + SKEW;

/* ---------- 데이터 ---------- */
async function fetchState() {
  try {
    const r = await fetch("/api/state");
    const d = await r.json();
    SKEW = d.now - Date.now();
    OPEN_BEFORE = d.openBeforeMs;
    MATCHES = d.matches.slice().sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff));
    CLAIMS = d.claims || {};
  } catch (e) { /* 서버 연결 실패 시 기존 상태 유지 */ }
}

async function postClaim(mid, k, score) {
  const r = await fetch("/api/claim", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ matchId: mid, outcome: k, name: NAME, score })
  });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}

/* ---------- 유틸 ---------- */
function fmtKST(iso) {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul", month: "long", day: "numeric", weekday: "short",
    hour: "2-digit", minute: "2-digit", hour12: false
  }).format(new Date(iso));
}
function fmtRemain(ms) {
  if (ms < 0) ms = 0;
  const s = Math.floor(ms / 1000), d = Math.floor(s / 86400),
        h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const p = n => String(n).padStart(2, "0");
  return (d > 0 ? d + "일 " : "") + p(h) + ":" + p(m) + ":" + p(sec);
}
function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function outcomeLabels(mt) {
  return [
    { k: "W", lab: mt.team1.ko + " 승" },
    { k: "D", lab: "무승부" },
    { k: "L", lab: mt.team2.ko + " 승" },
  ];
}
function matchOpenState(mt) {
  const ko = new Date(mt.kickoff).getTime(), openAt = ko - OPEN_BEFORE, t = now();
  return { openAt, ko, isOpen: t >= openAt, started: t >= ko };
}
function visibleMatches() {
  return MATCHES.filter(mt => {
    if (filter === "kor") return mt.korea;
    if (filter === "knockout") return mt.knockout;
    if (filter === "group") return mt.isGroup;
    if (filter === "open") return matchOpenState(mt).isOpen && !matchOpenState(mt).started;
    if (filter === "groupsel") return mt.stage === groupSel;
    return true; // all
  });
}

/* ---------- 렌더 ---------- */
function render() {
  const app = $("#app");
  if (!NAME) { app.innerHTML = gateHTML(); bindGate(); return; }
  const list = visibleMatches();
  app.innerHTML = headerHTML() + filterHTML() +
    `<div class="count">${list.length}경기 표시 중</div>` +
    (list.length ? list.map(cardHTML).join("") : `<div class="empty">표시할 경기가 없어요.</div>`) +
    footHTML();
  bindAll();
  lastClaimsSig = JSON.stringify(CLAIMS);
  lastOpenSig = openSig();
}
function openSig() { return visibleMatches().map(m => { const s = matchOpenState(m); return (s.isOpen ? 1 : 0) + "" + (s.started ? 1 : 0); }).join(""); }

function gateHTML() {
  return `<div class="gate">
    <div class="flag">🌐</div>
    <h2>월드컵 승부 찜하기</h2>
    <p>먼저 이름을 입력하세요.<br>찜한 결과 옆에 이름이 표시됩니다.</p>
    <input id="nameInput" maxlength="12" placeholder="이름 입력 (예: 윤)" autocomplete="off" />
    <div class="err" id="nameErr"></div>
    <button class="btn-primary" id="nameGo">시작하기</button>
  </div>`;
}
function bindGate() {
  const inp = $("#nameInput");
  inp.focus();
  const submit = () => {
    const v = inp.value.trim();
    if (!v) { $("#nameErr").textContent = "이름을 입력해 주세요."; return; }
    NAME = v; localStorage.setItem("wc_name", v); render();
  };
  $("#nameGo").onclick = submit;
  inp.onkeydown = e => { if (e.key === "Enter") submit(); };
}
function headerHTML() {
  return `<header class="top">
    <h1>월드컵 승부 <span>찜하기</span></h1>
    <div class="whoami">접속: <b>${escapeHTML(NAME)}</b><button id="changeName">이름 변경</button></div>
  </header>`;
}
function filterHTML() {
  const btn = (key, lab) => `<button data-f="${key}" class="${filter === key ? "active" : ""}">${lab}</button>`;
  const groups = "ABCDEFGHIJKL".split("").map(g => `<option value="${g}조" ${groupSel === g + "조" && filter === "groupsel" ? "selected" : ""}>${g}조</option>`).join("");
  return `<div class="filters">
    ${btn("all", "전체")}${btn("kor", "🇰🇷 대한민국")}${btn("open", "지금 가능")}${btn("group", "조별리그")}${btn("knockout", "토너먼트")}
    <select id="groupSel"><option value="">조 선택</option>${groups}</select>
  </div>`;
}
function cardHTML(mt) {
  const { openAt, ko, isOpen, started } = matchOpenState(mt);
  let status;
  if (!isOpen) status = `<div class="status closed">예측 오픈까지 <span class="cd" data-cd="${openAt}">${fmtRemain(openAt - now())}</span></div>`;
  else if (!started) status = `<div class="status open">🟢 예측 가능 · 킥오프까지 <span class="cd" data-cd="${ko}">${fmtRemain(ko - now())}</span></div>`;
  else status = `<div class="status closed">⚽ 경기 시작됨</div>`;

  const picks = outcomeLabels(mt).map(o => {
    const list = (CLAIMS[mt.id] && CLAIMS[mt.id][o.k]) || [];
    const tags = list.map(p => {
      const me = p.name === NAME ? " me" : "";
      const sc = p.score ? `<span class="sc">${escapeHTML(p.score)}</span>` : "";
      return `<span class="nmtag${me}">${escapeHTML(p.name)}${sc}</span>`;
    }).join("");
    const cnt = list.length ? `<div class="cnt">${list.length}명</div>` : "";
    const names = list.length ? `<div class="names">${tags}</div>` : "";
    return `<div class="pick ${isOpen ? "" : "disabled"}" data-mid="${mt.id}" data-k="${o.k}" data-open="${isOpen ? 1 : 0}">
      <div class="lab">${escapeHTML(o.lab)}</div>
      <div class="sub">${isOpen ? "눌러서 선택" : "잠김"}</div>
      ${cnt}${names}</div>`;
  }).join("");

  let editor = "";
  if (editing && editing.mid === mt.id) {
    const lab = outcomeLabels(mt).find(o => o.k === editing.k).lab;
    editor = `<div class="editor">
      <div class="hint"><b>${escapeHTML(lab)}</b> 찜 · 예상 스코어 입력(선택)</div>
      <div class="row">
        <input id="scoreInput" maxlength="9" placeholder="예: 2:1 (비워도 됨)" autocomplete="off" />
        <button class="confirm" id="confirmPick">확정</button>
        <button class="cancel" id="cancelPick">취소</button>
      </div></div>`;
  }

  const t1cls = mt.team1.tbd ? "nm tbd" : "nm", t2cls = mt.team2.tbd ? "nm tbd" : "nm";
  return `<div class="card ${mt.korea ? "kor" : ""}">
    <div class="cardhead">
      <span class="stage">${escapeHTML(mt.stage)}${mt.korea ? `<span class="korbadge">대한민국</span>` : ""}</span>
      <span class="no">#${mt.no}</span>
    </div>
    <div class="teams">
      <div class="team"><div class="fl">${mt.team1.flag}</div><div class="${t1cls}">${escapeHTML(mt.team1.ko)}</div></div>
      <div class="vs">VS</div>
      <div class="team"><div class="fl">${mt.team2.flag}</div><div class="${t2cls}">${escapeHTML(mt.team2.ko)}</div></div>
    </div>
    <div class="meta"><span>📍 ${escapeHTML(mt.ground)}</span><span class="dot">·</span><span>🕐 ${fmtKST(mt.kickoff)} (KST)</span></div>
    ${status}
    <div class="picks">${picks}</div>
    ${editor}
    ${mt.knockout ? `<div class="note">대진 확정 후 팀명이 자동으로 의미를 가집니다 (예: A조 1위).</div>` : ""}
  </div>`;
}
function footHTML() {
  return `<div class="footnote">예측은 경기 <b>1시간 전</b>에 열립니다. 같은 경기의 승/무/패에 <b>여러 명이 참여</b>할 수 있고, 선택한 사람이 모두 표시됩니다.<br>같은 서버에 접속한 모두가 같은 현황을 봅니다.</div>`;
}

/* ---------- 이벤트 ---------- */
function bindAll() {
  const cn = $("#changeName");
  if (cn) cn.onclick = () => { NAME = null; localStorage.removeItem("wc_name"); editing = null; render(); };

  document.querySelectorAll("[data-f]").forEach(b => b.onclick = () => {
    filter = b.dataset.f; editing = null;
    const sel = $("#groupSel"); if (sel) sel.value = "";
    render();
  });
  const sel = $("#groupSel");
  if (sel) sel.onchange = () => { if (sel.value) { filter = "groupsel"; groupSel = sel.value; } else { filter = "all"; } editing = null; render(); };

  document.querySelectorAll(".pick[data-open='1']").forEach(el =>
    el.onclick = () => { editing = { mid: el.dataset.mid, k: el.dataset.k }; render(); const si = $("#scoreInput"); if (si) si.focus(); });

  const c = $("#confirmPick"); if (c) c.onclick = doConfirm;
  const x = $("#cancelPick"); if (x) x.onclick = () => { editing = null; render(); };
  const si = $("#scoreInput"); if (si) si.onkeydown = e => { if (e.key === "Enter") doConfirm(); };
}

async function doConfirm() {
  if (!editing) return;
  const { mid, k } = editing;
  const score = ($("#scoreInput") && $("#scoreInput").value.trim()) || "";
  const res = await postClaim(mid, k, score);
  editing = null;
  if (res.status === 200) {
    CLAIMS[mid] = res.data.claim; render();
    if (res.data.inserted === false) alert("이미 같은 항목에 기록돼 있어요. 선택 기록은 변경되지 않습니다.");
  } else { await fetchState(); render(); alert(res.data.error || "선택에 실패했어요."); }
}

/* ---------- 루프 ---------- */
function tick() {
  if (!NAME) return;
  document.querySelectorAll(".cd").forEach(el => el.textContent = fmtRemain(parseInt(el.dataset.cd, 10) - now()));
  if (!editing && openSig() !== lastOpenSig) render(); // 오픈/킥오프 경계 통과 시 재렌더
}
async function poll() {
  await fetchState();
  if (!editing && (JSON.stringify(CLAIMS) !== lastClaimsSig)) render(); // 다른 사람 찜 반영
}

(async function init() {
  await fetchState();
  render();
  setInterval(tick, 1000);
  setInterval(poll, 5000);
})();

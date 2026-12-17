"use strict";
const STORAGE_KEY = "churchplanner:v1";
const STAGES = [
  { name: "시작하기", icon: "🙏", desc: "영적 부흥·관심자 검토·훈련" },
  { name: "준비하기", icon: "🌱", desc: "친구를 사귐 · 건강·관계 전도" },
  { name: "심기", icon: "🌾", desc: "관심자 발굴 · 문서·미디어·초대" },
  { name: "기르기", icon: "💧", desc: "관심자 양육 · 성경 연구" },
  { name: "추수하기", icon: "🍇", desc: "결심 얻기 · 전도회 추수" },
  { name: "보존하기", icon: "🌳", desc: "일꾼 양성 · 새 신자 제자훈련" },
];
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = (d) => (d ? d.replace(/-/g, ".") : "");
const fmtMoney = (n) => (n ? Number(n).toLocaleString("ko-KR") + "원" : "");

function defaultData() {
  return {
    settings: { church: "", year: new Date().getFullYear() + 1, pastor: "", approval: "", goal: "" },
    plans: [], events: [], members: [], reviews: [],
  };
}
let data = load();
function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultData();
    const parsed = JSON.parse(raw);
    const base = defaultData();
    return { ...base, ...parsed, settings: { ...base.settings, ...(parsed.settings || {}) } };
  } catch { return defaultData(); }
}
function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
let toastTimer;
function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.classList.remove("hidden");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add("hidden"), 2600);
}

/* 탭 */
function showTab(name) {
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
  document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("active", p.id === "panel-" + name));
  window.scrollTo({ top: 0 });
}
$("tabs").addEventListener("click", (e) => {
  const b = e.target.closest(".tab"); if (b) showTab(b.dataset.tab);
});
document.addEventListener("click", (e) => {
  const goto = e.target.closest("[data-goto]");
  if (goto) { showTab(goto.dataset.goto); if (goto.dataset.openForm) openForm(goto.dataset.openForm); }
  const opener = e.target.closest("[data-open-form]");
  if (opener && !goto) openForm(opener.dataset.openForm);
  const closer = e.target.closest("[data-close-form]");
  if (closer) $(closer.dataset.closeForm).classList.add("hidden");
});
function openForm(id) {
  const w = $(id); w.classList.remove("hidden");
  w.scrollIntoView({ behavior: "smooth", block: "start" });
  const first = w.querySelector("input:not([type=hidden]),select,textarea");
  if (first) first.focus({ preventScroll: true });
}

/* 선택지 채우기 */
function fillStageSelect(id, withEmpty) {
  const sel = $(id);
  sel.innerHTML = (withEmpty ? '<option value="">선택 안 함</option>' : "") +
    STAGES.map((s) => `<option>${s.name}</option>`).join("");
}
["planStage"].forEach((id) => fillStageSelect(id, false));
["eventStage", "memberStage"].forEach((id) => fillStageSelect(id, true));
["planStageFilter", "eventStageFilter", "memberStageFilter"].forEach((id) => {
  const sel = $(id);
  sel.innerHTML = '<option value="">모든 단계</option>' + STAGES.map((s) => `<option>${s.name}</option>`).join("");
});
$("eventMonthFilter").innerHTML = '<option value="">모든 달</option>' +
  Array.from({ length: 12 }, (_, i) => `<option value="-${String(i + 1).padStart(2, "0")}-">${i + 1}월</option>`).join("");

/* 홈 */
function renderHome() {
  const s = data.settings;
  $("headerSubtitle").textContent = (s.church ? s.church + " · " : "") + s.year + "년 제자 만들기 계획";
  $("welcomeTitle").textContent = (s.church || "우리 교회") + " " + s.year + "년 제자 만들기 계획 🌱";
  const upcoming = data.events.filter((e) => e.date >= today()).sort((a, b) => a.date.localeCompare(b.date));
  const budget = data.plans.reduce((sum, p) => sum + (Number(p.budget) || 0), 0);
  const done = data.plans.filter((p) => p.status === "완료").length;
  $("statGrid").innerHTML = [
    [data.plans.length, "계획 항목"],
    [done + " / " + data.plans.length, "완료된 계획"],
    [upcoming.length, "다가오는 일정"],
    [data.members.length, "담당자·부서"],
    [fmtMoney(budget) || "0원", "계획 예산 합계"],
  ].map(([n, l]) => `<div class="stat"><div class="num">${esc(n)}</div><div class="label">${l}</div></div>`).join("");
  $("stageFlow").innerHTML = STAGES.map((st) => {
    const c = data.plans.filter((p) => p.stage === st.name).length;
    return `<button class="stage-chip" data-stage="${st.name}"><span class="icon">${st.icon}</span>
      <span class="name">${st.name}</span><span class="desc">${st.desc}</span>
      <span class="count">계획 ${c}건</span></button>`;
  }).join("");
  $("upcomingEvents").innerHTML = upcoming.length
    ? upcoming.slice(0, 6).map((e) => `<div class="mini-item"><b>${esc(e.title)}</b>
        <div class="meta">${fmtDate(e.date)}${e.stage ? " · " + esc(e.stage) : ""}${e.place ? " · " + esc(e.place) : ""}${e.owner ? " · " + esc(e.owner) : ""}</div></div>`).join("")
    : '<div class="empty"><span class="big">📅</span>다가오는 일정이 없습니다.<br>일정 탭에서 추가해 보세요.</div>';
  const lastReview = [...data.reviews].sort((a, b) => b.date.localeCompare(a.date))[0];
  $("goalSummary").innerHTML =
    (s.goal ? `<p style="white-space:pre-wrap">${esc(s.goal)}</p>` : '<p class="muted">설정 탭에서 연간 목표를 적어 보세요.</p>') +
    (lastReview ? `<div class="mini-item"><b>최근 점검</b> <span class="meta">${fmtDate(lastReview.date)} · ${esc(lastReview.type)}</span>
      <div class="meta">참여 교인 ${lastReview.participants || 0}명 · 관심자 ${lastReview.interests || 0}명 · 침례자 ${lastReview.baptisms || 0}명 · 새 일꾼 ${lastReview.workers || 0}명</div></div>` : "");
}
$("stageFlow").addEventListener("click", (e) => {
  const chip = e.target.closest("[data-stage]"); if (!chip) return;
  $("planStageFilter").value = chip.dataset.stage;
  renderPlans(); showTab("plans");
});

/* 공통 CRUD 헬퍼 */
function upsert(list, item) {
  const i = list.findIndex((x) => x.id === item.id);
  if (i >= 0) list[i] = item; else list.push(item);
}
function removeItem(list, id) {
  const i = list.findIndex((x) => x.id === id);
  if (i >= 0) list.splice(i, 1);
}
function emptyState(icon, text) {
  return `<div class="card empty"><span class="big">${icon}</span>${text}</div>`;
}
function itemActions(kind, id) {
  return `<div class="item-actions">
    <button class="btn small" data-edit="${kind}" data-id="${id}">수정</button>
    <button class="btn small danger" data-del="${kind}" data-id="${id}">삭제</button></div>`;
}

/* 연간 계획 */
function renderPlans() {
  const q = $("planSearch").value.trim().toLowerCase();
  const stage = $("planStageFilter").value, cat = $("planCategoryFilter").value, status = $("planStatusFilter").value;
  const list = data.plans.filter((p) =>
    (!stage || p.stage === stage) && (!cat || p.category === cat) && (!status || p.status === status) &&
    (!q || [p.title, p.goal, p.owner, p.memo].join(" ").toLowerCase().includes(q)))
    .sort((a, b) => STAGES.findIndex((s) => s.name === a.stage) - STAGES.findIndex((s) => s.name === b.stage));
  $("planList").innerHTML = list.length ? list.map((p) => `
    <article class="item">
      <div class="item-head"><span class="item-title">${esc(p.title)}</span>
        <span class="badges"><span class="badge">${esc(p.stage)}</span>
        <span class="badge warm">${esc(p.category)}</span>
        <span class="badge gray">${esc(p.status)}</span></span></div>
      <div class="meta">${[p.schedule, p.owner, fmtMoney(p.budget)].filter(Boolean).map(esc).join(" · ")}</div>
      ${p.goal ? `<div class="field"><b>목표</b> ${esc(p.goal)}</div>` : ""}
      ${p.memo ? `<div class="body">${esc(p.memo)}</div>` : ""}
      ${itemActions("plan", p.id)}
    </article>`).join("")
    : emptyState("🗂️", "계획 항목이 없습니다.<br>단계마다 ‘신자 배치·참여’와 ‘프로그램·행사’를 하나씩 적어 보세요.");
}
$("planForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const title = $("planTitle").value.trim();
  if (!title) { toast("제목을 입력해 주세요"); return; }
  upsert(data.plans, {
    id: $("planId").value || uid(), stage: $("planStage").value, category: $("planCategory").value,
    status: $("planStatus").value, title, goal: $("planGoal").value.trim(), owner: $("planOwner").value.trim(),
    schedule: $("planSchedule").value.trim(), budget: $("planBudget").value, memo: $("planMemo").value.trim(),
  });
  save(); e.target.reset(); $("planId").value = "";
  $("planFormWrap").classList.add("hidden"); renderAll(); toast("계획 항목을 저장했습니다");
});
["planSearch", "planStageFilter", "planCategoryFilter", "planStatusFilter"].forEach((id) =>
  $(id).addEventListener("input", renderPlans));

/* 일정 */
function renderEvents() {
  const q = $("eventSearch").value.trim().toLowerCase();
  const month = $("eventMonthFilter").value, stage = $("eventStageFilter").value;
  const list = data.events.filter((e) =>
    (!month || e.date.includes(month)) && (!stage || e.stage === stage) &&
    (!q || [e.title, e.place, e.owner, e.memo].join(" ").toLowerCase().includes(q)))
    .sort((a, b) => a.date.localeCompare(b.date));
  $("eventList").innerHTML = list.length ? list.map((e) => `
    <article class="item">
      <div class="item-head"><span class="item-title">${esc(e.title)}</span>
        <span class="badges">${e.stage ? `<span class="badge">${esc(e.stage)}</span>` : ""}
        ${e.date < today() ? '<span class="badge gray">지난 일정</span>' : ""}</span></div>
      <div class="meta">${[fmtDate(e.date), e.place, e.owner].filter(Boolean).map(esc).join(" · ")}</div>
      ${e.memo ? `<div class="body">${esc(e.memo)}</div>` : ""}
      ${itemActions("event", e.id)}
    </article>`).join("")
    : emptyState("📅", "일정이 없습니다.<br>연간 달력에 넣을 행사부터 추가해 보세요.");
}
$("eventForm").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!$("eventDate").value || !$("eventTitle").value.trim()) { toast("날짜와 제목을 입력해 주세요"); return; }
  upsert(data.events, {
    id: $("eventId").value || uid(), date: $("eventDate").value, stage: $("eventStage").value,
    owner: $("eventOwner").value.trim(), place: $("eventPlace").value.trim(),
    title: $("eventTitle").value.trim(), memo: $("eventMemo").value.trim(),
  });
  save(); e.target.reset(); $("eventId").value = "";
  $("eventFormWrap").classList.add("hidden"); renderAll(); toast("일정을 저장했습니다");
});
["eventSearch", "eventMonthFilter", "eventStageFilter"].forEach((id) =>
  $(id).addEventListener("input", renderEvents));

/* 담당자·부서 */
function renderMembers() {
  const q = $("memberSearch").value.trim().toLowerCase();
  const stage = $("memberStageFilter").value;
  const list = data.members.filter((m) =>
    (!stage || m.stage === stage) &&
    (!q || [m.name, m.dept, m.role].join(" ").toLowerCase().includes(q)));
  $("memberList").innerHTML = list.length ? list.map((m) => `
    <article class="item">
      <div class="item-head"><span class="item-title">${esc(m.name)}</span>
        <span class="badges">${m.stage ? `<span class="badge">${esc(m.stage)}</span>` : ""}
        ${m.dept ? `<span class="badge warm">${esc(m.dept)}</span>` : ""}</span></div>
      <div class="meta">${[m.role, m.contact].filter(Boolean).map(esc).join(" · ")}</div>
      ${m.memo ? `<div class="body">${esc(m.memo)}</div>` : ""}
      ${itemActions("member", m.id)}
    </article>`).join("")
    : emptyState("👥", "담당자가 없습니다.<br>단계별 책임자부터 적어 보세요.");
  const names = [...new Set(data.members.flatMap((m) => [m.name, m.dept]).filter(Boolean))];
  $("memberNames").innerHTML = names.map((n) => `<option value="${esc(n)}">`).join("");
}
$("memberForm").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!$("memberName").value.trim()) { toast("이름을 입력해 주세요"); return; }
  upsert(data.members, {
    id: $("memberId").value || uid(), name: $("memberName").value.trim(), dept: $("memberDept").value.trim(),
    role: $("memberRole").value.trim(), stage: $("memberStage").value,
    contact: $("memberContact").value.trim(), memo: $("memberMemo").value.trim(),
  });
  save(); e.target.reset(); $("memberId").value = "";
  $("memberFormWrap").classList.add("hidden"); renderAll(); toast("담당자를 저장했습니다");
});
["memberSearch", "memberStageFilter"].forEach((id) => $(id).addEventListener("input", renderMembers));

/* 평가·점검 */
function renderReviews() {
  const list = [...data.reviews].sort((a, b) => b.date.localeCompare(a.date));
  $("reviewList").innerHTML = list.length ? list.map((r) => `
    <article class="item">
      <div class="item-head"><span class="item-title">${esc(r.type)}</span>
        <span class="badge gray">${fmtDate(r.date)}</span></div>
      <div class="meta">참여 교인 ${r.participants || 0}명 · 관심자 ${r.interests || 0}명 · 성경 연구 ${r.studies || 0}건 · 침례자 ${r.baptisms || 0}명 · 새 일꾼 ${r.workers || 0}명</div>
      ${r.good ? `<div class="field"><b>잘된 점</b> ${esc(r.good)}</div>` : ""}
      ${r.weak ? `<div class="field"><b>약한 단계·보강</b> ${esc(r.weak)}</div>` : ""}
      ${r.memo ? `<div class="body">${esc(r.memo)}</div>` : ""}
      ${itemActions("review", r.id)}
    </article>`).join("")
    : emptyState("🔍", "점검 기록이 없습니다.<br>분기마다 한 번씩 기록해 보세요.");
}
$("reviewForm").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!$("reviewDate").value) { toast("날짜를 입력해 주세요"); return; }
  upsert(data.reviews, {
    id: $("reviewId").value || uid(), date: $("reviewDate").value, type: $("reviewType").value,
    participants: $("reviewParticipants").value, interests: $("reviewInterests").value,
    studies: $("reviewStudies").value, baptisms: $("reviewBaptisms").value, workers: $("reviewWorkers").value,
    good: $("reviewGood").value.trim(), weak: $("reviewWeak").value.trim(), memo: $("reviewMemo").value.trim(),
  });
  save(); e.target.reset(); $("reviewId").value = "";
  $("reviewFormWrap").classList.add("hidden"); renderAll(); toast("점검 기록을 저장했습니다");
});

/* 수정·삭제 */
const EDITORS = {
  plan: { list: () => data.plans, wrap: "planFormWrap", title: "planFormTitle", label: "계획 항목 수정",
    fill: (p) => { $("planId").value = p.id; $("planStage").value = p.stage; $("planCategory").value = p.category;
      $("planStatus").value = p.status; $("planTitle").value = p.title; $("planGoal").value = p.goal || "";
      $("planOwner").value = p.owner || ""; $("planSchedule").value = p.schedule || "";
      $("planBudget").value = p.budget || ""; $("planMemo").value = p.memo || ""; } },
  event: { list: () => data.events, wrap: "eventFormWrap", title: "eventFormTitle", label: "일정 수정",
    fill: (e) => { $("eventId").value = e.id; $("eventDate").value = e.date; $("eventStage").value = e.stage || "";
      $("eventOwner").value = e.owner || ""; $("eventPlace").value = e.place || "";
      $("eventTitle").value = e.title; $("eventMemo").value = e.memo || ""; } },
  member: { list: () => data.members, wrap: "memberFormWrap", title: "memberFormTitle", label: "담당자 수정",
    fill: (m) => { $("memberId").value = m.id; $("memberName").value = m.name; $("memberDept").value = m.dept || "";
      $("memberRole").value = m.role || ""; $("memberStage").value = m.stage || "";
      $("memberContact").value = m.contact || ""; $("memberMemo").value = m.memo || ""; } },
  review: { list: () => data.reviews, wrap: "reviewFormWrap", title: "reviewFormTitle", label: "점검 기록 수정",
    fill: (r) => { $("reviewId").value = r.id; $("reviewDate").value = r.date; $("reviewType").value = r.type;
      $("reviewParticipants").value = r.participants || ""; $("reviewInterests").value = r.interests || "";
      $("reviewStudies").value = r.studies || ""; $("reviewBaptisms").value = r.baptisms || "";
      $("reviewWorkers").value = r.workers || ""; $("reviewGood").value = r.good || "";
      $("reviewWeak").value = r.weak || ""; $("reviewMemo").value = r.memo || ""; } },
};
document.addEventListener("click", (e) => {
  const edit = e.target.closest("[data-edit]"), del = e.target.closest("[data-del]");
  if (edit) {
    const ed = EDITORS[edit.dataset.edit];
    const item = ed.list().find((x) => x.id === edit.dataset.id);
    if (!item) return;
    $(ed.title).textContent = ed.label; ed.fill(item); openForm(ed.wrap);
  }
  if (del) {
    if (!confirm("이 항목을 삭제할까요?")) return;
    removeItem(EDITORS[del.dataset.del].list(), del.dataset.id);
    save(); renderAll(); toast("삭제했습니다");
  }
});

/* 설정·백업 */
function renderSettings() {
  const s = data.settings;
  $("setChurch").value = s.church; $("setYear").value = s.year;
  $("setPastor").value = s.pastor; $("setApproval").value = s.approval; $("setGoal").value = s.goal;
}
$("settingsForm").addEventListener("submit", (e) => {
  e.preventDefault();
  data.settings = {
    church: $("setChurch").value.trim(), year: Number($("setYear").value) || new Date().getFullYear(),
    pastor: $("setPastor").value.trim(), approval: $("setApproval").value, goal: $("setGoal").value.trim(),
  };
  save(); renderAll(); toast("설정을 저장했습니다");
});
$("exportBtn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `churchplanner-${data.settings.year}-${today()}.json`;
  a.click(); URL.revokeObjectURL(a.href);
  toast("JSON 파일을 내보냈습니다");
});
$("importFile").addEventListener("change", async (e) => {
  const file = e.target.files[0]; if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!parsed || typeof parsed !== "object" || !("plans" in parsed)) throw new Error("형식 오류");
    if (!confirm("가져온 내용으로 현재 기록을 바꿀까요?")) return;
    const base = defaultData();
    data = { ...base, ...parsed, settings: { ...base.settings, ...(parsed.settings || {}) } };
    save(); renderAll(); toast("가져오기를 마쳤습니다");
  } catch { toast("파일을 읽을 수 없습니다. JSON 파일인지 확인해 주세요"); }
  e.target.value = "";
});
$("sampleBtn").addEventListener("click", () => {
  const y = data.settings.year;
  data.plans.push(
    { id: uid(), stage: "시작하기", category: "신자 배치·참여", status: "계획 중", title: "10일 집중 기도 기간", goal: "전 교인 참여", owner: "목회자", schedule: "1월", budget: "", memo: "" },
    { id: uid(), stage: "준비하기", category: "프로그램·행사", status: "계획 중", title: "지역사회 건강엑스포", goal: "관심자 30명 발굴", owner: "보건전도부", schedule: "3월", budget: "500000", memo: "" },
    { id: uid(), stage: "심기", category: "신자 배치·참여", status: "계획 중", title: "성경 연구 초대 카드 배포", goal: "신자 20명 참여", owner: "개인전도부", schedule: "연중", budget: "200000", memo: "" },
    { id: uid(), stage: "기르기", category: "프로그램·행사", status: "계획 중", title: "소그룹 성경 연구", goal: "관심자 10명 수강", owner: "성경연구회", schedule: "3-8월", budget: "300000", memo: "" },
    { id: uid(), stage: "추수하기", category: "프로그램·행사", status: "계획 중", title: "전도회", goal: "침례 결심 5명", owner: "전도부", schedule: "9월", budget: "1000000", memo: "" },
    { id: uid(), stage: "보존하기", category: "신자 배치·참여", status: "계획 중", title: "새 신자 멘토 배정", goal: "새 신자마다 멘토 1-2명", owner: "개인전도부", schedule: "연중", budget: "", memo: "" },
  );
  data.events.push({ id: uid(), date: `${y}-09-05`, stage: "추수하기", owner: "전도부", place: "본당", title: "전도회 시작", memo: "" });
  data.members.push({ id: uid(), name: "홍길동", dept: "개인전도부", role: "관심자관리부장", stage: "시작하기", contact: "", memo: "" });
  save(); renderAll(); toast("예시 데이터를 넣었습니다");
});
$("clearBtn").addEventListener("click", () => {
  if (!confirm("모든 기록을 삭제할까요?")) return;
  if (!confirm("정말 삭제하시겠어요? 되돌릴 수 없습니다.")) return;
  data = defaultData(); save(); renderAll(); toast("전체 삭제했습니다");
});

/* 인쇄 */
function buildPrintSheet() {
  const s = data.settings;
  const rows = STAGES.map((st) => {
    const items = data.plans.filter((p) => p.stage === st.name);
    const cell = (cat) => {
      const list = items.filter((p) => p.category === cat);
      return list.length ? "<ul>" + list.map((p) =>
        `<li><b>${esc(p.title)}</b>${p.schedule ? ` (${esc(p.schedule)})` : ""}` +
        `${p.owner ? ` · ${esc(p.owner)}` : ""}${p.budget ? ` · ${fmtMoney(p.budget)}` : ""}` +
        `${p.goal ? `<br>목표: ${esc(p.goal)}` : ""}</li>`).join("") + "</ul>" : "—";
    };
    return `<tr><th>${st.icon} ${st.name}<br><small>${st.desc}</small></th><td>${cell("신자 배치·참여")}</td><td>${cell("프로그램·행사")}</td></tr>`;
  }).join("");
  const events = [...data.events].sort((a, b) => a.date.localeCompare(b.date));
  $("printSheet").innerHTML = `
    <h1>${s.year}년 제자 만들기 전도 계획서</h1>
    <p class="print-meta">${esc(s.church || "")}${s.pastor ? " · 목회자: " + esc(s.pastor) : ""}${s.approval ? " · 교회직원회 승인: " + fmtDate(s.approval) : ""}</p>
    ${s.goal ? `<p><b>연간 목표</b> ${esc(s.goal)}</p>` : ""}
    <table><thead><tr><th style="width:18%">단계</th><th>신자들을 개인 사역에 배치하고 참여시킴</th><th>프로그램과 행사 진행</th></tr></thead>
    <tbody>${rows}</tbody></table>
    ${events.length ? `<h2>연간 일정</h2><table><thead><tr><th>날짜</th><th>일정</th><th>단계</th><th>담당</th><th>장소</th></tr></thead>
      <tbody>${events.map((e) => `<tr><td>${fmtDate(e.date)}</td><td>${esc(e.title)}</td><td>${esc(e.stage || "")}</td><td>${esc(e.owner || "")}</td><td>${esc(e.place || "")}</td></tr>`).join("")}</tbody></table>` : ""}`;
}
function printPlan() { buildPrintSheet(); window.print(); }
$("printBtn").addEventListener("click", printPlan);
$("homePrintBtn").addEventListener("click", printPlan);

function renderAll() {
  renderHome(); renderPlans(); renderEvents(); renderMembers(); renderReviews(); renderSettings();
}
renderAll();

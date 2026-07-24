const STORAGE_KEY = "cavi_optometria_records_v1";
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const state = {
  user: sessionStorage.getItem("cavi_user") || "",
  records: JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"),
  view: "form"
};

function isAdmin() {
  return state.user.trim().toLocaleLowerCase("pt-BR") === "cavi";
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
}

function formatDate(date) {
  if (!date) return "—";
  const [year, month, day] = date.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2800);
}

function enterApp(name) {
  state.user = name.trim();
  sessionStorage.setItem("cavi_user", state.user);
  $("#loginView").classList.add("hidden");
  $("#appView").classList.remove("hidden");
  $("#sidebarName").textContent = state.user;
  $("#attendantName").textContent = state.user;
  $("#userInitial").textContent = state.user.charAt(0).toUpperCase();
  $("#userRole").textContent = isAdmin() ? "Administrador" : "Atendente";
  $$(".admin-only").forEach(el => el.classList.toggle("hidden", !isAdmin()));
  switchView(isAdmin() ? "records" : "form");
}

function logout() {
  sessionStorage.removeItem("cavi_user");
  state.user = "";
  $("#appView").classList.add("hidden");
  $("#loginView").classList.remove("hidden");
  $("#userName").value = "";
  $("#userName").focus();
}

function switchView(view) {
  if (view === "records" && !isAdmin()) view = "form";
  state.view = view;
  $("#formView").classList.toggle("hidden", view !== "form");
  $("#recordsView").classList.toggle("hidden", view !== "records");
  $$(".nav-item").forEach(btn => btn.classList.toggle("active", btn.dataset.view === view));
  if (view === "records") renderRecords();
}

function saveRecords() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.records));
}

function renderRecords() {
  const search = $("#searchRecords").value.trim().toLocaleLowerCase("pt-BR");
  const attendant = $("#filterAttendant").value;
  const today = new Date().toISOString().slice(0, 10);
  const attendants = [...new Set(state.records.map(record => record.attendant))].sort();

  $("#totalRecords").textContent = state.records.length;
  $("#todayRecords").textContent = state.records.filter(record => record.createdAt.slice(0, 10) === today).length;
  $("#totalAttendants").textContent = attendants.length;

  const currentFilter = $("#filterAttendant").value;
  $("#filterAttendant").innerHTML = '<option value="">Todos os atendentes</option>' +
    attendants.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join("");
  $("#filterAttendant").value = currentFilter;

  const filtered = state.records.filter(record => {
    const matchesText = !search || `${record.patientName} ${record.attendant} ${record.phone}`.toLocaleLowerCase("pt-BR").includes(search);
    return matchesText && (!attendant || record.attendant === attendant);
  });

  $("#recordsList").innerHTML = filtered.length ? filtered.map(record => `
    <article class="record-row">
      <div class="patient-cell"><span class="patient-avatar">${escapeHtml(record.patientName.charAt(0).toUpperCase())}</span><div><strong>${escapeHtml(record.patientName)}</strong><small>${escapeHtml(record.phone || "Sem telefone")}</small></div></div>
      <div><strong>${escapeHtml(record.attendant)}</strong><small>Atendente</small></div>
      <div><strong>${formatDate(record.createdAt)}</strong><small>Data do cadastro</small></div>
      <button class="view-btn" data-id="${record.id}">Ver ficha</button>
    </article>`).join("") : `<div class="empty-state"><span>◎</span><strong>Nenhum cadastro encontrado</strong><p>Os novos pacientes aparecerão aqui.</p></div>`;
}

function showRecord(id) {
  const record = state.records.find(item => item.id === id);
  if (!record) return;
  const fields = [
    ["Telefone", record.phone], ["Nascimento", formatDate(record.birthDate)],
    ["CPF", record.cpf], ["Profissão", record.profession], ["Endereço", record.address],
    ["Queixa principal", record.complaint], ["Usa óculos", record.wearsGlasses],
    ["Última consulta", formatDate(record.lastVisit)], ["Histórico", record.history],
    ["OD — grau", `${record.odSph || "—"} / ${record.odCyl || "—"} / ${record.odAxis || "—"} / Ad. ${record.odAdd || "—"}`],
    ["OE — grau", `${record.oeSph || "—"} / ${record.oeCyl || "—"} / ${record.oeAxis || "—"} / Ad. ${record.oeAdd || "—"}`],
    ["Acuidade / DP", `OD ${record.odAcuity || "—"} · OE ${record.oeAcuity || "—"} · DP ${record.pd || "—"}`],
    ["Conduta", record.conduct]
  ];
  $("#recordDetail").innerHTML = `
    <div class="detail-header"><p class="eyebrow">Ficha do paciente</p><h2>${escapeHtml(record.patientName)}</h2><p class="muted">Cadastrado por ${escapeHtml(record.attendant)} em ${formatDate(record.createdAt)}</p></div>
    <div class="detail-grid">${fields.map(([label, value]) => `<div class="detail-item ${String(value || "").length > 55 ? "wide" : ""}"><small>${label}</small><strong>${escapeHtml(value || "—")}</strong></div>`).join("")}</div>`;
  $("#recordDialog").showModal();
}

$("#loginForm").addEventListener("submit", event => {
  event.preventDefault();
  const name = $("#userName").value.trim();
  if (name) enterApp(name);
});

$("#patientForm").addEventListener("submit", event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.currentTarget).entries());
  state.records.unshift({
    ...data,
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    attendant: state.user,
    createdAt: new Date().toISOString()
  });
  saveRecords();
  event.currentTarget.reset();
  showToast("Cadastro salvo com sucesso!");
  window.scrollTo({ top: 0, behavior: "smooth" });
});

$$(".nav-item").forEach(button => button.addEventListener("click", () => switchView(button.dataset.view)));
$("#newRecordBtn").addEventListener("click", () => switchView("form"));
$("#logoutBtn").addEventListener("click", logout);
$("#mobileLogout").addEventListener("click", logout);
$("#searchRecords").addEventListener("input", renderRecords);
$("#filterAttendant").addEventListener("change", renderRecords);
$("#recordsList").addEventListener("click", event => {
  const button = event.target.closest(".view-btn");
  if (button) showRecord(button.dataset.id);
});
$(".dialog-close").addEventListener("click", () => $("#recordDialog").close());
$("#recordDialog").addEventListener("click", event => {
  if (event.target === $("#recordDialog")) $("#recordDialog").close();
});

if (state.user) enterApp(state.user);

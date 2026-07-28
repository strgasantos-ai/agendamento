const SUPABASE_URL = "https://yspkgwxkwuqovqukhdbk.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlzcGtnd3hrd3Vxb3ZxdWtoZGJrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ5MDM3MzAsImV4cCI6MjEwMDQ3OTczMH0.RIaz3q1INmhH93oEMErRm_r9nKpWw8cJhet8pkZ7eUc";
const database = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const appointmentDatabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
});
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

const state = {
  user: localStorage.getItem("cavi_user") || "",
  admin: false,
  records: [],
  view: "form",
  agendaFilter: "all",
  realtimeChannel: null
};

function isAdmin() {
  return state.admin;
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
  setTimeout(() => toast.classList.remove("show"), 3200);
}

function enterApp(name, admin = false) {
  state.user = name.trim();
  state.admin = admin;
  localStorage.setItem("cavi_user", state.user);
  $("#loginView").classList.add("hidden");
  $("#appView").classList.remove("hidden");
  $("#sidebarName").textContent = state.user;
  $("#attendantName").textContent = state.user;
  $("#userInitial").textContent = state.user.charAt(0).toUpperCase();
  $("#userRole").textContent = isAdmin() ? "Administrador" : "Cliente";
  $$(".admin-only").forEach(element => element.classList.toggle("hidden", !isAdmin()));
  $$(".client-only").forEach(element => element.classList.toggle("hidden", isAdmin()));
  switchView(isAdmin() ? "records" : "form");
  if (isAdmin()) {
    subscribeToAppointments();
    refreshRecords();
  }
}

async function logout() {
  if (isAdmin()) await database.auth.signOut();
  if (state.realtimeChannel) {
    await database.removeChannel(state.realtimeChannel);
    state.realtimeChannel = null;
  }
  localStorage.removeItem("cavi_user");
  state.user = "";
  state.admin = false;
  state.records = [];
  $("#appView").classList.add("hidden");
  $("#loginView").classList.remove("hidden");
  $("#loginForm").reset();
  toggleAdminCredentials();
  $("#userName").focus();
}

function switchView(view) {
  if (view === "records" && !isAdmin()) view = "form";
  state.view = view;
  $("#formView").classList.toggle("hidden", view !== "form");
  $("#recordsView").classList.toggle("hidden", view !== "records");
  $$("[data-view]").forEach(button => button.classList.toggle("active", button.dataset.view === view));
  if (view === "records") renderRecords();
}

function mapRecord(record) {
  return {
    id: record.id,
    patientName: record.patient_name,
    phone: record.phone,
    visitDate: record.visit_date,
    visitTime: String(record.visit_time || "").slice(0, 5),
    address: record.address,
    attendant: record.attendant,
    createdAt: record.created_at
  };
}

async function refreshRecords(showMessage = false) {
  if (!isAdmin()) return;
  const { data, error } = await database
    .from("appointments")
    .select("*")
    .order("visit_date", { ascending: true })
    .order("visit_time", { ascending: true });

  if (error) return showToast("Não foi possível carregar a agenda.");
  state.records = data.map(mapRecord);
  if (state.view === "records") renderRecords();
  if (showMessage) showToast("Agenda atualizada.");
}

function subscribeToAppointments() {
  if (state.realtimeChannel) return;
  state.realtimeChannel = database
    .channel("cavi-appointments")
    .on("postgres_changes", { event: "*", schema: "public", table: "appointments" }, payload => {
      refreshRecords();
      if (payload.eventType === "INSERT") showToast("Novo agendamento recebido!");
    })
    .subscribe();
}

function renderRecords() {
  const search = $("#searchRecords").value.trim().toLocaleLowerCase("pt-BR");
  const selectedDate = $("#filterDate").value;
  const today = new Date().toISOString().slice(0, 10);

  $("#totalRecords").textContent = state.records.length;
  $("#todayRecords").textContent = state.records.filter(record => record.visitDate === today).length;
  $("#totalAttendants").textContent = state.records.filter(record => record.visitDate >= today).length;

  const filtered = state.records.filter(record => {
    const matchesSearch = !search || `${record.patientName} ${record.phone || ""} ${record.address}`.toLocaleLowerCase("pt-BR").includes(search);
    const matchesDate = !selectedDate || record.visitDate === selectedDate;
    const matchesQuickFilter = state.agendaFilter === "all" ||
      (state.agendaFilter === "today" && record.visitDate === today) ||
      (state.agendaFilter === "upcoming" && record.visitDate >= today);
    return matchesSearch && matchesDate && matchesQuickFilter;
  });

  $("#filterSummary").innerHTML = selectedDate
    ? `<strong>${filtered.length}</strong> agendamento${filtered.length === 1 ? "" : "s"} em ${formatDate(selectedDate)}`
    : `<strong>${filtered.length}</strong> ${state.agendaFilter === "today" ? "agendamento(s) de hoje" : state.agendaFilter === "upcoming" ? "próxima(s) visita(s)" : "agendamento(s) no total"}`;

  $("#recordsList").innerHTML = filtered.length ? filtered.map(record => `
    <article class="record-row">
      <div class="patient-cell"><span class="patient-avatar">${escapeHtml(record.patientName.charAt(0).toUpperCase())}</span><div><strong>${escapeHtml(record.patientName)}</strong><small>${escapeHtml(record.phone || "Sem telefone")}</small></div></div>
      <div><strong>${formatDate(record.visitDate)} às ${escapeHtml(record.visitTime || "—")}</strong><small>Data da visita</small></div>
      <div class="record-actions"><button class="message-btn" data-message-id="${record.id}" ${record.phone ? "" : "disabled"}>Avisar</button><button class="view-btn" data-id="${record.id}">Ver</button><button class="delete-btn" data-delete-id="${record.id}">Apagar</button></div>
    </article>`).join("") : `<div class="empty-state"><span>◉</span><strong>Nenhum cadastro encontrado</strong><p>Os novos pacientes aparecerão aqui.</p></div>`;
}

function showRecord(id) {
  const record = state.records.find(item => item.id === id);
  if (!record) return;
  const fields = [
    ["Nome", record.patientName],
    ["WhatsApp", record.phone],
    ["Data da visita", formatDate(record.visitDate)],
    ["Horário", record.visitTime],
    ["Endereço", record.address]
  ];
  $("#recordDetail").innerHTML = `
    <div class="detail-header"><p class="eyebrow">Agendamento</p><h2>${escapeHtml(record.patientName)}</h2><p class="muted">Solicitado em ${formatDate(record.createdAt)}</p></div>
    <div class="detail-grid">${fields.map(([label, value]) => `<div class="detail-item ${String(value || "").length > 55 ? "wide" : ""}"><small>${label}</small><strong>${escapeHtml(value || "—")}</strong></div>`).join("")}</div>`;
  $("#recordDialog").showModal();
}

function sendReminder(id) {
  const record = state.records.find(item => item.id === id);
  if (!record?.phone) return showToast("Este agendamento não possui telefone.");
  const digits = record.phone.replace(/\D/g, "");
  const phone = digits.startsWith("55") ? digits : `55${digits}`;
  const message = `Olá, ${record.patientName}! Passando para lembrar seu agendamento no dia ${formatDate(record.visitDate)}, às ${record.visitTime}. Endereço: ${record.address}. Esperamos você!`;
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
}

async function deleteRecord(id) {
  const record = state.records.find(item => item.id === id);
  if (!record || !confirm(`Apagar o agendamento de ${record.patientName}?`)) return;
  const { error } = await database.from("appointments").delete().eq("id", id);
  if (error) return showToast("Não foi possível apagar o agendamento.");
  state.records = state.records.filter(item => item.id !== id);
  renderRecords();
  showToast("Agendamento apagado.");
}

function toggleAdminCredentials() {
  const admin = $("#userName").value.trim().toLocaleLowerCase("pt-BR") === "cavi";
  $("#adminCredentials").classList.toggle("hidden", !admin);
  $("#adminEmail").required = admin;
  $("#adminPassword").required = admin;
}

$("#userName").addEventListener("input", toggleAdminCredentials);
$("#loginForm").addEventListener("submit", async event => {
  event.preventDefault();
  const name = $("#userName").value.trim();
  if (!name) return;

  if (name.toLocaleLowerCase("pt-BR") === "cavi") {
    const submitButton = event.currentTarget.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    const { error } = await database.auth.signInWithPassword({
      email: $("#adminEmail").value.trim(),
      password: $("#adminPassword").value
    });
    submitButton.disabled = false;
    if (error) return showToast("E-mail ou senha da conta Cavi inválidos.");
    enterApp("Cavi", true);
    return;
  }
  enterApp(name, false);
});

$("#patientForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const submitButton = form.querySelector('button[type="submit"]');
  const data = Object.fromEntries(new FormData(form).entries());
  submitButton.disabled = true;

  const { error } = await appointmentDatabase.from("appointments").insert({
    patient_name: data.patientName,
    phone: data.phone,
    visit_date: data.visitDate,
    visit_time: data.visitTime,
    address: data.address,
    attendant: state.user
  });

  submitButton.disabled = false;
  if (error) return showToast("Não foi possível enviar. Tente novamente.");
  form.reset();
  showToast(isAdmin() ? "Cliente cadastrado com sucesso!" : "Agendamento enviado com sucesso!");
  if (isAdmin()) {
    await refreshRecords();
    switchView("records");
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
});

$$("[data-view]").forEach(button => button.addEventListener("click", () => switchView(button.dataset.view)));
$("#logoutBtn").addEventListener("click", logout);
$("#mobileLogout").addEventListener("click", logout);
$("#searchRecords").addEventListener("input", renderRecords);
$("#refreshRecordsBtn").addEventListener("click", () => refreshRecords(true));
$$(".stat-card").forEach(card => card.addEventListener("click", () => {
  state.agendaFilter = card.dataset.agendaFilter;
  $("#filterDate").value = "";
  $$(".stat-card").forEach(item => item.classList.toggle("active", item === card));
  renderRecords();
}));
$("#filterDate").addEventListener("change", () => {
  state.agendaFilter = "all";
  $$(".stat-card").forEach(item => item.classList.toggle("active", item.dataset.agendaFilter === "all"));
  renderRecords();
});
$("#clearDateFilter").addEventListener("click", () => {
  $("#filterDate").value = "";
  state.agendaFilter = "all";
  $$(".stat-card").forEach(item => item.classList.toggle("active", item.dataset.agendaFilter === "all"));
  renderRecords();
});
$("#recordsList").addEventListener("click", event => {
  const viewButton = event.target.closest(".view-btn");
  if (viewButton) showRecord(viewButton.dataset.id);
  const messageButton = event.target.closest(".message-btn");
  if (messageButton) sendReminder(messageButton.dataset.messageId);
  const deleteButton = event.target.closest(".delete-btn");
  if (deleteButton) deleteRecord(deleteButton.dataset.deleteId);
});
$(".dialog-close").addEventListener("click", () => $("#recordDialog").close());
$("#recordDialog").addEventListener("click", event => {
  if (event.target === $("#recordDialog")) $("#recordDialog").close();
});

async function restoreSession() {
  const { data: { session } } = await database.auth.getSession();
  if (session) {
    enterApp("Cavi", true);
  } else if (state.user && state.user.toLocaleLowerCase("pt-BR") !== "cavi") {
    enterApp(state.user, false);
  }
}

restoreSession();

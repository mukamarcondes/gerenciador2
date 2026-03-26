document.addEventListener("DOMContentLoaded", async () => {
  const menuToggleHome = document.getElementById("menuToggleHome");
  const sidePanelHome = document.getElementById("sidePanelHome");
  const btnSairHome = document.getElementById("btnSairHome");
  const docUserHome = document.getElementById("docUserHome");

  const tipoUsuario = localStorage.getItem("tipoUsuario") || "user";
  const usuarioAtual = localStorage.getItem("usuarioEmail") || "usuario";
  const nomeExibicao = usuarioAtual.charAt(0).toUpperCase() + usuarioAtual.slice(1);

  if (docUserHome) {
    docUserHome.innerHTML = `<strong>${nomeExibicao}</strong><br>${tipoUsuario}`;
  }

  if (menuToggleHome && sidePanelHome) {
    menuToggleHome.addEventListener("click", (event) => {
      event.stopPropagation();
      sidePanelHome.classList.toggle("hidden");
    });
  }

  if (btnSairHome) {
    btnSairHome.addEventListener("click", () => {
      localStorage.removeItem("tipoUsuario");
      localStorage.removeItem("usuarioEmail");
      window.location.href = "index.html";
    });
  }

  document.addEventListener("click", (event) => {
    if (sidePanelHome && menuToggleHome && !sidePanelHome.contains(event.target) && event.target !== menuToggleHome && !menuToggleHome.contains(event.target)) {
      sidePanelHome.classList.add("hidden");
    }
  });

  function formatDate(text) {
    return text || "-";
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function renderResumo(empresas, usados) {
    let livres = 0;
    let reservados = 0;
    let ocupadosDisponiveis = 0;
    let ativados = 0;
    let desativados = 0;

    empresas.forEach((item) => {
      if (item.status === "livre") livres++;
      if (item.status === "reservado") reservados++;
      if (item.status === "ocupado") ocupadosDisponiveis++;
    });

    usados.forEach((item) => {
      if (item.ativo === "ativado") ativados++;
      if (item.ativo === "desativado") desativados++;
    });

    setText("homeCountLivre", livres);
    setText("homeCountReservado", reservados);
    setText("homeCountOcupado", ocupadosDisponiveis + usados.length);
    setText("homeCountUsados", usados.length);

    const resumo = document.getElementById("homeResumoRapido");
    if (!resumo) return;

    resumo.innerHTML = `
      <div class="home-summary-item"><strong>Total de números:</strong><span>${empresas.length + usados.length}</span></div>
      <div class="home-summary-item"><strong>Usados ativados:</strong><span>${ativados}</span></div>
      <div class="home-summary-item"><strong>Usados desativados:</strong><span>${desativados}</span></div>
      <div class="home-summary-item"><strong>Última atualização em disponíveis:</strong><span>${formatDate(empresas[empresas.length - 1]?.data_alteracao || empresas[empresas.length - 1]?.dataAlteracao)}</span></div>
      <div class="home-summary-item"><strong>Última atualização em usados:</strong><span>${formatDate(usados[usados.length - 1]?.data_alteracao || usados[usados.length - 1]?.dataAlteracao)}</span></div>
    `;
  }

  function traduzirAcao(action) {
    const mapa = {
      create: "Número criado",
      update_status: "Status alterado",
      move_to_usados: "Movido para usados",
      update_observacao: "Observação alterada",
      update_operadora: "Operadora alterada",
      update_responsavel: "Responsável alterado",
      update_empresa: "Empresa alterada",
      desativar: "Número desativado",
      reativar: "Número reativado",
      reativar_para_livres: "Reativado para livres",
      reativado_de_usados: "Retornado de usados",
      delete: "Número excluído",
      delete_all: "Exclusão em massa",
      bulk_update: "Edição em massa",
      bulk_import: "Importação em lote"
    };
    return mapa[action] || action || "Alteração";
  }

  function renderRecentes(logs) {
    const container = document.getElementById("homeRecentes");
    if (!container) return;

    if (!logs.length) {
      container.innerHTML = `<div class="home-activity-empty">Nenhuma atividade recente encontrada.</div>`;
      return;
    }

    container.innerHTML = logs.slice(0, 6).map((log) => `
      <div class="home-activity-item">
        <strong>${traduzirAcao(log.action)}</strong>
        <span>${log.actor || "local"} • ${log.created_at || "-"}</span>
      </div>
    `).join("");
  }

  try {
    const [empresas, usados, logs] = await Promise.all([
      window.appDb.list("empresas", { order: "id.asc" }),
      window.appDb.list("usados", { order: "id.asc" }),
      window.appDb.list("audit_logs", { order: "created_at.desc" }).catch(() => [])
    ]);

    renderResumo(empresas, usados);
    renderRecentes(logs);
  } catch (error) {
    console.error(error);
    const resumo = document.getElementById("homeResumoRapido");
    const recentes = document.getElementById("homeRecentes");
    if (resumo) resumo.innerHTML = `<div class="home-activity-empty">Não foi possível carregar os resumos.</div>`;
    if (recentes) recentes.innerHTML = `<div class="home-activity-empty">Não foi possível carregar a atividade recente.</div>`;
  }
});

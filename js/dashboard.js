document.addEventListener("DOMContentLoaded", () => {
  let chartStatus = null;
  let chartOperadora = null;
  let chartUsados = null;
  let chartResponsavel = null;
  let chartCidade = null;
  let chartStatusOperadora = null;
  let empresasCache = [];
  let usadosCache = [];
  let ultimoDashboard = { empresas: [], usados: [] };

  function mapEmpresa(row) {
    return {
      id: row.id,
      ddd: row.ddd || "",
      cidade: row.cidade || "",
      operadora: row.operadora || "",
      number: row.number || "",
      status: row.status || "livre",
      dataAlteracao: row.data_alteracao || ""
    };
  }

  function mapUsado(row) {
    return {
      id: row.id,
      ddd: row.ddd || "",
      cidade: row.cidade || "",
      operadora: row.operadora || "",
      number: row.number || "",
      responsavel: row.responsavel || "",
      empresa: row.empresa || "",
      ativo: row.ativo || "ativado",
      observacao: row.observacao || "",
      dataAlteracao: row.data_alteracao || ""
    };
  }

  function normalizarTexto(valor) {
    return (valor || "").toString().trim().toLowerCase();
  }

  function normalizarOperadora(operadora) {
    if (!operadora) return null;
    const valor = operadora.trim().toLowerCase();
    if (valor === "tip") return "TIP";
    if (valor === "algar") return "Algar";
    if (valor === "conectel") return "Conectel";
    return operadora.trim();
  }

  function parseDataBR(valor) {
    if (!valor || typeof valor !== "string") return null;
    const match = valor.match(/^(\d{2})\/(\d{2})\/(\d{4}),?\s*(\d{2}):(\d{2})(?::(\d{2}))?/);
    if (!match) return null;
    const [, dd, mm, yyyy, hh, min, ss] = match;
    return new Date(Number(yyyy), Number(mm) - 1, Number(dd), Number(hh), Number(min), Number(ss || 0));
  }

  function preencherSelect(select, valores, labelPadrao) {
    if (!select) return;
    const valorAtual = select.value;
    select.innerHTML = `<option value="">${labelPadrao}</option>`;
    [...new Set(valores.filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, "pt-BR"))
      .forEach((valor) => {
        const option = document.createElement("option");
        option.value = valor;
        option.textContent = valor;
        select.appendChild(option);
      });
    select.value = valorAtual;
  }

  function atualizarOpcoesFiltros() {
    preencherSelect(document.getElementById("filtroOperadora"), [...empresasCache.map((item) => item.operadora), ...usadosCache.map((item) => item.operadora)], "Todas as operadoras");
    preencherSelect(document.getElementById("filtroCidade"), [...empresasCache.map((item) => item.cidade), ...usadosCache.map((item) => item.cidade)], "Todas as cidades");
    preencherSelect(document.getElementById("filtroResponsavel"), usadosCache.map((item) => item.responsavel), "Todos os responsáveis");
    preencherSelect(document.getElementById("filtroEmpresa"), usadosCache.map((item) => item.empresa), "Todas as empresas");
  }

  function renderGraficoStatus(livre, reservado, ocupado) {
    const ctx = document.getElementById("graficoStatus")?.getContext("2d");
    if (!ctx) return;
    if (chartStatus) chartStatus.destroy();
    chartStatus = new Chart(ctx, {
      type: "doughnut",
      data: {
        labels: ["Livres", "Reservados", "Ocupados"],
        datasets: [{
          data: [livre, reservado, ocupado],
          backgroundColor: ["#93C5FD", "#3B82F6", "#1E3A8A"],
          borderWidth: 2
        }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } } }
    });
  }

  function renderGraficoOperadora(empresas, usados) {
    const operadoras = {};
    [...empresas, ...usados].forEach((item) => {
      const operadora = normalizarOperadora(item.operadora);
      if (!operadora) return;
      operadoras[operadora] = (operadoras[operadora] || 0) + 1;
    });

    const labels = Object.keys(operadoras);
    const dados = Object.values(operadoras);
    const ctx = document.getElementById("graficoOperadora")?.getContext("2d");
    if (!ctx) return;
    if (chartOperadora) chartOperadora.destroy();
    chartOperadora = new Chart(ctx, {
      type: "bar",
      data: {
        labels: labels.length ? labels : ["Sem dados"],
        datasets: [{
          label: "Quantidade",
          data: dados.length ? dados : [0],
          backgroundColor: ["#1E3A8A", "#3B82F6", "#93C5FD"],
          borderWidth: 1
        }]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { x: { beginAtZero: true } }
      }
    });
  }

  function renderGraficoUsados(ativado, desativado) {
    const ctx = document.getElementById("graficoUsados")?.getContext("2d");
    if (!ctx) return;
    if (chartUsados) chartUsados.destroy();
    chartUsados = new Chart(ctx, {
      type: "pie",
      data: {
        labels: ["Ativados", "Desativados"],
        datasets: [{
          data: [ativado, desativado],
          backgroundColor: ["#1E3A8A", "#60A5FA"],
          borderWidth: 2
        }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } } }
    });
  }

  function renderGraficoResponsavel(usados) {
    const responsaveis = {};
    usados.forEach((u) => {
      if (u.responsavel) responsaveis[u.responsavel] = (responsaveis[u.responsavel] || 0) + 1;
    });
    const labels = Object.keys(responsaveis);
    const dados = Object.values(responsaveis);
    const ctx = document.getElementById("graficoResponsavel")?.getContext("2d");
    if (!ctx) return;
    if (chartResponsavel) chartResponsavel.destroy();
    chartResponsavel = new Chart(ctx, {
      type: "bar",
      data: {
        labels: labels.length ? labels : ["Sem dados"],
        datasets: [{
          label: "Números Atribuídos",
          data: dados.length ? dados : [0],
          backgroundColor: "#60A5FA",
          borderWidth: 1
        }]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { x: { beginAtZero: true, ticks: { stepSize: 1 } } }
      }
    });
  }

  function renderGraficoCidade(empresas, usados) {
    const cidades = {};
    [...empresas, ...usados].forEach((item) => {
      if (item.cidade) cidades[item.cidade] = (cidades[item.cidade] || 0) + 1;
    });
    const top10 = Object.entries(cidades).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const labels = top10.map((item) => item[0]);
    const dados = top10.map((item) => item[1]);
    const ctx = document.getElementById("graficoCidade")?.getContext("2d");
    if (!ctx) return;
    if (chartCidade) chartCidade.destroy();
    chartCidade = new Chart(ctx, {
      type: "bar",
      data: {
        labels: labels.length ? labels : ["Sem dados"],
        datasets: [{
          label: "Quantidade",
          data: dados.length ? dados : [0],
          backgroundColor: "#1E3A8A",
          borderWidth: 1
        }]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { x: { beginAtZero: true, ticks: { stepSize: 1 } } }
      }
    });
  }

  function renderGraficoStatusOperadora(empresas, usados) {
    const statusOperadora = {
      TIP: { livre: 0, reservado: 0, ocupado: 0 },
      Algar: { livre: 0, reservado: 0, ocupado: 0 },
      Conectel: { livre: 0, reservado: 0, ocupado: 0 }
    };

    empresas.forEach((emp) => {
      const operadora = normalizarOperadora(emp.operadora);
      if (!operadora || !statusOperadora[operadora]) return;
      if (emp.status === "livre") statusOperadora[operadora].livre++;
      if (emp.status === "reservado") statusOperadora[operadora].reservado++;
      if (emp.status === "ocupado") statusOperadora[operadora].ocupado++;
    });

    usados.forEach((uso) => {
      const operadora = normalizarOperadora(uso.operadora);
      if (!operadora || !statusOperadora[operadora]) return;
      statusOperadora[operadora].ocupado++;
    });

    const ctx = document.getElementById("graficoStatusOperadora")?.getContext("2d");
    if (!ctx) return;
    if (chartStatusOperadora) chartStatusOperadora.destroy();
    chartStatusOperadora = new Chart(ctx, {
      type: "bar",
      data: {
        labels: Object.keys(statusOperadora),
        datasets: [
          { label: "Livres", data: Object.values(statusOperadora).map((s) => s.livre), backgroundColor: "#1E3A8A", borderWidth: 1 },
          { label: "Reservados", data: Object.values(statusOperadora).map((s) => s.reservado), backgroundColor: "#3B82F6", borderWidth: 1 },
          { label: "Ocupados", data: Object.values(statusOperadora).map((s) => s.ocupado), backgroundColor: "#93C5FD", borderWidth: 1 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom" } },
        scales: { y: { stacked: true, beginAtZero: true, ticks: { stepSize: 1 } }, x: { stacked: true } }
      }
    });
  }

  function atualizarDashboard(empresas, usados) {
    ultimoDashboard = { empresas: [...empresas], usados: [...usados] };
    let livre = 0;
    let reservado = 0;
    let ocupado = 0;

    empresas.forEach((emp) => {
      if (emp.status === "livre") livre++;
      if (emp.status === "reservado") reservado++;
      if (emp.status === "ocupado") ocupado++;
    });

    const totalUsados = usados.length;
    let ativado = 0;
    let desativado = 0;

    usados.forEach((u) => {
      if (u.ativo === "ativado") ativado++;
      if (u.ativo === "desativado") desativado++;
    });

    document.getElementById("countLivre").textContent = livre;
    document.getElementById("countReservado").textContent = reservado;
    document.getElementById("countOcupado").textContent = ocupado + totalUsados;
    document.getElementById("countTotal").textContent = empresas.length + usados.length;

    renderGraficoStatus(livre, reservado, ocupado + totalUsados);
    renderGraficoOperadora(empresas, usados);
    renderGraficoUsados(ativado, desativado);
    renderGraficoResponsavel(usados);
    renderGraficoCidade(empresas, usados);
    renderGraficoStatusOperadora(empresas, usados);
  }

  function aplicarFiltros() {
    const filtroOperadora = normalizarTexto(document.getElementById("filtroOperadora")?.value);
    const filtroCidade = normalizarTexto(document.getElementById("filtroCidade")?.value);
    const filtroResponsavel = normalizarTexto(document.getElementById("filtroResponsavel")?.value);
    const filtroEmpresa = normalizarTexto(document.getElementById("filtroEmpresa")?.value);
    const filtroPeriodo = document.getElementById("filtroPeriodo")?.value || "";
    const filtroBusca = normalizarTexto(document.getElementById("filtroBusca")?.value);
    const agora = new Date();
    const inicioHoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());

    function dentroDoPeriodo(dataTexto) {
      if (!filtroPeriodo) return true;
      const data = parseDataBR(dataTexto);
      if (!data) return false;
      if (filtroPeriodo === "hoje") return data >= inicioHoje;
      const dias = Number(filtroPeriodo);
      if (Number.isNaN(dias)) return true;
      return ((agora - data) / (1000 * 60 * 60 * 24)) <= dias;
    }

    function combinaBusca(item) {
      if (!filtroBusca) return true;
      return [item.number, item.cidade, item.operadora, item.responsavel, item.empresa, item.observacao, item.status, item.ativo]
        .some((campo) => normalizarTexto(campo).includes(filtroBusca));
    }

    const empresas = empresasCache.filter((item) => {
      if (filtroOperadora && normalizarTexto(item.operadora) !== filtroOperadora) return false;
      if (filtroCidade && normalizarTexto(item.cidade) !== filtroCidade) return false;
      if (!dentroDoPeriodo(item.dataAlteracao)) return false;
      return combinaBusca(item);
    });

    const usados = usadosCache.filter((item) => {
      if (filtroOperadora && normalizarTexto(item.operadora) !== filtroOperadora) return false;
      if (filtroCidade && normalizarTexto(item.cidade) !== filtroCidade) return false;
      if (filtroResponsavel && normalizarTexto(item.responsavel) !== filtroResponsavel) return false;
      if (filtroEmpresa && normalizarTexto(item.empresa) !== filtroEmpresa) return false;
      if (!dentroDoPeriodo(item.dataAlteracao)) return false;
      return combinaBusca(item);
    });

    const ativos = [
      filtroOperadora && `Operadora: ${document.getElementById("filtroOperadora").value}`,
      filtroCidade && `Cidade: ${document.getElementById("filtroCidade").value}`,
      filtroResponsavel && `Responsável: ${document.getElementById("filtroResponsavel").value}`,
      filtroEmpresa && `Empresa: ${document.getElementById("filtroEmpresa").value}`,
      filtroPeriodo && `Período: ${document.getElementById("filtroPeriodo").selectedOptions[0].textContent}`,
      filtroBusca && `Busca: ${document.getElementById("filtroBusca").value}`
    ].filter(Boolean);

    const resumo = document.getElementById("resumoFiltrosDashboard");
    if (resumo) {
      resumo.textContent = ativos.length ? `Filtros ativos: ${ativos.join(" | ")}` : "Sem filtros aplicados";
    }

    atualizarDashboard(empresas, usados);
  }

  function exportarRelatorio() {
    const filtros = document.getElementById("resumoFiltrosDashboard")?.textContent || "Sem filtros aplicados";
    const totalCidades = new Set([...ultimoDashboard.empresas, ...ultimoDashboard.usados].map((item) => item.cidade).filter(Boolean)).size;
    const totalOperadoras = new Set([...ultimoDashboard.empresas, ...ultimoDashboard.usados].map((item) => item.operadora).filter(Boolean)).size;
    const totalResponsaveis = new Set(ultimoDashboard.usados.map((item) => item.responsavel).filter(Boolean)).size;

    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Relatorio do Dashboard</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 0; padding: 32px; color: #1f2937; background: #ffffff; }
    h1 { margin: 0 0 8px; color: #2563eb; }
    .meta { color: #4b5563; margin-bottom: 20px; }
    .cards { display: grid; grid-template-columns: repeat(2, minmax(220px, 1fr)); gap: 16px; margin: 24px 0; }
    .card { border: 1px solid #dbe4f0; border-radius: 18px; padding: 18px; }
    .valor { font-size: 32px; font-weight: 700; color: #1d4ed8; margin-bottom: 6px; }
    .label { font-size: 15px; color: #374151; }
    .bloco { margin-top: 18px; padding: 16px; border-radius: 14px; background: #f8fafc; border: 1px solid #e5e7eb; }
    ul { margin: 8px 0 0; padding-left: 18px; }
  </style>
</head>
<body>
  <h1>Relatorio do Dashboard</h1>
  <div class="meta">Gerado em ${new Date().toLocaleString("pt-BR")}</div>
  <div class="cards">
    <div class="card"><div class="valor">${document.getElementById("countLivre")?.textContent || "0"}</div><div class="label">Números Livres</div></div>
    <div class="card"><div class="valor">${document.getElementById("countReservado")?.textContent || "0"}</div><div class="label">Números Reservados</div></div>
    <div class="card"><div class="valor">${document.getElementById("countOcupado")?.textContent || "0"}</div><div class="label">Números Ocupados</div></div>
    <div class="card"><div class="valor">${document.getElementById("countTotal")?.textContent || "0"}</div><div class="label">Total de Números</div></div>
  </div>
  <div class="bloco"><strong>Filtros aplicados:</strong><br>${filtros}</div>
  <div class="bloco">
    <strong>Resumo da visão atual</strong>
    <ul>
      <li>${ultimoDashboard.empresas.length} registros em disponíveis considerados na análise</li>
      <li>${ultimoDashboard.usados.length} registros em usados considerados na análise</li>
      <li>${totalCidades} cidade(s) no recorte atual</li>
      <li>${totalOperadoras} operadora(s) no recorte atual</li>
      <li>${totalResponsaveis} responsável(is) no recorte atual</li>
    </ul>
  </div>
</body>
</html>`;

    const janela = window.open("", "_blank", "width=960,height=720");
    if (!janela) return;
    janela.document.open();
    janela.document.write(html);
    janela.document.close();
    janela.focus();
    setTimeout(() => {
      janela.print();
    }, 300);
  }

  async function carregarDados() {
    empresasCache = (await window.appDb.list("empresas", { order: "id.asc" })).map(mapEmpresa);
    usadosCache = (await window.appDb.list("usados", { order: "id.asc" })).map(mapUsado);
    atualizarOpcoesFiltros();
    aplicarFiltros();
  }

  const menuToggleDashboard = document.getElementById("menuToggleDashboard");
  const sidePanelDashboard = document.getElementById("sidePanelDashboard");
  const btnSairDashboard = document.getElementById("btnSairDashboard");
  const docUserDashboard = document.getElementById("docUserDashboard");
  const btnAplicarFiltrosDashboard = document.getElementById("btnAplicarFiltrosDashboard");
  const btnLimparFiltrosDashboard = document.getElementById("btnLimparFiltrosDashboard");
  const btnRelatorioDashboard = document.getElementById("btnRelatorioDashboard");

  if (docUserDashboard) {
    const tipoUsuario = localStorage.getItem("tipoUsuario") || "user";
    const usuarioAtual = localStorage.getItem("usuarioEmail") || "usuario";
    const nomeExibicao = usuarioAtual.charAt(0).toUpperCase() + usuarioAtual.slice(1);
    docUserDashboard.innerHTML = `<strong>${nomeExibicao}</strong><br>${tipoUsuario}`;
  }

  if (menuToggleDashboard && sidePanelDashboard) {
    menuToggleDashboard.addEventListener("click", (event) => {
      event.stopPropagation();
      sidePanelDashboard.classList.toggle("hidden");
    });
  }

  if (btnSairDashboard) {
    btnSairDashboard.addEventListener("click", () => {
      localStorage.removeItem("tipoUsuario");
      localStorage.removeItem("usuarioEmail");
      window.location.href = "index.html";
    });
  }

  document.addEventListener("click", (event) => {
    if (sidePanelDashboard && menuToggleDashboard && !sidePanelDashboard.contains(event.target) && event.target !== menuToggleDashboard && !menuToggleDashboard.contains(event.target)) {
      sidePanelDashboard.classList.add("hidden");
    }
  });

  if (btnAplicarFiltrosDashboard) {
    btnAplicarFiltrosDashboard.addEventListener("click", aplicarFiltros);
  }

  if (btnLimparFiltrosDashboard) {
    btnLimparFiltrosDashboard.addEventListener("click", () => {
      ["filtroOperadora", "filtroCidade", "filtroResponsavel", "filtroEmpresa", "filtroPeriodo", "filtroBusca"].forEach((id) => {
        const campo = document.getElementById(id);
        if (campo) campo.value = "";
      });
      aplicarFiltros();
    });
  }

  if (btnRelatorioDashboard) {
    btnRelatorioDashboard.addEventListener("click", exportarRelatorio);
  }

  carregarDados().catch((error) => {
    console.error(error);
  });
});

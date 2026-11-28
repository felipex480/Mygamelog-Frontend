document.addEventListener("DOMContentLoaded", () => {
  const API_BASE = (window.GAMELOG_API_URL || "").replace(/\/$/, "");
  const API_JOGOS = `${API_BASE}/jogos`;

  const formJogo = document.getElementById("formJogo");
  const listaJogosContainer = document.getElementById("listaJogos");
  const mensagemVazia = document.getElementById("mensagemVazia");
  const inputIdEdicao = document.getElementById("idJogoEdicao");
  const btnSalvarJogo = document.getElementById("btnSalvarJogo");
  const elModal = document.getElementById("modalJogo");
  const modalJogo = new bootstrap.Modal(elModal);
  const elConfirmar = document.getElementById("modalConfirmar");
  const modalConfirmar = new bootstrap.Modal(elConfirmar);

  const jogosCache = new Map();
  let capaBase64 = ""; // capa escolhida como arquivo, já reduzida e convertida em texto

  const statusMap = {
    naoIniciado: "Não Iniciado",
    jogando: "Jogando Atualmente",
    parado: "Pausado/Abandonado",
    completo: "Completo/Platinado"
  };

  const badgeMap = { naoIniciado: "bg-secondary", jogando: "bg-primary", parado: "bg-warning", completo: "bg-success" };

  const generoMap = {
    acao: "Ação", rpg: "RPG", estrategia: "Estratégia",
    fps: "FPS/Shooter", aventura: "Aventura", esporte: "Esporte",
    simulacao: "Simulação", terror: "Terror", outro: "Outro"
  };

  const escapar = (valor) => String(valor ?? "").replace(/[&<>"']/g, (caractere) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[caractere]);

  // Notificações personalizadas
  const areaNotificacoes = document.createElement("div");
  areaNotificacoes.className = "gamelog-notificacoes";
  areaNotificacoes.setAttribute("aria-live", "polite");
  document.body.appendChild(areaNotificacoes);

  function mostrarNotificacao(mensagem, tipo = "sucesso") {
    const notificacao = document.createElement("div");
    notificacao.className = `gamelog-toast toast-${tipo}`;

    const icone = document.createElement("span");
    icone.className = "toast-icone";
    icone.textContent = { sucesso: "✓", erro: "✕", aviso: "⏳" }[tipo] || "•";

    const texto = document.createElement("span");
    texto.className = "toast-mensagem";
    texto.textContent = mensagem;

    notificacao.append(icone, texto);
    areaNotificacoes.appendChild(notificacao);

    setTimeout(() => {
      notificacao.classList.add("toast-saindo");
      setTimeout(() => notificacao.remove(), 300);
    }, 4000);
  }

  async function requisicao(url, opcoes = {}) {
    const resposta = await fetch(url, {
      ...opcoes,
      headers: { "Content-Type": "application/json", ...(opcoes.headers || {}) }
    });

    const texto = await resposta.text();
    let dados = null;

    if (texto) {
      try { dados = JSON.parse(texto); } catch { dados = texto; }
    }

    if (!resposta.ok) {
      throw new Error(dados?.erro || dados?.mensagem || dados?.message || `Erro HTTP ${resposta.status}`);
    }

    return dados;
  }

  function obterLista(dados) {
    if (Array.isArray(dados)) return dados;
    if (Array.isArray(dados?.jogos)) return dados.jogos;
    if (Array.isArray(dados?.dados)) return dados.dados;
    if (Array.isArray(dados?.data)) return dados.data;
    return [];
  }

  function mostrarMensagemVazia(mostrar) {
    mensagemVazia.style.display = mostrar ? "block" : "none";
  }

  function renderizarJogos(jogos) {
    jogosCache.clear();
    listaJogosContainer.querySelectorAll(".cartao-jogo").forEach((item) => item.remove());
    mostrarMensagemVazia(jogos.length === 0);

    jogos.forEach((jogo) => {
      const id = jogo._id ?? jogo.id;
      if (id === undefined || id === null) return;

      jogosCache.set(String(id), jogo);

      const plataformas = Array.isArray(jogo.plataformas) ? jogo.plataformas.join(", ") : "N/A";
      const modos = Array.isArray(jogo.modosJogo) ? jogo.modosJogo.join(", ") : "N/A";
      const status = statusMap[jogo.statusConclusao] || jogo.statusConclusaoDisplay || jogo.statusConclusao || "N/A";
      const classeStatus = badgeMap[jogo.statusConclusao] || "bg-secondary";
      const proximo = { naoIniciado: ["jogando", "▶ Jogar"], parado: ["jogando", "▶ Retomar"], jogando: ["completo", "✓ Concluir"] }[jogo.statusConclusao];
      const btnRapido = proximo ? `<button type="button" class="btn btn-secondary btn-sm btn-status" data-id="${escapar(id)}" data-status="${proximo[0]}">${proximo[1]}</button>` : "";
      const capa = jogo.capa ? `<img src="${escapar(jogo.capa)}" class="game-cover" alt="Capa de ${escapar(jogo.titulo)}">` : `<div class="game-cover capa-vazia">🎮</div>`;

      const coluna = document.createElement("div");
      coluna.className = "col-12 col-md-6 col-lg-4 mb-4 cartao-jogo";
      coluna.innerHTML = `
        <div class="game-card">
          ${capa}
          <h4>${escapar(jogo.titulo)} (${escapar(jogo.anoLancamento || "????")})</h4>
          <p><strong>Desenvolvedora:</strong> ${escapar(jogo.desenvolvedora || "Desconhecida")}</p>
          <p><strong>Gênero:</strong> ${escapar(jogo.genero || "N/A")}</p>
          <p><strong>Plataformas:</strong> ${escapar(plataformas)}</p>
          <p><strong>Modos:</strong> ${escapar(modos)}</p>
          <p><strong>Mídia:</strong> ${escapar(jogo.midia || "N/A")}</p>
          <p><strong>Status:</strong> <span class="badge ${classeStatus}">${escapar(status)}</span></p>
          <p><strong>Tempo de Jogo:</strong> ${jogo.tempoJogo === 0 || jogo.tempoJogo ? escapar(jogo.tempoJogo) : "—"}</p>
          <p><strong>Nota:</strong> ${jogo.nota === 0 || jogo.nota ? escapar(jogo.nota) : "Sem nota"}</p>
          ${jogo.anotacoes ? `<p class="anotacoes"><strong>Anotações:</strong> ${escapar(jogo.anotacoes)}</p>` : ""}
          <div class="text-end mt-3 d-flex flex-wrap justify-content-end gap-2">
            ${btnRapido}
            <button type="button" class="btn btn-primary btn-sm btn-editar" data-id="${escapar(id)}">Editar</button>
            <button type="button" class="btn btn-delete btn-sm btn-remover" data-id="${escapar(id)}">Remover</button>
          </div>
        </div>`;

      listaJogosContainer.appendChild(coluna);
    });
  }

  let todosJogos = [];
  let primeiraCarga = true;
  const filtros = { busca: "", status: "todos", ordem: "recentes" };

  function atualizarColecao() {
    const total = todosJogos.length;
    const contar = (st) => todosJogos.filter((j) => j.statusConclusao === st).length;
    const horas = todosJogos.reduce((soma, j) => soma + (Number(j.tempoJogo) || 0), 0);
    const notas = todosJogos.map((j) => Number(j.nota)).filter((n) => n > 0);
    const media = notas.length ? (notas.reduce((a, b) => a + b, 0) / notas.length).toFixed(1) : "—";
    document.getElementById("resumoColecao").innerHTML = [
      ["Jogos", total], ["Jogando", contar("jogando")], ["Completos", contar("completo")], ["Horas jogadas", horas], ["Nota média", media]
    ].map(([rotulo, valor]) => `<div class="resumo-item"><strong>${valor}</strong><span>${rotulo}</span></div>`).join("");

    const termo = filtros.busca.trim().toLowerCase();
    const ordenar = {
      recentes: () => 0,
      nota: (a, b) => (Number(b.nota) || 0) - (Number(a.nota) || 0),
      horas: (a, b) => (Number(b.tempoJogo) || 0) - (Number(a.tempoJogo) || 0),
      titulo: (a, b) => String(a.titulo).localeCompare(String(b.titulo), "pt-BR")
    };
    const visiveis = todosJogos
      .filter((j) => filtros.status === "todos" || j.statusConclusao === filtros.status)
      .filter((j) => !termo || `${j.titulo} ${j.desenvolvedora || ""}`.toLowerCase().includes(termo))
      .sort(ordenar[filtros.ordem]);

    mensagemVazia.textContent = total === 0
      ? "Nenhum jogo registrado ainda. Clique em “Adicionar Jogo” para começar."
      : "Nenhum jogo encontrado com esses filtros.";
    renderizarJogos(visiveis);
  }

  async function carregarJogos() {
    let aviso;
    if (primeiraCarga) {
      mensagemVazia.textContent = "Carregando coleção...";
      mostrarMensagemVazia(true);
      aviso = setTimeout(() => mostrarNotificacao("Conectando à API. O servidor gratuito pode levar até 1 minuto para acordar.", "aviso"), 3000);
    }
    try {
      todosJogos = obterLista(await requisicao(API_JOGOS, { method: "GET" }));
      primeiraCarga = false;
      atualizarColecao();
    } catch (erro) {
      mostrarMensagemVazia(true);
      mensagemVazia.textContent = `Não foi possível carregar a coleção. Verifique a conexão com a API. (${erro.message})`;
    } finally {
      clearTimeout(aviso);
    }
  }

  function trocarAba(nome) {
    document.getElementById("abaInicio").style.display = nome === "inicio" ? "block" : "none";
    document.getElementById("abaColecao").style.display = nome === "colecao" ? "block" : "none";
    document.querySelectorAll(".nav-gl[data-aba]").forEach((botao) => {
      botao.classList.toggle("active", botao.dataset.aba === nome);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function abrirFormulario() {
    limparFormulario();
    modalJogo.show();
  }

  function limparFormulario() {
    formJogo.reset();
    inputIdEdicao.value = "";
    capaBase64 = "";
    mostrarPreviewCapa("");
    btnSalvarJogo.textContent = "Salvar Jogo";
    document.getElementById("tituloModal").textContent = "Adicionar jogo";
    formJogo.querySelectorAll(".is-invalid").forEach((campo) => campo.classList.remove("is-invalid"));
  }

  function preencherFormulario(jogo) {
    inputIdEdicao.value = jogo._id ?? jogo.id;
    document.getElementById("tituloJogo").value = jogo.titulo || "";
    document.getElementById("desenvolvedora").value = jogo.desenvolvedora || "";
    document.getElementById("anoLancamento").value = jogo.anoLancamento || "";

    const generoEntrada = Object.keys(generoMap).find((chave) => generoMap[chave] === jogo.genero) || jogo.genero || "";
    document.getElementById("generoJogo").value = generoEntrada;

    document.querySelectorAll('input[name="plataformaJogo"]').forEach((item) => {
      item.checked = (jogo.plataformas || []).includes(item.value);
    });

    document.querySelectorAll('input[name="modoJogo"]').forEach((item) => {
      item.checked = (jogo.modosJogo || []).includes(item.value);
    });

    document.querySelectorAll('input[name="midia"]').forEach((item) => {
      item.checked = item.value === jogo.midia;
    });

    document.getElementById("statusConclusao").value = jogo.statusConclusao || "naoIniciado";
    document.getElementById("tempoJogo").value = jogo.tempoJogo ?? "";
    document.getElementById("notaJogo").value = jogo.nota ?? "";
    document.getElementById("anotacoesJogo").value = jogo.anotacoes || "";
    document.getElementById("urlCapaJogo").value =
      /^https?:\/\//i.test(jogo.capa || "") ? jogo.capa : "";
    capaBase64 = "";
    mostrarPreviewCapa(jogo.capa || "");

    btnSalvarJogo.textContent = "Salvar Alterações";
    document.getElementById("tituloModal").textContent = "Editar jogo";
    modalJogo.show();
  }

  async function salvarJogo(evento) {
    evento.preventDefault();

    const problemas = validarFormulario();
    if (problemas.length) {
      mostrarNotificacao(`Confira os campos: ${problemas.join(", ")}.`, "erro");
      return;
    }

    const id = inputIdEdicao.value;
    const jogoAnterior = id ? jogosCache.get(String(id)) : null;
    const statusValue = document.getElementById("statusConclusao").value;
    const generoValue = document.getElementById("generoJogo").value;

    try {
      const capaUrl = document.getElementById("urlCapaJogo").value.trim();

      if (capaUrl && !/^https?:\/\/\S+$/i.test(capaUrl)) {
        throw new Error("Informe uma URL de capa válida, começando com http:// ou https://.");
      }

      const jogo = {
        titulo: document.getElementById("tituloJogo").value.trim(),
        desenvolvedora: document.getElementById("desenvolvedora").value.trim(),
        anoLancamento: document.getElementById("anoLancamento").value,
        genero: generoMap[generoValue] || generoValue,
        plataformas: Array.from(document.querySelectorAll('input[name="plataformaJogo"]:checked')).map((item) => item.value),
        modosJogo: Array.from(document.querySelectorAll('input[name="modoJogo"]:checked')).map((item) => item.value),
        midia: document.querySelector('input[name="midia"]:checked')?.value || "",
        statusConclusao: statusValue,
        statusConclusaoDisplay: statusMap[statusValue] || statusValue,
        capa: capaBase64 || capaUrl || jogoAnterior?.capa || "",
        tempoJogo: document.getElementById("tempoJogo").value,
        nota: document.getElementById("notaJogo").value,
        anotacoes: document.getElementById("anotacoesJogo").value.trim()
      };

      if (id) {
        await requisicao(`${API_JOGOS}/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(jogo) });
        mostrarNotificacao(`Jogo "${jogo.titulo}" atualizado com sucesso!`);
      } else {
        await requisicao(API_JOGOS, { method: "POST", body: JSON.stringify(jogo) });
        mostrarNotificacao(`Jogo "${jogo.titulo}" registrado com sucesso!`);
      }

      modalJogo.hide();
      limparFormulario();
      await carregarJogos();
    } catch (erro) {
      mostrarNotificacao(`Não foi possível salvar o jogo: ${erro.message}`, "erro");
    }
  }

  // Confirmação em janela própria (substitui o confirm do navegador)
  function confirmar({ titulo, mensagem, acao = "Confirmar" }) {
    return new Promise((resolve) => {
      const botao = document.getElementById("btnConfirmarAcao");
      document.getElementById("tituloConfirmar").textContent = titulo;
      document.getElementById("textoConfirmar").textContent = mensagem;
      botao.textContent = acao;

      let decidido = false;
      const finalizar = (valor) => {
        if (decidido) return;
        decidido = true;
        botao.removeEventListener("click", aoConfirmar);
        elConfirmar.removeEventListener("hidden.bs.modal", aoFechar);
        resolve(valor);
      };
      const aoConfirmar = () => { finalizar(true); modalConfirmar.hide(); };
      const aoFechar = () => finalizar(false);

      botao.addEventListener("click", aoConfirmar);
      elConfirmar.addEventListener("hidden.bs.modal", aoFechar);
      modalConfirmar.show();
    });
  }

  // Validação do formulário com avisos no próprio site
  function validarFormulario() {
    const problemas = [];
    const marcar = (campo, invalido, nome) => {
      campo.classList.toggle("is-invalid", invalido);
      if (invalido) problemas.push(nome);
    };
    const titulo = document.getElementById("tituloJogo");
    const genero = document.getElementById("generoJogo");
    const ano = document.getElementById("anoLancamento");
    marcar(titulo, !titulo.value.trim(), "título");
    marcar(genero, !genero.value, "gênero");
    marcar(ano, ano.value !== "" && (Number(ano.value) < 1958 || Number(ano.value) > 2099), "ano entre 1958 e 2099");
    const midia = document.querySelector('input[name="midia"]:checked');
    document.querySelectorAll('input[name="midia"]').forEach((r) => r.classList.toggle("is-invalid", !midia));
    if (!midia) problemas.push("mídia");
    return problemas;
  }

  async function removerJogo(id) {
    const jogo = jogosCache.get(String(id));
    if (!jogo) return;
    const confirmado = await confirmar({
      titulo: "Remover jogo?",
      mensagem: `“${jogo.titulo}” será removido da sua coleção. Essa ação não pode ser desfeita.`,
      acao: "Remover"
    });
    if (!confirmado) return;

    try {
      await requisicao(`${API_JOGOS}/${encodeURIComponent(id)}`, { method: "DELETE" });
      await carregarJogos();
      mostrarNotificacao(`Jogo "${jogo.titulo}" removido com sucesso!`);
    } catch (erro) {
      mostrarNotificacao(`Não foi possível remover o jogo: ${erro.message}`, "erro");
    }
  }

  async function alterarStatus(id, status) {
    try {
      await requisicao(`${API_JOGOS}/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify({ statusConclusao: status }) });
      await carregarJogos();
      mostrarNotificacao(`Status alterado para "${statusMap[status]}"!`);
    } catch (erro) {
      mostrarNotificacao(`Não foi possível alterar o status: ${erro.message}`, "erro");
    }
  }

  listaJogosContainer.addEventListener("click", (evento) => {
    const editar = evento.target.closest(".btn-editar");
    const remover = evento.target.closest(".btn-remover");
    const rapido = evento.target.closest(".btn-status");

    if (editar) {
      const jogo = jogosCache.get(String(editar.dataset.id));
      if (jogo) preencherFormulario(jogo);
    }

    if (remover) removerJogo(remover.dataset.id);
    if (rapido) alterarStatus(rapido.dataset.id, rapido.dataset.status);
  });

  formJogo.addEventListener("submit", salvarJogo);

  document.getElementById("buscaJogo").addEventListener("input", (e) => { filtros.busca = e.target.value; atualizarColecao(); });
  document.getElementById("ordemJogo").addEventListener("change", (e) => { filtros.ordem = e.target.value; atualizarColecao(); });
  document.getElementById("filtroStatus").addEventListener("click", (e) => {
    const chip = e.target.closest("[data-status]");
    if (!chip) return;
    filtros.status = chip.dataset.status;
    document.querySelectorAll("#filtroStatus [data-status]").forEach((c) => c.classList.toggle("ativo", c === chip));
    atualizarColecao();
  });
  listaJogosContainer.addEventListener("error", (e) => {
    if (e.target.classList && e.target.classList.contains("game-cover")) {
      const vazio = document.createElement("div");
      vazio.className = "game-cover capa-vazia";
      vazio.textContent = "🎮";
      e.target.replaceWith(vazio);
    }
  }, true);

  // ---------- Capa: arquivo convertido em texto (base64) ----------
  const campoUrlCapa = document.getElementById("urlCapaJogo");
  const campoArquivoCapa = document.getElementById("arquivoCapaJogo");

  function mostrarPreviewCapa(src) {
    const preview = document.getElementById("previewCapa");
    preview.src = src || "";
    preview.style.display = src ? "block" : "none";
  }

  function redimensionarImagem(arquivo, larguraMax = 400, qualidade = 0.75) {
    return new Promise((resolve, reject) => {
      const leitor = new FileReader();
      leitor.onerror = () => reject(new Error("Não foi possível ler a imagem."));
      leitor.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Arquivo de imagem inválido."));
        img.onload = () => {
          const escala = Math.min(1, larguraMax / img.width);
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * escala);
          canvas.height = Math.round(img.height * escala);
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#0b1327"; // fundo do card, para PNG transparente não ficar preto
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", qualidade));
        };
        img.src = leitor.result;
      };
      leitor.readAsDataURL(arquivo);
    });
  }

  campoArquivoCapa.addEventListener("change", async (evento) => {
    const arquivo = evento.target.files[0];
    if (!arquivo) return;

    try {
      capaBase64 = await redimensionarImagem(arquivo);
      campoUrlCapa.value = "";
      mostrarPreviewCapa(capaBase64);
    } catch (erro) {
      capaBase64 = "";
      campoArquivoCapa.value = "";
      mostrarNotificacao(erro.message, "erro");
    }
  });

  // Digitar uma URL descarta o arquivo escolhido antes
  campoUrlCapa.addEventListener("input", () => {
    const url = campoUrlCapa.value.trim();
    capaBase64 = "";
    campoArquivoCapa.value = "";
    mostrarPreviewCapa(/^https?:\/\//i.test(url) ? url : "");
  });

  document.addEventListener("click", (e) => {
    const aba = e.target.closest("[data-aba]");
    if (aba) {
      e.preventDefault();
      trocarAba(aba.dataset.aba);
    }
    const ir = e.target.closest("[data-ir]");
    if (ir) {
      trocarAba("colecao");
      if (ir.dataset.ir === "adicionar") abrirFormulario();
    }
  });
  document.getElementById("btnAdicionarJogo").addEventListener("click", abrirFormulario);
  elModal.addEventListener("hidden.bs.modal", limparFormulario);
  formJogo.addEventListener("input", (e) => e.target.classList.remove("is-invalid"));
  formJogo.addEventListener("change", (e) => {
    e.target.classList.remove("is-invalid");
    if (e.target.name === "midia") formJogo.querySelectorAll('input[name="midia"]').forEach((r) => r.classList.remove("is-invalid"));
  });

  trocarAba("inicio");
  carregarJogos();
});

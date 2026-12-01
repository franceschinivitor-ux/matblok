/*
 * MatBlok — Área e Perímetro
 * --------------------------
 * O jogador recebe um pedido de figura com área certa, monta na grade
 * e depois digita o perímetro. Errou a figura ou o perímetro: perde vida.
 * O contrato com o portal está mantido.
 */
(function () {
  "use strict";

  // 1. Configuração do jogo.
  var CONFIG = {
    rounds: 10,
    lives: 3,
    cols: 6,
    rows: 5,
  };

  // Cores de fundo que mudam a cada rodada (lugares diferentes).
  var MAPAS = [
    { nome: "Floresta", cor: "#d1fae5" },
    { nome: "Deserto", cor: "#fef3c7" },
    { nome: "Espaço", cor: "#e0e7ff" },
    { nome: "Oceano", cor: "#cffafe" },
    { nome: "Vulcão", cor: "#fee2e2" },
    { nome: "Montanha", cor: "#e2e8f0" },
    { nome: "Campo", cor: "#dcfce7" },
    { nome: "Caverna", cor: "#ede9fe" },
    { nome: "Cidade", cor: "#f1f5f9" },
    { nome: "Ilha", cor: "#fef9c3" },
  ];

  var state = {
    score: 0,
    round: 0,
    lives: CONFIG.lives,
    startedAt: null,
    finished: false,
    playing: false,
    grid: [], // matriz de 0 e 1 (bloco vazio ou preenchido)
    pedido: null, // { area, larguraMin, alturaMin }
    perimetroCerto: 0,
  };

  var els = {
    board: document.getElementById("board"),
    score: document.getElementById("score"),
    round: document.getElementById("round"),
    total: document.getElementById("total"),
    lives: document.getElementById("lives"),
    request: document.getElementById("request"),
    feedback: document.getElementById("feedback"),
    start: document.getElementById("start"),
    restart: document.getElementById("restart"),
    perimeterArea: document.getElementById("perimeter-area"),
    perimeterInput: document.getElementById("perimeter-input"),
    confirmPerimeter: document.getElementById("confirm-perimeter"),
    result: document.getElementById("result"),
    resultText: document.getElementById("result-text"),
    playAgain: document.getElementById("play-again"),
  };

  // 2. Avisa o portal que o jogo carregou.
  window.parent.postMessage({ type: "vrgame:ready" }, "*");

  // ---------- Funções auxiliares ----------

  function formatTime(ms) {
    return (ms / 1000).toFixed(1).replace(".", ",") + "s";
  }

  function startTimer() {
    if (state.startedAt) return;
    state.startedAt = Date.now();
  }

  // Cria a grade vazia.
  function criarGrade() {
    state.grid = [];
    for (var r = 0; r < CONFIG.rows; r++) {
      var linha = [];
      for (var c = 0; c < CONFIG.cols; c++) {
        linha.push(0);
      }
      state.grid.push(linha);
    }
  }

  // Desenha a grade na tela.
  function desenharGrade() {
    els.board.innerHTML = "";
    for (var r = 0; r < CONFIG.rows; r++) {
      for (var c = 0; c < CONFIG.cols; c++) {
        var botao = document.createElement("button");
        botao.type = "button";
        botao.className = "cell";
        botao.dataset.row = String(r);
        botao.dataset.col = String(c);
        botao.setAttribute(
          "aria-label",
          "Bloco linha " + (r + 1) + " coluna " + (c + 1)
        );
        if (state.grid[r][c] === 1) {
          botao.classList.add("filled");
        }
        botao.addEventListener("click", aoClicarBloco);
        els.board.appendChild(botao);
      }
    }
  }

  // Troca o fundo da grade conforme o mapa da rodada.
  function aplicarMapa(rodada) {
    var mapa = MAPAS[rodada % MAPAS.length];
    els.board.style.backgroundColor = mapa.cor;
  }

  // Sorteia um pedido de área de acordo com a rodada (dificuldade cresce).
  function sortearPedido(rodada) {
    // Áreas pequenas no começo, maiores no fim.
    var areas;
    if (rodada < 3) {
      areas = [4, 6, 8];
    } else if (rodada < 6) {
      areas = [8, 9, 10, 12];
    } else if (rodada < 8) {
      areas = [12, 14, 15, 16];
    } else {
      areas = [16, 18, 20, 24];
    }
    var area = areas[Math.floor(Math.random() * areas.length)];

    // Precisa caber na grade 6x5 (30 blocos no total).
    // Se a área for muito grande para a grade, reduz.
    var maxArea = CONFIG.cols * CONFIG.rows;
    if (area > maxArea) area = maxArea;

    return { area: area };
  }

  // Inicia uma rodada.
  function iniciarRodada() {
    state.playing = true;
    criarGrade();
    desenharGrade();

    // Avisa qual é o pedido.
    state.pedido = sortearPedido(state.round);
    aplicarMapa(state.round);

    els.request.textContent =
      "Monte uma figura com área " +
      state.pedido.area +
      " blocos. Depois calcule o perímetro.";
    els.feedback.hidden = true;
    els.perimeterArea.hidden = true;
    els.perimeterInput.value = "";

    els.start.hidden = true;

    // Atualiza o HUD.
    els.round.textContent = String(state.round + 1);
    els.total.textContent = String(CONFIG.rounds);
    els.score.textContent = String(state.score);
    els.lives.textContent = String(state.lives);
  }

  // Clique em um bloco: liga ou desliga.
  function aoClicarBloco(event) {
    if (!state.playing) return;
    startTimer();

    var botao = event.currentTarget;
    var r = Number(botao.dataset.row);
    var c = Number(botao.dataset.col);

    state.grid[r][c] = state.grid[r][c] === 1 ? 0 : 1;
    botao.classList.toggle("filled");

    // Ao primeiro bloco, libera a área de perímetro.
    els.perimeterArea.hidden = false;
    // Limpa o feedback antigo.
    els.feedback.hidden = true;
  }

  // Confere área e perímetro montados.
  function conferir() {
    if (!state.playing) return;

    // Conta blocos preenchidos.
    var area = 0;
    for (var r = 0; r < CONFIG.rows; r++) {
      for (var c = 0; c < CONFIG.cols; c++) {
        if (state.grid[r][c] === 1) area++;
      }
    }

    // Verifica se a área está certa.
    if (area !== state.pedido.area) {
      perderVida(
        "A figura montada tem " +
          area +
          " blocos, mas o pedido era " +
          state.pedido.area +
          ". Você perdeu uma vida."
      );
      return;
    }

    // Se a área está certa, calcula o perímetro.
    var perimetro = calcularPerimetro();

    // Lê o valor digitado.
    var valorDigitado = Number(els.perimeterInput.value);

    if (valorDigitado === perimetro) {
      acertou(perimetro);
    } else {
      perderVida(
        "O perímetro correto era " +
          perimetro +
          ", mas você respondeu " +
          valorDigitado +
          ". Você perdeu uma vida."
      );
    }
  }

  // Calcula o perímetro da figura montada.
  function calcularPerimetro() {
    var perimetro = 0;
    for (var r = 0; r < CONFIG.rows; r++) {
      for (var c = 0; c < CONFIG.cols; c++) {
        if (state.grid[r][c] === 1) {
          // Cada lado exposto soma 1 ao perímetro.
          if (r === 0 || state.grid[r - 1][c] === 0) perimetro++;
          if (r === CONFIG.rows - 1 || state.grid[r + 1][c] === 0) perimetro++;
          if (c === 0 || state.grid[r][c - 1] === 0) perimetro++;
          if (c === CONFIG.cols - 1 || state.grid[r][c + 1] === 0) perimetro++;
        }
      }
    }
    return perimetro;
  }

  // Acertou: ganha ponto e avança.
  function acertou(perimetro) {
    state.score++;
    state.playing = false;
    els.score.textContent = String(state.score);
    els.feedback.hidden = false;
    els.feedback.className = "feedback ok";
    els.feedback.textContent =
      "Muito bem! Área " +
      state.pedido.area +
      " e perímetro " +
      perimetro +
      ". Você ganhou 1 ponto.";

    avancarRodada();
  }

  // Perdeu vida: mostra mensagem e vê se o jogo acabou.
  function perderVida(mensagem) {
    state.lives--;
    state.playing = false;
    els.lives.textContent = String(state.lives);
    els.feedback.hidden = false;
    els.feedback.className = "feedback bad";
    els.feedback.textContent = mensagem;

    if (state.lives <= 0) {
      terminar();
      return;
    }

    avancarRodada();
  }

  // Avança para a próxima rodada ou termina.
  function avancarRodada() {
    state.round++;
    if (state.round >= CONFIG.rounds) {
      terminar();
      return;
    }
    // Pequena pausa para o jogador ler o feedback.
    window.setTimeout(function () {
      iniciarRodada();
    }, 900);
  }

  // Fim de jogo.
  function terminar() {
    state.finished = true;
    state.playing = false;
    var timeMs = state.startedAt ? Date.now() - state.startedAt : 0;

    els.result.hidden = false;
    els.resultText.textContent =
      "Você fez " +
      state.score +
      " ponto(s) em " +
      (state.round + 1) +
      " rodada(s), com " +
      state.lives +
      " vida(s) restante(s). Tempo: " +
      formatTime(timeMs) +
      ".";

    // 3. Avisa o portal que a partida terminou.
    window.parent.postMessage(
      {
        type: "vrgame:finish",
        score: state.score,
        maxScore: CONFIG.rounds,
        timeMs: timeMs,
        detail: { jogo: "matblok" },
      },
      "*"
    );
  }

  // Reinicia o jogo.
  function reset() {
    state.score = 0;
    state.round = 0;
    state.lives = CONFIG.lives;
    state.startedAt = null;
    state.finished = false;
    state.playing = false;
    state.pedido = null;

    els.score.textContent = "0";
    els.round.textContent = "0";
    els.total.textContent = String(CONFIG.rounds);
    els.lives.textContent = String(CONFIG.lives);
    els.result.hidden = true;
    els.start.hidden = false;
    els.perimeterArea.hidden = true;
    els.perimeterInput.value = "";
    els.feedback.hidden = true;
    els.request.textContent = 'Pressione "Começar" para jogar.';

    criarGrade();
    desenharGrade();
    els.board.style.backgroundColor = "";
  }

  // 4. O portal avisa se o tema é claro ou escuro.
  function applyTheme(theme) {
    if (theme === "dark" || theme === "light") {
      document.documentElement.dataset.theme = theme;
    }
  }

  function preferredTheme() {
    try {
      var fromQuery = new URLSearchParams(window.location.search).get("theme");
      if (fromQuery === "dark" || fromQuery === "light") return fromQuery;
    } catch (error) {
      // segue para a próxima opção
    }

    try {
      var saved = window.localStorage.getItem("theme");
      if (saved === "dark" || saved === "light") return saved;
    } catch (error) {
      // usa a preferência do sistema
    }

    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  var lastHeight = 0;

  function reportHeight() {
    var height = Math.ceil(document.body.getBoundingClientRect().height);
    if (Math.abs(height - lastHeight) < 4) return;
    lastHeight = height;
    window.parent.postMessage({ type: "vrgame:resize", height: height }, "*");
  }

  window.addEventListener("message", function (event) {
    if (!event.data) return;

    if (event.data.type === "vrgame:theme") {
      applyTheme(event.data.theme);
    }

    if (event.data.type === "vrgame:fullscreen") {
      document.documentElement.classList.toggle(
        "is-fullscreen",
        Boolean(event.data.fullscreen)
      );
    }
  });

  // ---------- Eventos ----------

  els.start.addEventListener("click", function () {
    startTimer();
    iniciarRodada();
  });

  els.confirmPerimeter.addEventListener("click", conferir);

  els.perimeterInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") conferir();
  });

  els.restart.addEventListener("click", reset);
  els.playAgain.addEventListener("click", reset);

  applyTheme(preferredTheme());

  if (window.self === window.top) {
    document.documentElement.classList.add("is-standalone");
  }

  window.addEventListener("storage", function (event) {
    if (event.key === "theme") applyTheme(event.newValue);
  });

  window.addEventListener("resize", reportHeight);
  if ("ResizeObserver" in window) {
    new ResizeObserver(reportHeight).observe(document.body);
  }
  window.requestAnimationFrame(reportHeight);

  // Estado inicial: grade vazia, jogo parado.
  criarGrade();
  desenharGrade();
})();
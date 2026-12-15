/* Página de entrada do Dash 2027 (ivctech.com.br/dash): aviso ?negado=1 e pedido de acesso de 24 h.
   Lógica sem DOM (testável no node: tests/teste-dash.cjs); a ligação com a página fica no fim, só no navegador.
   O pedido vai por POST JSON para o webhook do n8n, que grava a linha na ivctech-acessos e avisa os admins. */
(function (raiz) {
  "use strict";

  // Webhook de TESTE do n8n: só responde com o fluxo aberto em "Listen for test event".
  // Na parte 2/2 trocar pela URL de produção (/webhook/ no lugar de /webhook-test/). Ver docs/modelo-login.md do dash-2027.
  var WEBHOOK = "https://n8n.ivctech.com.br/webhook-test/dash-pedido-24h";
  var LIMITES = { nome: 100, motivo: 500, timeoutMs: 15000 };
  var RX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function negado(search) {
    var m = /[?&]negado=([^&#]*)/.exec(search || "");
    return !!m && m[1] === "1";
  }

  // d: {nome, email, motivo, site}. Devolve {ok, erros: {campo: mensagem}, dados}
  function validar(d) {
    d = d || {};
    var dados = {
      nome: String(d.nome || "").trim(),
      email: String(d.email || "").trim().toLowerCase(),
      motivo: String(d.motivo || "").trim()
    };
    var erros = {};
    if (!dados.nome) erros.nome = "Diga o seu nome.";
    else if (dados.nome.length > LIMITES.nome) erros.nome = "Nome com até " + LIMITES.nome + " caracteres.";
    if (!dados.email) erros.email = "Diga o e-mail da sua conta Google.";
    else if (!RX_EMAIL.test(dados.email)) erros.email = "Esse e-mail não parece válido.";
    if (!dados.motivo) erros.motivo = "Conte em uma frase para que você quer o acesso.";
    else if (dados.motivo.length > LIMITES.motivo) erros.motivo = "Motivo com até " + LIMITES.motivo + " caracteres.";
    if (String(d.site || "").trim()) erros.site = "robô";   // campo escondido: pessoa não preenche
    return { ok: Object.keys(erros).length === 0, erros: erros, dados: dados };
  }

  function montarPedido(dados, agoraIso) {
    return { nome: dados.nome, email: dados.email, motivo: dados.motivo,
             sistema: "dash", horas: 24, origem: "ivctech.com.br/dash", enviado_em: agoraIso };
  }

  /* deps: {fetch, agoraIso, setTimeout, clearTimeout, AbortController?}. Devolve Promise<{ok, mensagem}> e nunca rejeita. */
  function enviar(entrada, deps) {
    var v = validar(entrada);
    if (!v.ok) return Promise.resolve({ ok: false, mensagem: "Confira os campos marcados.", erros: v.erros });
    var ctrl = deps.AbortController ? new deps.AbortController() : null;
    var t = deps.setTimeout(function () { if (ctrl) ctrl.abort(); }, LIMITES.timeoutMs);
    return deps.fetch(WEBHOOK, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(montarPedido(v.dados, deps.agoraIso())),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      deps.clearTimeout(t);
      if (r.ok) return { ok: true, mensagem: "Pedido enviado. Quando ele for aprovado, volte aqui e entre com o Google: o acesso vale 24 h." };
      return { ok: false, mensagem: "O pedido não foi registrado (erro " + r.status + "). Tente de novo em alguns minutos." };
    }, function () {
      deps.clearTimeout(t);
      return { ok: false, mensagem: "Não deu para enviar agora (sem conexão ou servidor fora). Tente de novo em alguns minutos." };
    });
  }

  var api = { WEBHOOK: WEBHOOK, LIMITES: LIMITES, negado: negado, validar: validar, montarPedido: montarPedido, enviar: enviar };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  raiz.DashEntrada = api;

  // ---------- ligação com a página (só no navegador) ----------
  var doc = raiz.document;
  if (!doc) return;
  var aviso = doc.getElementById("negado"), secao = doc.getElementById("pedido"), abrir = doc.getElementById("abrir-pedido");
  var form = doc.getElementById("form-pedido"), estado = doc.getElementById("estado"), botao = doc.getElementById("enviar");

  function mostrarPedido(focar) {
    secao.hidden = false;
    abrir.setAttribute("aria-expanded", "true");
    if (focar) doc.getElementById("nome").focus();
  }
  if (negado(raiz.location.search)) { aviso.hidden = false; mostrarPedido(false); }
  abrir.addEventListener("click", function (e) { e.preventDefault(); mostrarPedido(true); });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var entrada = { nome: form.nome.value, email: form.email.value, motivo: form.motivo.value, site: form.site.value };
    ["nome", "email", "motivo"].forEach(function (c) {
      form[c].removeAttribute("aria-invalid");
      doc.getElementById("erro-" + c).textContent = "";
    });
    botao.disabled = true;
    estado.className = "estado";
    estado.textContent = "Enviando…";
    enviar(entrada, {
      fetch: function (u, o) { return raiz.fetch(u, o); },
      agoraIso: function () { return new Date().toISOString(); },
      setTimeout: function (f, ms) { return raiz.setTimeout(f, ms); },
      clearTimeout: function (x) { raiz.clearTimeout(x); },
      AbortController: raiz.AbortController
    }).then(function (res) {
      botao.disabled = false;
      var primeiro = null;
      Object.keys(res.erros || {}).forEach(function (c) {
        if (c === "site") return;
        form[c].setAttribute("aria-invalid", "true");
        doc.getElementById("erro-" + c).textContent = res.erros[c];
        primeiro = primeiro || form[c];
      });
      estado.className = "estado " + (res.ok ? "ok" : "erro");
      estado.textContent = res.mensagem;
      if (primeiro) primeiro.focus();
      if (res.ok) form.reset();
    });
  });
})(typeof globalThis !== "undefined" ? globalThis : this);

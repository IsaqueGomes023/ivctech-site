/* Página ponte ivctech.com.br/abrir/?app=<dash|n8n|operacao>[&aba=<fila|ano|semana>].
   O widget abre os links num navegador de dentro do app do Claude, que não guarda o login; a ponte chama o Chrome (M332 A).
   Lista fechada: o endereço nunca vem da URL, que só escolhe uma chave. Testes: tests/teste-abrir.cjs. */
(function (raiz) {
  "use strict";

  var DESTINOS = {
    dash: { nome: "o Dash", host: "dash.ivctech.com.br" },
    n8n: { nome: "o n8n", host: "n8n.ivctech.com.br" },
    operacao: { nome: "a operação", host: "operacao.ivctech.com.br" }
  };
  var ABAS = ["fila", "ano", "semana"]; // só do Dash; vai como ?aba= porque o # separa o Intent

  function destino(search) {
    var p = new URLSearchParams(search);
    var chave = p.get("app");
    if (!Object.prototype.hasOwnProperty.call(DESTINOS, chave)) return null;
    var d = DESTINOS[chave];
    var aba = p.get("aba");
    var caminho = chave === "dash" && ABAS.indexOf(aba) !== -1 ? "/?aba=" + aba : "/";
    var url = "https://" + d.host + caminho;
    var intent = "intent://" + d.host + caminho + "#Intent;scheme=https;package=com.android.chrome";
    return {
      nome: d.nome,
      url: url,
      // Sem fallback na tentativa automática: sem toque, o Chrome iria para o endereço de reserva
      // aqui dentro e os botões sumiriam.
      auto: intent + ";end",
      chrome: intent + ";S.browser_fallback_url=" + encodeURIComponent(url) + ";end"
    };
  }

  // Marca antes de tentar: se não der para marcar, não tenta (voltar para cá não pode virar laço).
  function primeiraVez(win, url) {
    try {
      var chave = "abrir:" + url;
      if (win.sessionStorage.getItem(chave)) return false;
      win.sessionStorage.setItem(chave, "1");
      return true;
    } catch (e) {
      return false;
    }
  }

  function iniciar(win) {
    var d = destino(win.location.search);
    if (!d) { win.location.replace("/"); return; }
    if (!/Android/i.test(win.navigator.userAgent)) { win.location.replace(d.url); return; }

    var doc = win.document;
    doc.title = "Abrir " + d.nome + " — ivctech";
    doc.getElementById("titulo").textContent = "Abrir " + d.nome;
    doc.getElementById("chrome").href = d.chrome;
    doc.getElementById("aqui").href = d.url;
    if (primeiraVez(win, d.url)) win.location.href = d.auto;
  }

  var api = { destino: destino, iniciar: iniciar };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  if (raiz.document) iniciar(raiz);
})(typeof globalThis !== "undefined" ? globalThis : this);

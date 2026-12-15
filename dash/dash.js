/* Página de entrada do Dash 2027 (ivctech.com.br/dash): só o aviso ?negado=1.
   O pedido de acesso é feito na tela seguinte, pelo Request Access nativo do Cloudflare Access (política temporarios).
   Lógica sem DOM (testável no node: tests/teste-dash.cjs); a ligação com a página fica no fim, só no navegador. */
(function (raiz) {
  "use strict";

  function negado(search) {
    var m = /[?&]negado=([^&#]*)/.exec(search || "");
    return !!m && m[1] === "1";
  }

  var api = { negado: negado };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  raiz.DashEntrada = api;

  // ---------- ligação com a página (só no navegador) ----------
  var doc = raiz.document;
  if (!doc) return;
  var aviso = doc.getElementById("negado");
  if (aviso && negado(raiz.location.search)) aviso.hidden = false;
})(typeof globalThis !== "undefined" ? globalThis : this);

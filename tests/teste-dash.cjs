// Teste da página ivctech.com.br/dash (dash/index.html + dash/dash.js). Sem rede por padrão.
// Uso: node tests/teste-dash.cjs   (exit 0 = verde)
"use strict";
const fs = require("fs");
const path = require("path");
const E = require("../dash/dash.js");

let falhas = 0;
const ok = (nome, cond, det = "") => { if (cond) console.log(`PASS ${nome}`); else { falhas++; console.log(`FAIL ${nome} ${det}`); } };

// ?negado=1
ok("negado=1 mostra o aviso", E.negado("?negado=1") && E.negado("?x=2&negado=1"));
ok("sem negado ou outro valor não mostra", !E.negado("") && !E.negado("?negado=0") && !E.negado("?negado=10") && !E.negado("?naonegado=1"));

(async () => {
  // HTML
  const html = fs.readFileSync(path.join(__dirname, "..", "dash", "index.html"), "utf8");
  ok("pt-BR e viewport", /<html lang="pt-BR">/.test(html) && /name="viewport" content="width=device-width/.test(html));
  ok("logo do site", /class="logo"/.test(html) && /ivc<b>tech<\/b>/.test(html));
  ok("botão do Google aponta para o dash", /<a class="gsi" href="https:\/\/dash\.ivctech\.com\.br\/">/.test(html));
  ok("marca G com as 4 cores", ["#EA4335", "#4285F4", "#FBBC05", "#34A853"].every((c) => html.includes(c)));
  ok("texto oficial do botão", html.includes("Fazer login com o Google"));
  const js = fs.readFileSync(path.join(__dirname, "..", "dash", "dash.js"), "utf8");
  ok("aviso de negado com o texto pedido", /id="negado"[^>]*hidden>Você ainda não tem acesso\. Entre com o Google e peça na tela seguinte\.<\/p>/.test(html));
  ok("nota abaixo do botão com o texto pedido", html.includes('<p class="nota">Acesso só para pessoas liberadas. Sem acesso? Entre com o Google e peça na tela seguinte; o acesso vale o tempo que o Isaque ou a Vitória liberarem.</p>'));
  ok("sem formulário, campos nem botão de envio", !/<form|<input|<textarea|<label|<button/i.test(html));
  ok("sem constante WEBHOOK, fetch nem envio no script", !/WEBHOOK|fetch\(|XMLHttpRequest|enviar|montarPedido/i.test(js) && E.WEBHOOK === undefined && E.enviar === undefined);
  ok("0 ocorrência de webhook e de n8n na página", !/webhook|n8n/i.test(html + js));
  ok("script carregado por caminho absoluto", html.includes('<script src="/dash/dash.js"></script>'));
  ok("nenhum e-mail ou ID na página pública", !/[\w.+-]+@[\w-]+\.\w/.test(html + js));

  console.log(falhas ? `TESTE DASH: ${falhas} FAIL` : "TESTE DASH: VERDE");
  process.exit(falhas ? 1 : 0);
})();

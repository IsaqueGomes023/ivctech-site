// Teste da página ivctech.com.br/dash (dash/index.html + dash/dash.js). Sem rede por padrão.
// Uso: node tests/teste-dash.cjs            (exit 0 = verde)
//      node tests/teste-dash.cjs --ao-vivo  (também manda 1 pedido de teste ao WEBHOOK e mostra o status;
//                                            o webhook-test do n8n só responde com o fluxo em "Listen for test event")
"use strict";
const fs = require("fs");
const path = require("path");
const E = require("../dash/dash.js");

let falhas = 0;
const ok = (nome, cond, det = "") => { if (cond) console.log(`PASS ${nome}`); else { falhas++; console.log(`FAIL ${nome} ${det}`); } };

// ?negado=1
ok("negado=1 mostra o aviso", E.negado("?negado=1") && E.negado("?x=2&negado=1"));
ok("sem negado ou outro valor não mostra", !E.negado("") && !E.negado("?negado=0") && !E.negado("?negado=10") && !E.negado("?naonegado=1"));

// validação
const bom = { nome: "  Fulana de Tal ", email: " Fulana@Gmail.com ", motivo: "Ver o painel na reunião de sexta", site: "" };
let v = E.validar(bom);
ok("pedido bom passa e normaliza", v.ok && v.dados.nome === "Fulana de Tal" && v.dados.email === "fulana@gmail.com", JSON.stringify(v));
v = E.validar({});
ok("vazio barra os 3 campos", !v.ok && v.erros.nome && v.erros.email && v.erros.motivo, JSON.stringify(v.erros));
ok("e-mail ruim barra", !E.validar({ ...bom, email: "fulana@gmail" }).ok && !E.validar({ ...bom, email: "a b@c.com" }).ok);
ok("motivo acima de 500 barra", !E.validar({ ...bom, motivo: "x".repeat(501) }).ok && E.validar({ ...bom, motivo: "x".repeat(500) }).ok);
ok("nome acima de 100 barra", !E.validar({ ...bom, nome: "x".repeat(101) }).ok);
ok("campo escondido preenchido (robô) barra", !E.validar({ ...bom, site: "http://spam" }).ok);

// corpo do pedido
const p = E.montarPedido(E.validar(bom).dados, "2026-12-15T21:00:00.000Z");
ok("pedido com os campos do contrato", JSON.stringify(Object.keys(p).sort()) ===
  JSON.stringify(["email", "enviado_em", "horas", "motivo", "nome", "origem", "sistema"]) && p.sistema === "dash" && p.horas === 24, JSON.stringify(p));

// envio com fetch falso
function deps(resp) {
  const chamadas = [];
  return { chamadas, agoraIso: () => "2026-12-15T21:00:00.000Z", setTimeout: () => 1, clearTimeout: () => {},
    fetch: (u, o) => { chamadas.push({ u, o }); return typeof resp === "function" ? resp() : Promise.resolve(resp); } };
}
(async () => {
  let d = deps({ ok: true, status: 200 });
  let r = await E.enviar(bom, d);
  ok("200 = pedido enviado", r.ok && /Pedido enviado/.test(r.mensagem), JSON.stringify(r));
  ok("POST JSON no WEBHOOK", d.chamadas.length === 1 && d.chamadas[0].u === E.WEBHOOK && d.chamadas[0].o.method === "POST" &&
    d.chamadas[0].o.headers["content-type"] === "application/json" && JSON.parse(d.chamadas[0].o.body).email === "fulana@gmail.com");
  d = deps({ ok: false, status: 404 });
  r = await E.enviar(bom, d);
  ok("404 vira erro com o código", !r.ok && /404/.test(r.mensagem), JSON.stringify(r));
  d = deps(() => Promise.reject(new TypeError("Failed to fetch")));
  r = await E.enviar(bom, d);
  ok("rede caída vira erro sem rejeitar", !r.ok && /Tente de novo/.test(r.mensagem), JSON.stringify(r));
  d = deps({ ok: true, status: 200 });
  r = await E.enviar({ ...bom, email: "" }, d);
  ok("inválido não chama o webhook", !r.ok && d.chamadas.length === 0 && r.erros.email);
  ok("WEBHOOK é https no n8n da ivctech", /^https:\/\/n8n\.ivctech\.com\.br\/webhook(-test)?\//.test(E.WEBHOOK), E.WEBHOOK);

  // HTML
  const html = fs.readFileSync(path.join(__dirname, "..", "dash", "index.html"), "utf8");
  ok("pt-BR e viewport", /<html lang="pt-BR">/.test(html) && /name="viewport" content="width=device-width/.test(html));
  ok("logo do site", /class="logo"/.test(html) && /ivc<b>tech<\/b>/.test(html));
  ok("botão do Google aponta para o dash", /<a class="gsi" href="https:\/\/dash\.ivctech\.com\.br\/">/.test(html));
  ok("marca G com as 4 cores", ["#EA4335", "#4285F4", "#FBBC05", "#34A853"].every((c) => html.includes(c)));
  ok("texto oficial do botão", html.includes("Fazer login com o Google"));
  ok("link Pedir acesso de 24 h", /id="abrir-pedido"[^>]*>Pedir acesso de 24 h<\/a>/.test(html));
  ok("aviso de negado com o texto pedido", /id="negado"[^>]*hidden>Você ainda não tem acesso\. Peça 24 h\.<\/p>/.test(html));
  ok("formulário com nome, e-mail e motivo", ["nome", "email", "motivo"].every((n) => new RegExp(`name="${n}"`).test(html)));
  ok("cada campo tem label", ["nome", "email", "motivo"].every((n) => new RegExp(`<label for="${n}"`).test(html)));
  ok("script carregado por caminho absoluto", html.includes('<script src="/dash/dash.js"></script>'));
  ok("nenhum e-mail ou ID na página pública", !/[\w.+-]+@[\w-]+\.\w/.test(html + fs.readFileSync(path.join(__dirname, "..", "dash", "dash.js"), "utf8")));

  if (process.argv.includes("--ao-vivo")) {
    try {
      const resp = await fetch(E.WEBHOOK, { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify(E.montarPedido({ nome: "Teste automático", email: "teste@exemplo.com", motivo: "teste do webhook (teste-dash.cjs)" }, new Date().toISOString())) });
      console.log(`AO VIVO ${E.WEBHOOK} -> ${resp.status} ${(await resp.text()).slice(0, 160).replace(/\s+/g, " ")}`);
    } catch (e) {
      console.log(`AO VIVO ${E.WEBHOOK} -> erro de rede: ${e.message}`);
    }
  }

  console.log(falhas ? `TESTE DASH: ${falhas} FAIL` : "TESTE DASH: VERDE");
  process.exit(falhas ? 1 : 0);
})();

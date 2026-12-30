// Teste da página ponte ivctech.com.br/abrir/ (abrir/index.html + abrir/abrir.js). Sem rede.
// Uso: node tests/teste-abrir.cjs   (exit 0 = verde)
"use strict";
const fs = require("fs");
const path = require("path");
const P = require("../abrir/abrir.js");

let falhas = 0;
const ok = (nome, cond, det = "") => { if (cond) console.log(`PASS ${nome}`); else { falhas++; console.log(`FAIL ${nome} ${det}`); } };

const ANDROID = "Mozilla/5.0 (Linux; Android 14; Redmi Note 14) AppleWebKit/537.36 Chrome/141.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/141.0 Safari/537.36";

// Janela falsa: registra para onde a página tentou ir e o que escreveu nos elementos.
function janela(search, ua = ANDROID, guardado = new Map()) {
  const foi = [];
  const els = {};
  const el = () => ({ href: "/", textContent: "" });
  const location = { search, replace: (u) => foi.push(["replace", u]) };
  Object.defineProperty(location, "href", { set: (u) => foi.push(["href", u]), get: () => "" });
  return {
    foi, els, guardado, location,
    navigator: { userAgent: ua },
    sessionStorage: { getItem: (k) => (guardado.has(k) ? guardado.get(k) : null), setItem: (k, v) => guardado.set(k, v) },
    document: { title: "", getElementById: (id) => (els[id] ||= el()) },
  };
}
const abrir = (...a) => { const w = janela(...a); P.iniciar(w); return w; };
const INICIAL = JSON.stringify([["replace", "/"]]);

// 3 chaves certas levam ao host certo
for (const [chave, host] of [["dash", "dash.ivctech.com.br"], ["n8n", "n8n.ivctech.com.br"], ["operacao", "operacao.ivctech.com.br"]]) {
  const w = abrir(`?app=${chave}`);
  const url = `https://${host}/`;
  const base = `intent://${host}/#Intent;scheme=https;package=com.android.chrome`;
  ok(`${chave}: botão do Chrome`, w.els.chrome.href === `${base};S.browser_fallback_url=${encodeURIComponent(url)};end`, w.els.chrome.href);
  ok(`${chave}: abrir aqui mesmo`, w.els.aqui.href === url, w.els.aqui.href);
  ok(`${chave}: tentativa automática sem fallback`, JSON.stringify(w.foi) === JSON.stringify([["href", `${base};end`]]), JSON.stringify(w.foi));
  ok(`${chave}: fora do Android vai direto`, [IPHONE, WINDOWS].every((ua) => JSON.stringify(abrir(`?app=${chave}`, ua).foi) === JSON.stringify([["replace", url]])));
}

// Fora da lista: página inicial, no Android e fora dele
for (const s of ["", "?", "?app=", "?app=xyz", "?app=https://exemplo.com", "?app=//exemplo.com", "?app=Dash", "?app=dash%20", "?app=__proto__", "?app=constructor", "?app=toString", "?url=https://exemplo.com", "?app=xyz&app=dash"]) {
  ok(`"${s}" vai para a página inicial`, [ANDROID, WINDOWS].every((ua) => JSON.stringify(abrir(s, ua).foi) === INICIAL), JSON.stringify(abrir(s).foi));
}

// Aba do Dash: só a montagem do endereço (quem lê o ?aba= é o Dash)
for (const aba of ["fila", "ano", "semana"]) {
  const w = abrir(`?app=dash&aba=${aba}`);
  const url = `https://dash.ivctech.com.br/?aba=${aba}`;
  ok(`aba ${aba}`, w.els.aqui.href === url && w.els.chrome.href === `intent://dash.ivctech.com.br/?aba=${aba}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`, w.els.chrome.href);
}
for (const s of ["?app=dash&aba=xyz", "?app=dash&aba=", "?app=dash&aba=fila%23Intent%3Bpackage%3Dmau%3Bend", "?app=dash&aba=//exemplo.com"]) {
  ok(`aba fora da lista é ignorada: ${s}`, abrir(s).els.aqui.href === "https://dash.ivctech.com.br/");
}
ok("aba não vale para o n8n", abrir("?app=n8n&aba=fila").els.aqui.href === "https://n8n.ivctech.com.br/");

// Sem laço
const memoria = new Map();
ok("1ª visita tenta 1 vez", abrir("?app=dash", ANDROID, memoria).foi.length === 1);
ok("voltar para a ponte não tenta de novo", abrir("?app=dash", ANDROID, memoria).foi.length === 0);
ok("outro destino ainda tenta", abrir("?app=n8n", ANDROID, memoria).foi.length === 1);
for (const quebrado of ["getItem", "setItem"]) {
  const w = janela("?app=dash");
  w.sessionStorage[quebrado] = () => { throw new Error("bloqueado"); };
  P.iniciar(w);
  ok(`sessionStorage sem ${quebrado}: não tenta sozinha e os botões ficam`, w.foi.length === 0 && w.els.aqui.href === "https://dash.ivctech.com.br/");
}
{
  const w = janela("?app=dash");
  Object.defineProperty(w, "sessionStorage", { get() { throw new Error("SecurityError"); } });
  P.iniciar(w);
  ok("sessionStorage inacessível não quebra a página", w.foi.length === 0 && w.els.chrome.href.startsWith("intent://"));
}

// Página
const html = fs.readFileSync(path.join(__dirname, "..", "abrir", "index.html"), "utf8");
const js = fs.readFileSync(path.join(__dirname, "..", "abrir", "abrir.js"), "utf8");
ok("noindex", html.includes('<meta name="robots" content="noindex">'));
ok("os 2 botões", /id="chrome"[^>]*>Abrir no Chrome</.test(html) && /id="aqui"[^>]*>Abrir aqui mesmo</.test(html));
ok("claro e escuro", html.includes("prefers-color-scheme:dark"));
ok("nada gravado fora do sessionStorage nem enviado", !/localStorage|document\.cookie|fetch\(|XMLHttpRequest|sendBeacon/.test(js + html));
ok("nenhum recurso de fora na página", !/(src|href)="https?:/.test(html));
ok("nenhuma letra abaixo de 16 px", [...html.matchAll(/font-size:\s*([\d.]+)px/g)].every((m) => Number(m[1]) >= 16));

console.log(falhas ? `TESTE ABRIR: ${falhas} FAIL` : "TESTE ABRIR: VERDE");
process.exit(falhas ? 1 : 0);

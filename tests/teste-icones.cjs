// Teste dos ícones, manifestos e dados de página do ivctech.com.br. Sem rede.
// Uso: node tests/teste-icones.cjs   (exit 0 = verde)
"use strict";
const fs = require("fs");
const path = require("path");

const raiz = path.join(__dirname, "..");
const ler = (p) => fs.readFileSync(path.join(raiz, p), "utf8");
const existe = (url) => fs.existsSync(path.join(raiz, url.replace(/^\//, "")));
let falhas = 0;
const ok = (nome, cond, det = "") => { if (cond) console.log(`PASS ${nome}`); else { falhas++; console.log(`FAIL ${nome} ${det}`); } };

// Largura e altura gravadas no PNG.
const lados = (url) => { const b = fs.readFileSync(path.join(raiz, url.replace(/^\//, ""))); return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`; };

const paginas = {
  "index.html": "ivctech", "404.html": "ivctech", "privacidade/index.html": "ivctech", "dash/index.html": "ivctech",
  "faltec/index.html": "faltec", "faltec/abrir/index.html": "faltec", "abrir/index.html": "ivctech",
};
for (const [pagina, app] of Object.entries(paginas)) {
  const html = ler(pagina);
  const locais = [...html.matchAll(/<link rel="(?:icon|apple-touch-icon|manifest)" href="([^"]+)"/g)].map((m) => m[1]);
  ok(`${pagina}: sem o ícone vazio`, !html.includes('href="data:,"'));
  ok(`${pagina}: favicon, aba e Apple do ${app}`, [`/icones/${app}/favicon.ico`, `/icones/${app}/aba.svg`, `/icones/${app}/apple-180.png`].every((h) => locais.includes(h)), locais.join(" "));
  ok(`${pagina}: arquivos ligados existem`, locais.every(existe), locais.filter((u) => !existe(u)).join(" "));
}

const manifestos = [
  ["manifest.webmanifest", "ivctech", "/", "/", ["index.html", "privacidade/index.html", "dash/index.html"]],
  ["faltec/manifest.webmanifest", "Faltec", "/faltec/abrir/", "/faltec/", ["faltec/index.html", "faltec/abrir/index.html"]],
];
for (const [arquivo, nome, inicio, escopo, ligadas] of manifestos) {
  const m = JSON.parse(ler(arquivo));
  ok(`${arquivo}: nome, início, escopo e tela`, m.name === nome && m.start_url === inicio && m.scope === escopo && m.display === "standalone" && m.short_name === nome);
  ok(`${arquivo}: 192 e 512, comum e cortável`, ["any", "maskable"].every((p) => ["192x192", "512x512"].every((s) => m.icons.some((i) => i.purpose === p && i.sizes === s))));
  ok(`${arquivo}: cada ícone existe com o tamanho declarado`, m.icons.every((i) => existe(i.src) && lados(i.src) === i.sizes));
  for (const pagina of ligadas) ok(`${pagina}: liga o ${arquivo}`, ler(pagina).includes(`<link rel="manifest" href="/${arquivo}">`));
}

ok("favicon.ico na raiz, igual ao da pasta", existe("/favicon.ico") && fs.readFileSync(path.join(raiz, "favicon.ico")).equals(fs.readFileSync(path.join(raiz, "icones/ivctech/favicon.ico"))));

for (const pagina of ["index.html", "faltec/index.html", "privacidade/index.html", "dash/index.html"]) {
  const html = ler(pagina);
  const og = (p) => (html.match(new RegExp(`<meta property="og:${p}" content="([^"]*)">`)) || [])[1];
  ok(`${pagina}: título, descrição e prévia`, !!og("title") && !!og("description") && /^https:\/\/ivctech\.com\.br\//.test(og("url") || "") && existe((og("image") || "https://ivctech.com.br/nada").replace("https://ivctech.com.br", "")));
}

const abrir = ler("faltec/abrir/index.html");
ok("/faltec/abrir/ leva ao app", abrir.includes('<meta http-equiv="refresh" content="0; url=https://faltec.ivctech.com.br">') && abrir.includes('href="https://faltec.ivctech.com.br"'));
ok("páginas pessoais seguem fora", ["barbearia", "manicure", "links"].every((p) => !existe(`/${p}`) && !existe(`/${p}.html`)));

console.log(falhas ? `TESTE ICONES: ${falhas} FAIL` : "TESTE ICONES: VERDE");
process.exit(falhas ? 1 : 0);

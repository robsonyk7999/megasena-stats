// Imita a parte do Google Apps Script que o Codigo.gs usa, para testar o script
// de verdade no computador, sem planilha nem conta Google.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

function novaAba(nome) {
  const cel = [], cores = {};
  const ler = (r, c) => (cel[r] && cel[r][c] !== undefined ? cel[r][c] : '');
  const gravar = (r, c, v) => { (cel[r] = cel[r] || [])[c] = v; };
  return {
    getRange(r, c, nr = 1, nc = 1) {
      return {
        getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => ler(r + i, c + j))),
        getValue: () => ler(r, c),
        setValue: (v) => gravar(r, c, v),
        setValues: (m) => {
          if (m.length !== nr || m.some((l) => l.length !== nc)) throw new Error('tamanho do intervalo não bate');
          m.forEach((l, i) => l.forEach((v, j) => gravar(r + i, c + j, v)));
        },
        setNumberFormat() {},
        getSheet: () => ({ getName: () => nome }),
        setBackground() {},
        setBackgrounds: (m) => {
          if (m.length !== nr || m.some((l) => l.length !== nc)) throw new Error('tamanho do intervalo não bate');
          m.forEach((l, i) => l.forEach((v, j) => { cores[(r + i) + ',' + (c + j)] = v; }));
        },
      };
    },
    appendRow: (l) => { const r = Math.max(cel.length, 1); l.forEach((v, j) => gravar(r, j + 1, v)); },
    setFrozenRows() {},
    cor: (r, c) => cores[r + ',' + c] || null,
    linhas: () => cel.length - 1,
  };
}

function criar() {
  const abas = {}, props = {}, cache = {};
  const ctx = {
    console: { error() {} }, Date,
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({ getSheetByName: (n) => abas[n] || null, insertSheet: (n) => (abas[n] = novaAba(n)) }),
      flush() {},
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: (k) => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (t) => ({ texto: t, setMimeType() { return this; } }),
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 },
      getUuid: () => crypto.randomUUID(),
      computeDigest: (_, t) => [...crypto.createHash('sha256').update(t, 'utf8').digest()].map((b) => (b > 127 ? b - 256 : b)),
    },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps-script/Codigo.gs'), 'utf8'), ctx);
  const post = (corpo) => JSON.parse(ctx.doPost({ postData: { contents: typeof corpo === 'string' ? corpo : JSON.stringify(corpo) } }).texto);
  return { ctx, abas, props, cache, post };
}

module.exports = { criar };

// "node testes/planilha-falsa.js _site" abre o site com um bolão de mentira, para ver a página.
// Com 6 dezenas no fim ("... _site 1,2,3,4,5,6"), mostra o bolão completo já com o resultado.
if (require.main === module) {
  const http = require('http');
  const site = path.resolve(process.argv[2] || '_site');
  const b = criar();
  // `Date` do contexto precisa ser a mesma do Codigo.gs; os nomes aqui são inventados.
  b.ctx.criarAbas('Ana, Bruno, Carla, Davi, Elisa, Fabio, Gina, Hugo');
  if (process.argv[3]) {
    const P = b.abas.Palpites, passo = (i, k) => ((i * 7 + k * 8) % 60) + 1;
    for (let i = 0; i < 8; i++) P.getRange(i + 2, 3, 1, 9).setValues([[i * 7 + 1, i * 7 + 2, ...[0, 1, 2, 3, 4, 5, 6].map((k) => passo(i, k)).sort((x, y) => x - y)]]);
    b.abas.Complemento.getRange(2, 2).setValue(60);
    for (let i = 8; i < 14; i++) b.abas.Complemento.getRange(i - 5, 2, 1, 7).setValues([[0, 1, 2, 3, 4, 5, 6].map((k) => passo(i, k)).sort((x, y) => x - y)]);
    b.abas.Config.getRange(1, 2).setValue('NÃO');
    b.ctx.criarResultado();
    b.abas.Resultado.getRange(2, 2, 1, 6).setValues([process.argv[3].split(',').map(Number)]);
  }
  const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
  http.createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/exec') {
      let t = '';
      req.on('data', (d) => { t += d; }).on('end', () => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(b.post(t))); });
      return;
    }
    const nome = path.basename(req.url.split('?')[0]) || 'index.html';
    const arq = path.join(site, nome);
    if (!fs.existsSync(arq) || !tipos[path.extname(arq)]) { res.statusCode = 404; res.end(); return; }
    res.setHeader('content-type', tipos[path.extname(arq)]);
    res.end(fs.readFileSync(arq));
  }).listen(8766, '127.0.0.1', () => console.log('http://127.0.0.1:8766/bolao.html#s=local&c=' + b.props.CODIGO));
}

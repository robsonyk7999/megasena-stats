/**
 * Bolão da Mega da Virada: guarda os palpites do grupo nesta planilha.
 * A página src/bolao.html conversa com este script, que é o único que grava.
 *
 * O comentário abaixo limita o acesso do script a esta planilha, e a nenhuma outra da conta.
 * @OnlyCurrentDoc
 */

var ABA_PALPITES = 'Palpites';
var ABA_COMPLEMENTO = 'Complemento';
var ABA_CONFIG = 'Config';
var ABA_HISTORICO = 'Histórico';
var ABA_RESULTADO = 'Resultado';
var OURO = '#f6c744';
var PAGINA = 'https://robsonyk7999.github.io/megasena-stats/bolao.html';
var PESSOAS = 8;
var MAX_ERROS_PIN = 5;
var BLOQUEIO_SEGUNDOS = 600;

// Colunas da aba Palpites (1 = A)
var COL = { nome: 1, pin: 2, d8: 3, d9: 4, j7: 5, quando: 12 };
var TOTAL_COLUNAS = 12;

// ---------- menu da planilha ----------

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Bolão')
    .addItem('1. Preparar planilha', 'prepararPlanilha')
    .addItem('2. Gerar link do grupo', 'gerarLink')
    .addItem('3. Criar aba Resultado', 'prepararResultado')
    .addToUi();
}

function prepararPlanilha() {
  var ui = SpreadsheetApp.getUi();
  if (SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_PALPITES)) {
    ui.alert('A planilha já está preparada. Nada foi alterado.');
    return;
  }
  var r = ui.prompt('Participantes', 'Digite os ' + PESSOAS + ' nomes, separados por vírgula:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var erro = criarAbas(r.getResponseText());
  ui.alert(erro || 'Planilha pronta. Agora publique o script: Implantar > Nova implantação > App da Web.');
}

/** Cria as abas. Devolve uma mensagem de erro ou '' se deu certo. */
function criarAbas(texto) {
  var nomes = String(texto).split(',').map(function (n) { return n.trim(); }).filter(String);
  var unicos = nomes.filter(function (n, i) { return nomes.indexOf(n) === i; });
  if (unicos.length !== PESSOAS || nomes.length !== PESSOAS) {
    return 'São necessários ' + PESSOAS + ' nomes diferentes. Recebi ' + unicos.length + '.';
  }
  if (nomes.some(function (n) { return /^[=+\-@]/.test(n) || n.length > 30; })) return 'Há um nome inválido.';

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var p = ss.insertSheet(ABA_PALPITES);
  // Texto puro, para a planilha não transformar o PIN embaralhado em número.
  p.getRange(1, COL.pin, PESSOAS + 1, 1).setNumberFormat('@');
  p.getRange(1, 1, 1, TOTAL_COLUNAS).setValues([['Nome', 'PIN (apague para zerar)', 'Dezena no jogo de 8', 'Dezena no jogo de 9',
    'Jogo de 7: 1ª', '2ª', '3ª', '4ª', '5ª', '6ª', '7ª', 'Última mudança']]);
  p.getRange(2, 1, PESSOAS, 1).setValues(nomes.map(function (n) { return [n]; }));
  p.setFrozenRows(1);

  var c = ss.insertSheet(ABA_COMPLEMENTO);
  var linhas = [['Complemento', '1ª', '2ª', '3ª', '4ª', '5ª', '6ª', '7ª'], ['Última do jogo de 9', '', '', '', '', '', '', '']];
  for (var i = PESSOAS + 1; i <= 14; i++) linhas.push(['Jogo de 7 nº ' + i, '', '', '', '', '', '', '']);
  c.getRange(1, 1, linhas.length, 8).setValues(linhas);
  c.setFrozenRows(1);

  var g = ss.insertSheet(ABA_CONFIG);
  g.getRange(1, 1, 2, 2).setValues([['Palpites abertos (SIM ou NÃO)', 'SIM'], ['Link do grupo', '']]);

  var h = ss.insertSheet(ABA_HISTORICO);
  h.getRange(1, 1, 1, 4).setValues([['Quando', 'Nome', 'O quê', 'Valor']]);
  h.setFrozenRows(1);

  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('CODIGO')) props.setProperty('CODIGO', Utilities.getUuid().replace(/-/g, ''));
  if (!props.getProperty('SAL')) props.setProperty('SAL', Utilities.getUuid());
  return '';
}

function gerarLink() {
  var ui = SpreadsheetApp.getUi();
  var codigo = PropertiesService.getScriptProperties().getProperty('CODIGO');
  if (!codigo) { ui.alert('Rode antes o item 1. Preparar planilha.'); return; }
  var r = ui.prompt('Link do grupo', 'Cole a URL do App da Web (termina em /exec):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var m = r.getResponseText().match(/\/s\/([\w-]+)\/exec/);
  if (!m) { ui.alert('Essa URL não parece a do App da Web. Ela precisa terminar em /exec.'); return; }
  var link = PAGINA + '#s=' + m[1] + '&c=' + codigo;
  SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_CONFIG).getRange(2, 2).setValue(link);
  ui.alert('Link do grupo', 'Mande este link aos participantes. Ele também ficou na aba Config.\n\n' + link, ui.ButtonSet.OK);
}

// ---------- resultado do sorteio ----------

function prepararResultado() {
  var erro = criarResultado();
  SpreadsheetApp.getUi().alert(erro || 'Aba Resultado pronta. Depois do sorteio, digite as 6 dezenas nas células amarelas.');
}

/** Cria a aba Resultado, sem mexer nas outras. Se ela já existe, só refaz a conta. */
function criarResultado() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss.getSheetByName(ABA_PALPITES)) return 'Rode antes o item 1. Preparar planilha.';
  if (!ss.getSheetByName(ABA_RESULTADO)) {
    var aba = ss.insertSheet(ABA_RESULTADO);
    aba.getRange(1, 1, 2, 7).setValues([['', '1ª', '2ª', '3ª', '4ª', '5ª', '6ª'], ['Dezenas sorteadas', '', '', '', '', '', '']]);
    aba.getRange(2, 2, 1, 6).setBackground('#fff2cc');
  }
  atualizarResultado();
  return '';
}

/** O Google chama esta função sozinho a cada mudança feita à mão na planilha. */
function onEdit(e) {
  if (e.range.getSheet().getName() === ABA_RESULTADO) atualizarResultado();
}

/** Diz o que falta corrigir nas dezenas sorteadas, ou '' se estão certas. */
function problemaNoSorteio(celulas) {
  var cheias = celulas.filter(function (v) { return v !== ''; });
  if (!cheias.length) return 'Digite as 6 dezenas sorteadas.';
  if (!cheias.every(dezena)) return 'Corrija: só valem números inteiros de 1 a 60.';
  if (cheias.some(function (v, i) { return cheias.indexOf(v) !== i; })) return 'Corrija: há dezena repetida.';
  if (cheias.length < 6) return 'Faltam ' + (6 - cheias.length) + ' de 6 dezenas.';
  return '';
}

/** Refaz a tabela de prêmios e as cores. Nas abas Palpites e Complemento muda só a cor, nunca o valor. */
function atualizarResultado() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var aba = ss.getSheetByName(ABA_RESULTADO);
  var problema = problemaNoSorteio(aba.getRange(2, 2, 1, 6).getValues()[0]);
  var res = lerEstado().resultado;
  var linhas = [['Situação', problema || 'Tudo certo. O resultado já aparece na página.', '', '', ''], ['', '', '', '', ''],
    ['Jogo', 'Acertos', 'Senas', 'Quinas', 'Quadras']];
  var cores = [null, null, null];
  for (var i = 0; i < 16; i++) {
    var j = res && res.jogos[i];
    linhas.push(!j ? ['', '', '', '', ''] : j.acertos === null ? [j.nome, 'incompleto', '', '', ''] : [j.nome, j.acertos, j.senas, j.quinas, j.quadras]);
    cores.push(j && j.acertos >= 4 ? OURO : null);
  }
  linhas.push(res ? ['Total de prêmios', '', res.senas, res.quinas, res.quadras] : ['', '', '', '', '']);
  cores.push(null);
  var faixa = aba.getRange(4, 1, linhas.length, 5);
  faixa.setValues(linhas);
  faixa.setBackgrounds(cores.map(function (c) { return [c, c, c, c, c]; }));

  [[ABA_PALPITES, 2, COL.d8, PESSOAS, 9], [ABA_COMPLEMENTO, 2, 2, 15 - PESSOAS, 7]].forEach(function (a) {
    var r = ss.getSheetByName(a[0]).getRange(a[1], a[2], a[3], a[4]);
    r.setBackgrounds(r.getValues().map(function (l) {
      return l.map(function (v) { return res && res.dezenas.indexOf(v) >= 0 ? OURO : null; });
    }));
  });
}

/** Quantos grupos de k cabem em n. */
function combina(n, k) {
  if (k > n) return 0;
  var r = 1;
  for (var i = 1; i <= k; i++) r = r * (n - k + i) / i;
  return r;
}

/** Uma aposta de 7, 8 ou 9 dezenas vale por várias de 6, e cada uma delas pode ganhar. */
function premiar(nome, dezenas, sorteadas) {
  if (!dezenas) return { nome: nome, acertos: null, senas: 0, quinas: 0, quadras: 0 };
  var h = dezenas.filter(function (d) { return sorteadas.indexOf(d) >= 0; }).length;
  var resto = dezenas.length - h;
  return { nome: nome, acertos: h, senas: combina(h, 6), quinas: combina(h, 5) * resto, quadras: combina(h, 4) * combina(resto, 2) };
}

/** Ordem dos jogos: 14 de 7 dezenas, depois o de 8 e o de 9. */
function calcularResultado(estado, sorteadas) {
  var ps = estado.pessoas;
  var jogos = ps.map(function (p) { return premiar(p.nome, p.j7, sorteadas); });
  estado.jogos7.forEach(function (j, i) { jogos.push(premiar('Jogo ' + (PESSOAS + 1 + i), j, sorteadas)); });
  jogos.push(premiar('Jogo de 8 dezenas', jogo(ps.map(function (p) { return p.d8; }), 8), sorteadas));
  jogos.push(premiar('Jogo de 9 dezenas', jogo(ps.map(function (p) { return p.d9; }).concat(estado.ultima9), 9), sorteadas));
  var soma = function (c) { return jogos.reduce(function (t, j) { return t + j[c]; }, 0); };
  return { dezenas: sorteadas, jogos: jogos, senas: soma('senas'), quinas: soma('quinas'), quadras: soma('quadras') };
}

// ---------- atendimento da página ----------

function doGet() {
  return ContentService.createTextOutput('O script do bolão está funcionando. Abra o bolão pelo link do grupo.');
}

function doPost(e) {
  var resposta;
  try {
    resposta = atender(JSON.parse(e.postData.contents));
  } catch (err) {
    console.error(err);
    resposta = { ok: false, erro: 'O bolão não conseguiu atender agora. Tente de novo em alguns segundos.' };
  }
  return ContentService.createTextOutput(JSON.stringify(resposta)).setMimeType(ContentService.MimeType.JSON);
}

function atender(p) {
  var codigo = PropertiesService.getScriptProperties().getProperty('CODIGO');
  if (!codigo || !p || p.codigo !== codigo) {
    return { ok: false, tipo: 'codigo', erro: 'Este link não vale mais. Peça o link atual do grupo.' };
  }
  if (p.acao === 'estado') return { ok: true, estado: lerEstado() };
  if (p.acao !== 'entrar' && p.acao !== 'salvar') return { ok: false, erro: 'Pedido desconhecido.' };

  // Um pedido por vez: duas pessoas não conseguem pegar a mesma dezena.
  var trava = LockService.getScriptLock();
  trava.waitLock(15000);
  try {
    var r = conferirPin(p.nome, p.pin);
    if (r.ok && p.acao === 'salvar') r = salvar(r.linha, p.nome, p.campo, p.valor);
    SpreadsheetApp.flush();
    var saida = { ok: r.ok, estado: lerEstado() };
    if (!r.ok) { saida.erro = r.erro; saida.tipo = r.tipo; }
    return saida;
  } finally {
    trava.releaseLock();
  }
}

function abaPalpites() {
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_PALPITES);
}

function dezena(v) {
  return typeof v === 'number' && v % 1 === 0 && v >= 1 && v <= 60;
}

/** Devolve as dezenas em ordem, ou null se não forem exatamente `quantas` diferentes. */
function jogo(lista, quantas) {
  if (!Array.isArray(lista) || lista.length !== quantas || !lista.every(dezena)) return null;
  var ord = lista.slice().sort(function (a, b) { return a - b; });
  return ord.some(function (d, i) { return i && d === ord[i - 1]; }) ? null : ord;
}

function lerEstado() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var pessoas = abaPalpites().getRange(2, 1, PESSOAS, TOTAL_COLUNAS).getValues().map(function (l) {
    var quando = l[COL.quando - 1];
    return {
      nome: String(l[COL.nome - 1]),
      temPin: l[COL.pin - 1] !== '',
      d8: dezena(l[COL.d8 - 1]) ? l[COL.d8 - 1] : null,
      d9: dezena(l[COL.d9 - 1]) ? l[COL.d9 - 1] : null,
      j7: jogo(l.slice(COL.j7 - 1, COL.j7 + 6), 7),
      quando: quando instanceof Date ? quando.toISOString() : null
    };
  });
  var comp = ss.getSheetByName(ABA_COMPLEMENTO).getRange(2, 2, 15 - PESSOAS, 7).getValues();
  var estado = {
    pessoas: pessoas,
    ultima9: dezena(comp[0][0]) ? comp[0][0] : null,
    jogos7: comp.slice(1).map(function (l) { return jogo(l, 7); }),
    aberto: estaAberto(),
    resultado: null
  };
  var aba = ss.getSheetByName(ABA_RESULTADO);
  var sorteadas = aba && jogo(aba.getRange(2, 2, 1, 6).getValues()[0], 6);
  if (sorteadas) estado.resultado = calcularResultado(estado, sorteadas);
  return estado;
}

function estaAberto() {
  var v = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_CONFIG).getRange(1, 2).getValue();
  return String(v).trim().toUpperCase() === 'SIM';
}

function embaralhar(nome, pin) {
  var sal = PropertiesService.getScriptProperties().getProperty('SAL');
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sal + '|' + nome + '|' + pin, Utilities.Charset.UTF_8);
  return 'h:' + bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

/** Confere o PIN. No primeiro acesso, grava o PIN escolhido. */
function conferirPin(nome, pin) {
  var aba = abaPalpites();
  var linhas = aba.getRange(2, 1, PESSOAS, 2).getValues();
  var i = linhas.map(function (l) { return String(l[0]); }).indexOf(nome);
  if (i < 0) return { ok: false, tipo: 'pin', erro: 'Esse nome não está na lista.' };
  if (typeof pin !== 'string' || !/^\d{4}$/.test(pin)) return { ok: false, tipo: 'pin', erro: 'O PIN precisa ter 4 números.' };

  var guardado = String(linhas[i][1]);
  if (guardado === '') {
    aba.getRange(i + 2, COL.pin).setValue(embaralhar(nome, pin));
    registrar(nome, 'Criou o PIN', '');
    return { ok: true, linha: i + 2 };
  }
  var cache = CacheService.getScriptCache();
  var erros = Number(cache.get('erros_' + i) || 0);
  if (erros >= MAX_ERROS_PIN) return { ok: false, tipo: 'pin', erro: 'Muitos PINs errados. Espere 10 minutos e tente de novo.' };
  if (guardado !== embaralhar(nome, pin)) {
    cache.put('erros_' + i, String(erros + 1), BLOQUEIO_SEGUNDOS);
    return { ok: false, tipo: 'pin', erro: 'PIN errado para ' + nome + '. Se esqueceu, peça para zerar na planilha.' };
  }
  cache.remove('erros_' + i);
  return { ok: true, linha: i + 2 };
}

function salvar(linha, nome, campo, valor) {
  if (!estaAberto()) return { ok: false, erro: 'Os palpites já foram encerrados.' };
  var aba = abaPalpites();
  var outros = lerEstado().pessoas.filter(function (x) { return x.nome !== nome; });

  if (campo === 'd8' || campo === 'd9') {
    if (valor !== null && !dezena(valor)) return { ok: false, erro: 'Escolha uma dezena de 1 a 60.' };
    var dono = outros.filter(function (x) { return valor !== null && x[campo] === valor; })[0];
    if (dono) return { ok: false, erro: 'A dezena ' + valor + ' acabou de ser escolhida por ' + dono.nome + '. Escolha outra.' };
    aba.getRange(linha, COL[campo]).setValue(valor === null ? '' : valor);
  } else if (campo === 'j7') {
    var j = valor === null ? null : jogo(valor, 7);
    if (valor !== null && !j) return { ok: false, erro: 'Escolha 7 dezenas diferentes, de 1 a 60.' };
    var igual = outros.filter(function (x) { return j && x.j7 && x.j7.join() === j.join(); })[0];
    if (igual) return { ok: false, erro: igual.nome + ' já fez exatamente esse jogo. Troque pelo menos uma dezena.' };
    aba.getRange(linha, COL.j7, 1, 7).setValues([j || ['', '', '', '', '', '', '']]);
  } else {
    return { ok: false, erro: 'Pedido desconhecido.' };
  }
  aba.getRange(linha, COL.quando).setValue(new Date());
  registrar(nome, { d8: 'Jogo de 8', d9: 'Jogo de 9', j7: 'Jogo de 7' }[campo], valor === null ? 'apagou' : [].concat(valor).join(' '));
  return { ok: true };
}

function registrar(nome, oque, valor) {
  SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_HISTORICO).appendRow([new Date(), nome, oque, valor]);
}

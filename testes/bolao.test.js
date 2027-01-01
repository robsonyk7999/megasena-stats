// Testa as regras do bolão usando o Codigo.gs de verdade.
const assert = require('assert');
const { criar } = require('./planilha-falsa.js');

const NOMES = ['Ana', 'Bruno', 'Carla', 'Davi', 'Elisa', 'Fabio', 'Gina', 'Hugo'];
function pronto() {
  const b = criar();
  assert.strictEqual(b.ctx.criarAbas(NOMES.join(', ')), '');
  const pedir = (p) => b.post({ codigo: b.props.CODIGO, ...p });
  const salvar = (nome, campo, valor, pin = '1234') => pedir({ acao: 'salvar', nome, pin, campo, valor });
  const pessoa = (nome) => pedir({ acao: 'estado' }).estado.pessoas.find((x) => x.nome === nome);
  return { ...b, pedir, salvar, pessoa };
}

const testes = {
  'exige 8 nomes diferentes'() {
    assert.match(criar().ctx.criarAbas('Ana, Bruno'), /8 nomes/);
    assert.match(criar().ctx.criarAbas('Ana,Ana,Carla,Davi,Elisa,Fabio,Gina,Hugo'), /8 nomes/);
  },
  'recusa quem não tem o código do link'() {
    const b = pronto();
    for (const codigo of ['errado', '', undefined]) {
      const r = b.post({ codigo, acao: 'estado' });
      assert.strictEqual(r.tipo, 'codigo');
      assert.strictEqual(r.estado, undefined);
    }
  },
  'nunca devolve o PIN nem o guarda aberto'() {
    const b = pronto();
    const r = b.pedir({ acao: 'entrar', nome: 'Ana', pin: '4821' });
    assert(r.ok && r.estado.pessoas[0].temPin);
    assert(!JSON.stringify(r).includes('4821') && !JSON.stringify(r).includes('h:'));
    assert.match(b.abas.Palpites.getRange(2, 2).getValue(), /^h:[0-9a-f]{64}$/);
  },
  'PIN errado não altera e bloqueia depois de 5 erros'() {
    const b = pronto();
    assert(b.salvar('Ana', 'd8', 10).ok);
    for (let i = 0; i < 5; i++) assert.match(b.salvar('Ana', 'd8', 11, '0000').erro, /PIN errado/);
    assert.match(b.salvar('Ana', 'd8', 11).erro, /10 minutos/);
    assert.strictEqual(b.pessoa('Ana').d8, 10);
    assert(b.salvar('Bruno', 'd8', 11).ok, 'o bloqueio vale só para um nome');
  },
  'apagar o PIN na planilha permite criar outro'() {
    const b = pronto();
    b.salvar('Ana', 'd8', 10);
    b.abas.Palpites.getRange(2, 2).setValue('');
    assert(b.pedir({ acao: 'entrar', nome: 'Ana', pin: '9999' }).ok);
    assert.strictEqual(b.pessoa('Ana').d8, 10);
  },
  'dezena não se repete no mesmo jogo, mas pode estar nos dois'() {
    const b = pronto();
    assert(b.salvar('Ana', 'd8', 10).ok);
    assert.match(b.salvar('Bruno', 'd8', 10).erro, /Ana/);
    assert.strictEqual(b.pessoa('Bruno').d8, null);
    assert(b.salvar('Bruno', 'd9', 10).ok);
    assert(b.salvar('Ana', 'd8', 12).ok, 'pode trocar a própria dezena');
    assert(b.salvar('Bruno', 'd8', 10).ok, 'a dezena trocada fica livre');
    assert(b.salvar('Bruno', 'd8', null).ok);
    assert.strictEqual(b.pessoa('Bruno').d8, null);
  },
  'jogo de 7 é conferido e guardado em ordem'() {
    const b = pronto();
    assert(b.salvar('Ana', 'j7', [60, 1, 33, 20, 5, 47, 12]).ok);
    assert.deepStrictEqual(b.pessoa('Ana').j7, [1, 5, 12, 20, 33, 47, 60]);
    assert.match(b.salvar('Bruno', 'j7', [1, 5, 12, 20, 33, 47, 60]).erro, /Ana/);
    for (const ruim of [[1, 2, 3], [1, 1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6, 61], [1, 2, 3, 4, 5, 6, '7'], '=1+1', {}]) {
      assert(!b.salvar('Bruno', 'j7', ruim).ok);
    }
    assert.strictEqual(b.pessoa('Bruno').j7, null);
  },
  'recusa valores e nomes inválidos'() {
    const b = pronto();
    for (const ruim of [0, 61, 1.5, '10', '=A1', undefined, [10]]) assert(!b.salvar('Ana', 'd8', ruim).ok);
    assert(!b.salvar('Zeca', 'd8', 10).ok);
    assert(!b.salvar('Ana', 'pin', 10).ok);
    assert(!b.salvar('Ana', 'd8', 10, '12').ok);
    assert(!b.post('isto não é JSON').ok);
  },
  'Config NÃO encerra os palpites'() {
    const b = pronto();
    b.abas.Config.getRange(1, 2).setValue('NÃO');
    assert.match(b.salvar('Ana', 'd8', 10).erro, /encerrados/);
    assert.strictEqual(b.pedir({ acao: 'estado' }).estado.aberto, false);
  },
  'mostra o complemento colado na planilha'() {
    const b = pronto();
    b.abas.Complemento.getRange(2, 2).setValue(59);
    b.abas.Complemento.getRange(8, 2, 1, 7).setValues([[7, 6, 5, 4, 3, 2, 1]]);
    const e = b.pedir({ acao: 'estado' }).estado;
    assert.strictEqual(e.ultima9, 59);
    assert.strictEqual(e.jogos7.length, 6);
    assert.deepStrictEqual(e.jogos7[5], [1, 2, 3, 4, 5, 6, 7]);
  },
  'conta os prêmios de cada tamanho de aposta'() {
    const { premiar } = criar().ctx;
    const esperado = { 7: [[0, 0, 3], [0, 2, 5], [1, 6, 0]], 8: [[0, 0, 6], [0, 3, 15], [1, 12, 15]], 9: [[0, 0, 10], [0, 4, 30], [1, 18, 45]] };
    for (const k of [7, 8, 9]) {
      const aposta = Array.from({ length: k }, (_, i) => i + 1);
      for (let h = 0; h <= 6; h++) {
        const sorteio = [...aposta.slice(0, h), ...[50, 51, 52, 53, 54, 55].slice(h)];
        const r = premiar('x', aposta, sorteio);
        assert.strictEqual(r.acertos, h);
        assert.deepStrictEqual([r.senas, r.quinas, r.quadras], h < 4 ? [0, 0, 0] : esperado[k][h - 4]);
      }
    }
  },
  'aba Resultado: só publica com 6 dezenas certas e não muda palpites'() {
    const b = pronto();
    assert.strictEqual(b.pedir({ acao: 'estado' }).estado.resultado, null, 'sem a aba, nada muda');
    NOMES.forEach((n, i) => {
      b.salvar(n, 'd8', i + 1); b.salvar(n, 'd9', i + 11);
      b.salvar(n, 'j7', [0, 1, 2, 3, 4, 5, 6].map((k) => i * 7 + k + 1));
    });
    b.abas.Complemento.getRange(2, 2).setValue(60);
    const foto = () => JSON.stringify([b.abas.Palpites.getRange(1, 1, 9, 12).getValues(), b.abas.Complemento.getRange(1, 1, 8, 8).getValues()]);
    const antes = foto();
    assert.strictEqual(b.ctx.criarResultado(), '');
    const R = b.abas.Resultado;
    const digitar = (l) => { R.getRange(2, 2, 1, 6).setValues([l]); b.ctx.onEdit({ range: R.getRange(2, 2) }); return b.pedir({ acao: 'estado' }).estado.resultado; };
    for (const [l, msg] of [[['', '', '', '', '', ''], /Digite/], [[1, 2, 3, '', '', ''], /Faltam 3/], [[1, 1, 2, 3, 4, 5], /repetida/], [[1, 2, 3, 4, 5, 61], /1 a 60/], [[1, 2, 3, 4, 5, 'x'], /1 a 60/]]) {
      assert.strictEqual(digitar(l), null);
      assert.match(R.getRange(4, 2).getValue(), msg);
      assert.strictEqual(b.abas.Palpites.cor(2, 5), null);
    }
    const r = digitar([5, 60, 1, 2, 3, 4]);
    assert.deepStrictEqual(r.dezenas, [1, 2, 3, 4, 5, 60]);
    assert.strictEqual(r.jogos.length, 16);
    assert.deepStrictEqual(r.jogos[0], { nome: 'Ana', acertos: 5, senas: 0, quinas: 2, quadras: 5 });
    assert.strictEqual(r.jogos[8].acertos, null, 'jogo ainda não preenchido');
    assert.strictEqual(r.jogos[14].acertos, 5);
    assert.strictEqual(r.jogos[15].acertos, 1);
    assert.deepStrictEqual([r.senas, r.quinas, r.quadras], [0, 5, 20]);
    assert(b.abas.Palpites.cor(2, 5) && !b.abas.Palpites.cor(2, 10) && b.abas.Complemento.cor(2, 2));
    assert.deepStrictEqual(R.getRange(23, 1, 1, 5).getValues()[0], ['Total de prêmios', '', 0, 5, 20]);
    assert.strictEqual(foto(), antes, 'nenhum palpite pode mudar');
    digitar(['', '', '', '', '', '']);
    assert.strictEqual(b.abas.Palpites.cor(2, 5), null);
    assert.strictEqual(R.getRange(23, 1).getValue(), '');
  },
};

for (const [nome, t] of Object.entries(testes)) { t(); console.log('   ok: ' + nome); }

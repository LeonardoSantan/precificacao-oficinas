/**
 * Ponte entre o site "Precificação de oficinas" e esta planilha.
 *
 * Como usar: veja COMO-CONFIGURAR.md no repositório.
 * 1. Troque a SENHA abaixo pela senha do grupo.
 * 2. Implantar > Nova implantação > App da Web
 *    (Executar como: Eu; Quem pode acessar: Qualquer pessoa).
 *
 * Abas usadas (são criadas sozinhas no primeiro salvamento):
 *   Produtos  - um produto por linha
 *   Insumos   - um insumo por linha, ligado ao produto pelo "id"
 *   Histórico - uma linha por salvamento, nunca é apagada
 */

const SENHA = 'troque-esta-senha';

const ABA_PRODUTOS = 'Produtos';
const ABA_INSUMOS = 'Insumos';
const ABA_HISTORICO = 'Histórico';

const COL_PRODUTOS = ['id', 'Produto', 'Rendimento', 'Unidade', 'Tamanho', 'Tempo (min)',
  'Valor da hora (R$)', 'Margem (%)', 'Arredondamento (R$)',
  'Custo total (R$)', 'Custo por unidade (R$)', 'Preço sugerido (R$)'];
const COL_INSUMOS = ['id do produto', 'Produto', 'Insumo', 'Tipo', 'Preço pago (R$)',
  'Conteúdo da embalagem', 'Unidade', 'Quantidade usada', 'Um por unidade produzida',
  'Valor unitário (R$)', 'Custo (R$)'];
const COL_HISTORICO = ['Data e hora', 'Quem salvou', 'Produtos', 'Dados (JSON)'];

const TIPOS = { ing: 'Ingrediente', emb: 'Embalagem', desp: 'Gás e despesas' };

function doGet() {
  return json_(lerTudo_());
}

function doPost(e) {
  let pedido;
  try { pedido = JSON.parse(e.postData.contents); }
  catch (err) { return json_({ ok: false, erro: 'Pedido inválido.' }); }

  if (pedido.senha !== SENHA) return json_({ ok: false, erro: 'senha' });

  const trava = LockService.getScriptLock();
  if (!trava.tryLock(20000)) return json_({ ok: false, erro: 'A planilha está ocupada. Tente de novo.' });
  try {
    const atual = versao_();
    if (!pedido.forcar && pedido.base && atual && pedido.base !== atual) {
      return json_({ ok: false, erro: 'conflito', versao: atual });
    }
    escreverTudo_(pedido.prods || [], String(pedido.quem || ''));
    const nova = marcarVersao_();
    return json_({ ok: true, versao: nova });
  } finally {
    trava.releaseLock();
  }
}

/** Edições feitas direto na planilha também mudam a versão. */
function onEdit(e) {
  const nome = e && e.range && e.range.getSheet().getName();
  if (nome === ABA_PRODUTOS || nome === ABA_INSUMOS) marcarVersao_();
}

function lerTudo_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const abaP = ss.getSheetByName(ABA_PRODUTOS);
  const abaI = ss.getSheetByName(ABA_INSUMOS);
  if (!abaP) return { ok: true, prods: [], versao: versao_() };

  const linhasP = abaP.getDataRange().getValues().slice(1).filter(l => l[0] !== '' || l[1] !== '');
  const linhasI = abaI ? abaI.getDataRange().getValues().slice(1).filter(l => l[2] !== '') : [];
  const tipoPorNome = {};
  Object.keys(TIPOS).forEach(k => tipoPorNome[TIPOS[k].toLowerCase()] = k);

  const prods = linhasP.map((l, i) => {
    const id = String(l[0] !== '' ? l[0] : 'p' + (i + 1));
    return {
      id: id, nome: String(l[1]), rend: l[2], uni: String(l[3]), tam: String(l[4]),
      min: l[5], hora: l[6], marg: l[7], arr: String(l[8] === '' ? 0.5 : l[8]),
      itens: linhasI.filter(x => String(x[0]) === id).map(x => ({
        n: String(x[2]),
        c: tipoPorNome[String(x[3]).toLowerCase()] || 'ing',
        preco: x[4], cont: x[5], u: String(x[6]), q: x[7],
        por: /^(sim|s|x|true|1)$/i.test(String(x[8]).trim())
      }))
    };
  });
  return { ok: true, prods: prods, versao: versao_() };
}

function escreverTudo_(prods, quem) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const linhasP = prods.map(p => [p.id, p.nome, num_(p.rend), p.uni, p.tam, num_(p.min),
    num_(p.hora), num_(p.marg), num_(p.arr), num_(p.calc && p.calc.total),
    num_(p.calc && p.calc.porU), num_(p.calc && p.calc.sug)]);
  const linhasI = [];
  prods.forEach(p => (p.itens || []).forEach((x, i) => linhasI.push([p.id, p.nome, x.n,
    TIPOS[x.c] || TIPOS.ing, num_(x.preco), num_(x.cont), x.u, num_(x.q), x.por ? 'Sim' : 'Não',
    num_(p.calc && p.calc.rows && p.calc.rows[i] && p.calc.rows[i].unit),
    num_(p.calc && p.calc.rows && p.calc.rows[i] && p.calc.rows[i].cost)])));

  preencher_(aba_(ss, ABA_PRODUTOS, COL_PRODUTOS), COL_PRODUTOS, linhasP, [2, 4, 5]);
  preencher_(aba_(ss, ABA_INSUMOS, COL_INSUMOS), COL_INSUMOS, linhasI, [2, 3, 7]);

  const hist = aba_(ss, ABA_HISTORICO, COL_HISTORICO);
  const semCalc = prods.map(p => { const c = Object.assign({}, p); delete c.calc; return c; });
  hist.appendRow([new Date(), quem, prods.map(p => p.nome).join(', '), JSON.stringify(semCalc)]);
}

function aba_(ss, nome, cabecalho) {
  let aba = ss.getSheetByName(nome);
  if (!aba) {
    aba = ss.insertSheet(nome);
    aba.getRange(1, 1, 1, cabecalho.length).setValues([cabecalho]).setFontWeight('bold');
    aba.setFrozenRows(1);
  }
  return aba;
}

/** Reescreve os dados (mantém o cabeçalho). colunasTexto: colunas (1 = A) guardadas como texto. */
function preencher_(aba, cabecalho, linhas, colunasTexto) {
  aba.getRange(1, 1, 1, cabecalho.length).setValues([cabecalho]).setFontWeight('bold');
  const ultima = aba.getLastRow();
  if (ultima > 1) aba.getRange(2, 1, ultima - 1, aba.getMaxColumns()).clearContent();
  if (!linhas.length) return;
  colunasTexto.forEach(c => aba.getRange(2, c, linhas.length, 1).setNumberFormat('@'));
  aba.getRange(2, 1, linhas.length, cabecalho.length).setValues(linhas);
}

function num_(v) {
  if (v === '' || v === null || v === undefined) return '';
  const x = parseFloat(String(v).replace(',', '.'));
  return isFinite(x) ? x : '';
}

function versao_() {
  return PropertiesService.getScriptProperties().getProperty('versao') || '';
}

function marcarVersao_() {
  const v = new Date().toISOString();
  PropertiesService.getScriptProperties().setProperty('versao', v);
  return v;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

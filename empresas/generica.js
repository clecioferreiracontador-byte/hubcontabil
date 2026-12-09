/* Empresas cadastradas pelo próprio Hub (Área técnica › Nova empresa).
   A configuração salva no cadastro (nome, logo e a classificação dos grupos do plano de contas) vira aqui o
   window.EMP_CFG no mesmo formato das empresas feitas à mão (empresas/landix.js, centerfrio.js):
   DRE com as linhas-chave da NHD (6 receita bruta, 14 receita líquida, 85 resultado antes do IR, 89 lucro
   líquido...) e cada grupo do plano como linha dentro dela; balanço pelos grupos patrimoniais.
   LALUR, mercado, mapa e as conciliações específicas ficam para a personalização da empresa.
   Configuração salva ({id, titulo, curto, sub, logo, logoSeloClaro, nivel, dre, grupos, linhas, savedAt}):
     dre:    [{c: conta, d: descrição, k: categoria da DRE (CATS) ou ''}]
     grupos: [{c, d, k: 'ac' | 'anc' | 'pc' | 'pnc' | 'pl' | ''}]
     linhas: [{c, d, k: linha do balanço (LINHAS) ou ''}]
   Fica no Firebase (empresas/<id>/dados/config) e, neste navegador, na chave "hubEmpCfg" da empresa. */
(function(){
  var CATS = [
    ['rb', 'Receita bruta', 6, 'CD'], ['ded', '( - ) Deduções da receita', 7, 'DC'], ['custo', '( - ) Custos', 15, 'DC'],
    ['dcom', 'Despesas comerciais', 62, 'DC'], ['dop', 'Despesas operacionais / administrativas', 69, 'DC'],
    ['depr', 'Depreciação e amortização', 59, 'DC'], ['out', 'Outras receitas e despesas', 79, 'DC'],
    ['rfin', 'Receitas financeiras', 83, 'DC'], ['dfin', 'Despesas financeiras', 84, 'DC'],
    ['ir', 'IRPJ', 87, 'DC'], ['cs', 'CSLL', 88, 'DC']
  ];
  var GRUPOS = [['ac', 'Ativo circulante'], ['anc', 'Ativo não circulante'], ['pc', 'Passivo circulante'], ['pnc', 'Passivo não circulante'], ['pl', 'Patrimônio líquido']];
  var LINHAS = [
    ['caixa', 'Caixa e equivalentes', 'ac', 1], ['cred', 'Clientes e outros créditos', 'ac', 1], ['trib', 'Tributos a recuperar', 'ac', 1], ['est', 'Estoques', 'ac', 1],
    ['rlp', 'Realizável a longo prazo', 'anc', 1], ['inv', 'Investimentos', 'anc', 1], ['imo', 'Imobilizado', 'anc', 1], ['intang', 'Intangível', 'anc', 1],
    ['forn', 'Fornecedores', 'pc', -1], ['empCP', 'Empréstimos e financiamentos (CP)', 'pc', -1], ['obrT', 'Obrigações trabalhistas', 'pc', -1],
    ['obrTrib', 'Obrigações tributárias', 'pc', -1], ['outrosPC', 'Outras contas a pagar', 'pc', -1],
    ['empLP', 'Empréstimos e financiamentos (LP)', 'pnc', -1], ['tribFed', 'Tributos e parcelamentos (LP)', 'pnc', -1], ['tribEst', 'Outros tributos (LP)', 'pnc', -1],
    ['capSoc', 'Capital social', 'pl', -1], ['resLucros', 'Reservas de lucros', 'pl', -1], ['ajusteAval', 'Ajuste de avaliação patrimonial', 'pl', -1],
    ['lucrosAcum', 'Lucros / prejuízos acumulados', 'pl', -1], ['resExerc', 'Resultado do exercício', 'pl', -1]
  ];
  var norm = function(s){ return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim(); };
  var segs = function(c){ return String(c).split('.').length; };
  var paiDe = function(c){ var p = String(c).split('.'); p.pop(); return p.join('.'); };

  // ---------- sugestão automática (pelo nome da conta e dos grupos acima dela) ----------
  var REGRAS_DRE = [
    [/DEDU|DEVOLU|CANCELAMENT|ABATIMENT|(IMPOSTOS?|TRIBUTOS?) (S\/|SOBRE|INCIDENTES)/, 'ded'],
    [/IMPOSTO DE RENDA|\bIRPJ\b|PROVISAO (PARA )?(O )?(IR|IMPOSTO)\b/, 'ir'],
    [/CONTRIBUICAO SOCIAL|\bCSLL\b/, 'cs'],
    [/RECEITAS? FINANCEIR|RENDIMENTOS? (DE |SOBRE )?APLICA|JUROS ATIVOS|DESCONTOS OBTIDOS|VARIACA[OE]S? CAMBIA(L|IS) ATIVA/, 'rfin'],
    [/FINANCEIR|JUROS PASSIVOS|TARIFAS BANC|\bIOF\b/, 'dfin'],
    [/DEPRECIA|AMORTIZA|EXAUSTA/, 'depr'],
    [/CUSTO|\bCMV\b|\bCPV\b|\bCSP\b/, 'custo'],
    [/OUTRAS RECEITAS|OUTRAS DESPESAS|NAO OPERACION|ALIENACAO|EQUIVALENCIA|DESCONTINUAD/, 'out'],
    [/DESPESAS? (COM |DE )?(VENDAS?|COMERCI|MARKETING)|COMERCIAIS|PUBLICIDADE|PROPAGANDA|COMISSO/, 'dcom'],
    [/RECEITA|FATURAMENTO|VENDAS? DE/, 'rb'],
    [/DESPESA|GASTO|ADMINISTRATIV|PESSOAL|GERAIS/, 'dop']
  ];
  function catDe(nomes){ for (var i = 0; i < nomes.length; i++){ var n = norm(nomes[i]); for (var j = 0; j < REGRAS_DRE.length; j++) if (REGRAS_DRE[j][0].test(n)) return REGRAS_DRE[j][1]; } return ''; }
  function grupoDe(c, d){
    var n = norm(d), a = c.charAt(0);
    if (a === '1') return /NAO CIRCULANTE|LONGO PRAZO|PERMANENTE/.test(n) ? 'anc' : /CIRCULANTE/.test(n) ? 'ac' : (c === '1.1' ? 'ac' : 'anc');
    if (/PATRIMONIO|CAPITAL SOCIAL/.test(n)) return 'pl';
    if (/NAO CIRCULANTE|LONGO PRAZO|EXIGIVEL A LONGO/.test(n)) return 'pnc';
    if (/CIRCULANTE/.test(n)) return 'pc';
    return c === '2.1' ? 'pc' : '';
  }
  function linhaDe(g, d){
    var n = norm(d), R = {
      ac: [[/CAIXA|BANCO|DISPONI|APLICAC|EQUIVALENTE/, 'caixa'], [/ESTOQUE/, 'est'], [/TRIBUT|IMPOSTO|RECUPERAR|COMPENSAR/, 'trib'], [/CLIENTE|RECEBER|DUPLICATA|CREDITO/, 'cred']],
      anc: [[/REALIZAVEL|LONGO PRAZO/, 'rlp'], [/INVESTIMENTO/, 'inv'], [/IMOBILIZ/, 'imo'], [/INTANGIVE|DIFERIDO/, 'intang']],
      pc: [[/FORNECED/, 'forn'], [/EMPRESTIM|FINANCIAMENT/, 'empCP'], [/TRABALH|SALARIO|PESSOAL|SOCIAIS|PREVIDENC|FOLHA/, 'obrT'], [/TRIBUT|FISCA|IMPOSTO/, 'obrTrib']],
      pnc: [[/EMPRESTIM|FINANCIAMENT/, 'empLP'], [/TRIBUT|PARCELAMENT|FISCA/, 'tribFed']],
      pl: [[/CAPITAL/, 'capSoc'], [/RESERVA/, 'resLucros'], [/AJUSTE/, 'ajusteAval'], [/LUCRO|PREJUIZO/, 'lucrosAcum']]
    }[g] || [];
    for (var i = 0; i < R.length; i++) if (R[i][0].test(n)) return R[i][1];
    return '';
  }
  /* contas: {conta: descrição} do plano/balancete; nivel = quantos segmentos têm os grupos da DRE e das linhas do balanço */
  function sugerir(contas, nivel){
    nivel = nivel || 3;
    var cods = Object.keys(contas).filter(function(c){ return /^\d+(\.\d+)*$/.test(c); }).sort(function(a, b){ return a.localeCompare(b, 'en', { numeric: true }); });
    var tem = {}; cods.forEach(function(c){ tem[c] = 1; });
    var filhos = function(c){ return cods.some(function(o){ return o !== c && o.indexOf(c + '.') === 0; }); };
    var ancestrais = function(c){ var o = []; var p = paiDe(c); while (p){ if (contas[p]) o.push(contas[p]); p = paiDe(p); } return o; };
    // grupos do 1º nível que não entram em nada (apuração do resultado, compensação)
    var fora = function(c){ var t = contas[c.split('.')[0]]; return /APURACAO|ENCERRAMENTO|COMPENSACA|TRANSITORIA/.test(norm(t)); };
    var dre = [], grupos = [], linhas = [];
    cods.forEach(function(c){
      var a = c.charAt(0), s = segs(c);
      if (a === '1' || a === '2'){
        if (s === 2) grupos.push({ c: c, d: contas[c], k: grupoDe(c, contas[c]) });
        return;
      }
      if (fora(c)) return;
      // grupo da DRE: conta no nível escolhido, ou conta sem filhos acima dele
      if (s === nivel || (s < nivel && s > 1 && !filhos(c))) dre.push({ c: c, d: contas[c], k: catDe([contas[c]].concat(ancestrais(c))) });
    });
    var gMap = {}; grupos.forEach(function(g){ gMap[g.c] = g.k; });
    cods.forEach(function(c){
      var a = c.charAt(0), s = segs(c); if ((a !== '1' && a !== '2') || s !== nivel) return;
      var g = gMap[c.split('.').slice(0, 2).join('.')] || ''; if (!g) return;
      linhas.push({ c: c, d: contas[c], k: linhaDe(g, contas[c]) });
    });
    return { nivel: nivel, dre: dre, grupos: grupos, linhas: linhas };
  }

  // ---------- montagem da configuração ----------
  var esc = function(s){ return String(s).replace(/[&<>"]/g, function(x){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]; }); };
  function logoTexto(nome){
    var t = String(nome || '').slice(0, 26), w = Math.max(220, 34 * t.length);
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' 90"><text x="4" y="62" font-family="Segoe UI,Calibri,Arial,sans-serif" font-size="56" font-weight="700" fill="#FFFFFF">' + esc(t) + '</text></svg>');
  }
  /* nome da aba: o nome fantasia (ou curto); se vier todo em maiúsculas, fica só com as iniciais maiúsculas */
  function nomeAba(n){
    n = String(n || '').trim();
    if (n === n.toUpperCase() && /[A-ZÀ-Ú]{2}/.test(n)) n = rotulo(n.replace(/\s+(LTDA|S\/?A|EIRELI|ME|EPP)\.?$/i, ''));
    return n;
  }
  function rotulo(d, c){
    var n = String(d || c).toLowerCase().replace(/\s+/g, ' ').trim(), i = 0, MIN = ['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'a', 'o', 'para', 'com', 'sem', 'na', 'no', 's/'];
    return n.replace(/[a-zà-ú0-9\/]+/g, function(w){ var p = i++; if (/^(pis|cofins|icms|ipi|iss|inss|fgts|irpj|csll|cmv|cpv|ir|cs)$/.test(w)) return w.toUpperCase(); if (p > 0 && MIN.indexOf(w) >= 0) return w; return w.charAt(0).toUpperCase() + w.slice(1); });
  }
  function montar(sv){
    sv = sv || {};
    var REC = {}, prox = 1001;
    var no = function(r, l, t, rec, filhos){ var o = { r: r, l: l, t: t, v: [0, 0, 0, 0, 0, 0, 0] }; if (rec) REC[r] = rec; if (filhos && filhos.length) o.c = filhos; return o; };
    var L = function(x){ return { t: 'L', x: x || [] }; }, C = function(){ return { t: 'C', x: [].slice.call(arguments) }; };
    var porCat = {}; CATS.forEach(function(k){ porCat[k[0]] = []; });
    (sv.dre || []).forEach(function(g){ if (g && g.k && porCat[g.k]) porCat[g.k].push(g); });
    var op = {}; CATS.forEach(function(k){ op[k[0]] = k[3]; });
    var termos = function(cat){ return porCat[cat].map(function(g){ return [g.c, 1, op[cat]]; }); };
    var filhos = function(cat){ return porCat[cat].map(function(g){ return no(prox++, rotulo(g.d, g.c), 'rs', L([[g.c, 1, op[cat]]])); }); };
    var DE = DRE_EMP(sv), DTREE, EXTRA = [], digs = {};
    if (DE){
      // DRE própria da empresa: mesmas linhas-chave, contas e subgrupos definidos à mão (DRE_EMP)
      var mk = function(sp, op){ var ch = (sp[2] || []).map(function(x){ return mk(x, op); });
        return no(prox++, sp[0], ch.length ? 'rst' : 'rs', L(sp[1].map(function(c){ return [c, 1, op]; })), ch); };
      var lin = function(r, l, t, cat){ var x = DE.linhas[cat], op = DE.op[cat];
        return no(r, l, t, L(x[0].map(function(c){ return [c, 1, op]; })), (x[1] || []).map(function(sp){ return mk(sp, op); })); };
      DTREE = [
        lin(6, 'RECEITA BRUTA', 'rt', 'rb'), lin(7, '( - ) Deduções', 'rst', 'ded'),
        no(14, 'RECEITA LÍQUIDA', 'rt', C([6, 1], [7, -1])),
        lin(15, '( - ) Custos', 'rst', 'custo'),
        no(60, '≈ MARGEM BRUTA', 'rst', C([14, 1], [15, -1])),
        no(61, 'DESPESAS TOTAIS', 'rt', C([62, 1], [69, 1])),
        lin(62, 'Desp. Comerciais', 'rst', 'dcom'),
        (function(){ var n = lin(69, 'Desp. Operacionais', 'rst', 'dop'); var d = DE.linhas.depr, op = DE.op.depr;
          n.c = (n.c || []).concat([no(59, 'Depreciações e Amortizações', d[1] && d[1].length ? 'rst' : 'rs', L(d[0].map(function(c){ return [c, 1, op]; })), (d[1] || []).map(function(sp){ return mk(sp, op); }))]); return n; })(),
        no(78, 'RESULTADO OPERACIONAL', 'rt', C([60, 1], [61, -1])),
        lin(79, 'OUTRAS RECEITAS E DESPESAS', 'rst', 'out'),
        no(82, 'RESULTADO FINANCEIRO', 'rst', C([84, 1], [83, 1]), [lin(83, 'Receita Financeira', 'rs', 'rfin'), lin(84, 'Despesa Financeira', 'rs', 'dfin')]),
        no(85, 'RES. ANTES IRPJ E CSLL', 'rt', C([78, 1], [79, -1], [82, -1])),
        no(86, 'PROVISÃO IRPJ E CSLL', 'rst', C([87, 1], [88, 1]), [lin(87, 'IRPJ', 'rs', 'ir'), lin(88, 'CSLL', 'rs', 'cs')]),
        no(89, 'LUCRO LÍQUIDO', 'rt', C([85, 1], [86, -1])),
        no(90, 'EBITDA', 'rt', C([78, 1], [59, 1]))
      ];
      [83, 84, 87, 88].forEach(function(r){ var n = DTREE.reduce(function(a, x){ return a || (x.r === r ? x : (x.c || []).filter(function(y){ return y.r === r; })[0]); }, null); if (n && n.c) n.t = 'rst'; });
      EXTRA = DE.extra.slice(); digs['3'] = 1;
    } else {
    DTREE = [
      no(6, 'RECEITA BRUTA', 'rt', L(termos('rb')), filhos('rb')),
      no(7, '( - ) Deduções', 'rst', L(termos('ded')), filhos('ded')),
      no(14, 'RECEITA LÍQUIDA', 'rt', C([6, 1], [7, -1])),
      no(15, '( - ) Custos', 'rst', L(termos('custo')), filhos('custo')),
      no(60, '≈ MARGEM BRUTA', 'rst', C([14, 1], [15, -1])),
      no(61, 'DESPESAS TOTAIS', 'rt', C([62, 1], [69, 1])),
      no(62, 'Desp. Comerciais', 'rst', L(termos('dcom')), filhos('dcom')),
      no(69, 'Desp. Operacionais', 'rst', L(termos('dop').concat(termos('depr'))), filhos('dop').concat([no(59, 'Depreciações e Amortizações', 'rs', L(termos('depr')), filhos('depr'))])),
      no(78, 'RESULTADO OPERACIONAL', 'rt', C([60, 1], [61, -1])),
      no(79, 'OUTRAS RECEITAS E DESPESAS', 'rst', L(termos('out')), filhos('out')),
      no(82, 'RESULTADO FINANCEIRO', 'rst', C([84, 1], [83, 1]), [
        no(83, 'Receita Financeira', 'rs', L(termos('rfin')), filhos('rfin')),
        no(84, 'Despesa Financeira', 'rs', L(termos('dfin')), filhos('dfin'))
      ]),
      no(85, 'RES. ANTES IRPJ E CSLL', 'rt', C([78, 1], [79, -1], [82, -1])),
      no(86, 'PROVISÃO IRPJ E CSLL', 'rst', C([87, 1], [88, 1]), [
        no(87, 'IRPJ', 'rs', L(termos('ir')), filhos('ir')),
        no(88, 'CSLL', 'rs', L(termos('cs')), filhos('cs'))
      ]),
      no(89, 'LUCRO LÍQUIDO', 'rt', C([85, 1], [86, -1])),
      no(90, 'EBITDA', 'rt', C([78, 1], [59, 1]))
    ];
    // conta nova fora de todas as linhas: entra no grupo do plano mais próximo (o mais longo primeiro)
    var pai = {}; CATS.forEach(function(k){ pai[k[0]] = k[2]; });
    (sv.dre || []).forEach(function(g){ if (g && g.k){ EXTRA.push([g.c, pai[g.k]]); digs[g.c.charAt(0)] = 1; } });
    EXTRA.sort(function(a, b){ return b[0].length - a[0].length; });
    Object.keys(digs).forEach(function(d){ EXTRA.push([d, 79]); });
    }
    REC[58] = L();   // depreciação dentro dos custos (não separada)
    // balanço
    var BR = {}; LINHAS.forEach(function(l){ BR[l[0]] = [[], l[3]]; });
    (sv.linhas || []).forEach(function(l){ if (l && l.k && BR[l.k]) BR[l.k][0].push(l.c); });
    var BG = { ac: [], anc: [], pc: [], pnc: [], pl: [] };
    (sv.grupos || []).forEach(function(g){ if (g && g.k && BG[g.k]) BG[g.k].push(g.c); });
    var semLogo = !sv.logo;
    return {
      id: sv.id, generica: true,
      titulo: sv.titulo || sv.id, sub: sv.sub || '', rodape: sv.titulo || sv.id,
      aba: nomeAba(sv.fantasia || sv.curto || sv.titulo || sv.id),   // nome curto da aba do navegador
      logo: sv.logo || logoTexto(sv.curto || sv.titulo || sv.id), logoAltura: 40,
      logoSeloClaro: semLogo ? true : !!sv.logoSeloClaro,
      favicon: { x0: 0, x1: semLogo ? 0.2 : 1, auto: !semLogo, bg: '#0D1B2E' },   // auto: logo com símbolo + nome › só o símbolo na aba
      // personalização posterior: LALUR, mercado/mapa de vendas e as conciliações próprias da empresa
      ocultarPaginas: LALUR_EMP(sv) ? ['mercado', 'mapa'] : ['mercado', 'mapa', 'lalur'],
      LALUR: LALUR_EMP(sv),
      paineis: ['book'].concat(PAINEIS_EMP(sv)),
      resultado: new RegExp('^[' + (Object.keys(digs).join('') || '3') + ']'),
      DTREE: DTREE, DRE_RECIPE: REC,
      DRE_ORDER: [14, 60, 61, 78, 82, 85, 86, 89, 90],
      ROW2DKEY: { 6: 'rb', 7: 'ded', 14: 'rl', 15: 'custos', 58: 'df', 59: 'da', 60: 'mb', 61: 'dt', 62: 'dc', 69: 'dop', 78: 'ro', 82: 'rf', 84: 'dfn', 83: 'rcf', 79: 'out', 85: 'ai', 87: 'ir', 88: 'cs', 89: 'll', 90: 'eb' },
      DRE_EXTRA_PAI: EXTRA, dreVer: DE ? DE.ver : undefined,   // dreVer: muda quando a DRE própria muda (refaz a DRE dos meses guardados)
      BAL_RECIPE: BR, BAL_GRUPOS: BG, BAL_DET: {},
      ROT: {}, DESCS: {}, guardarMov: true
    };
  }
  // LALUR próprio da empresa: Nuvem Datacom = Lucro Real trimestral, no padrão da planilha "LALUR - DATACOM" (lalur-trimestral.js)
  function LALUR_EMP(sv){
    if (!/datacom/i.test((sv.id || '') + ' ' + (sv.titulo || ''))) return null;
    return {
      trimestral: true,
      resultado: ['3'], provisao: ['3.4'],          // resultado antes do IRPJ/CSLL = grupo 3 sem a provisão
      adicNT: [                                      // débitos − créditos da conta no trimestre ('man' = digitado)
        ['3.2.1.01.02.00005', 'PATROCÍNIO'], ['3.2.1.01.02.00006', 'BRINDES'], ['3.2.1.01.05.00006', 'MULTAS DE TRÂNSITO'],
        ['3.2.1.01.06.00003', 'PATROCÍNIOS'], ['3.2.1.01.06.00005', 'BRINDES'], ['3.2.1.01.06.00007', 'CONFRATERNIZAÇÕES'],
        ['3.2.1.01.07.00007', 'CARTÃO DE CRÉDITO (parcela indedutível)', 'man'],
        ['3.2.1.01.09.00001', 'BRINDES E DOAÇÕES INDEDUTÍVEIS'], ['3.2.1.01.09.00002', 'MULTAS POR INFRAÇÃO'], ['3.2.1.01.09.00003', 'MULTAS DE TRÂNSITO']
      ],
      ajustePL: ['2.3.3.01.01.00002', 'AJUSTE DE EXERCÍCIOS ANTERIORES'],   // crédito = adição, débito = exclusão
      adicT: [['depArr', 'DEPRECIAÇÃO - ARRENDAMENTOS', 'imob'], ['jurArr', 'JUROS SOBRE ARRENDAMENTOS']],
      exclNT: [['contra', 'CONTRAPRESTAÇÃO PAGA - ARRENDAMENTOS', 'man'], ['3.2.2.01.01.00006', 'ATUALIZAÇÃO SELIC', 'cd']],
      classeArrend: /ARREND/i,                       // classe do controle patrimonial com os bens arrendados
      retIR: [['1.1.3.01.01.00006', 'IRRF retido na fonte'], ['1.1.3.01.01.00005', 'IRRF s/ aplicação financeira']],
      retCS: [['1.1.3.01.01.00002', 'CSLL a recuperar']],
      provIR: '3.4.1.01.01.00001', provCS: '3.4.1.01.02.00001', recIR: '2.1.1.02.01.00001', recCS: '2.1.1.02.01.00002'
    };
  }
  /* DRE própria de uma empresa do cadastro (mesmas linhas-chave da DRE do Hub; só as contas mudam).
     linhas[cat] = [prefixos que somam a linha, subgrupos/contas]; subgrupo = [rótulo, contas/prefixos, filhos].
     A linha soma pelos prefixos do grupo: conta nova do grupo entra no total e aparece sozinha como linha nova.
     Nuvem Datacom (empresa de serviços: locação de infraestrutura e serviços de TI), plano de contas do Sankhya. */
  function DRE_EMP(sv){
    if (!/datacom/i.test((sv.id || '') + ' ' + (sv.titulo || ''))) return null;
    var c = function(sufixo, rotulo){ return [rotulo, [sufixo]]; };
    var ADM = '3.2.1.01.', CUS = '3.1.2.01.01.';
    return {
      ver: 'dtc-1',
      op: { rb: 'CD', ded: 'DC', custo: 'DC', dcom: 'DC', dop: 'DC', depr: 'DC', out: 'DC', rfin: 'DC', dfin: 'DC', ir: 'DC', cs: 'DC' },
      linhas: {
        rb: [['3.1.1.01'], [
          ['Locação de Infraestrutura', ['3.1.1.01.02']],
          ['Serviços', ['3.1.1.01.01'], [
            c('3.1.1.01.01.00007', 'Mensalidade iPaaS'), c('3.1.1.01.01.00008', 'Integração / Setup'),
            c('3.1.1.01.01.00009', 'Locação'), c('3.1.1.01.01.00010', 'Horas DBA Center')]]]],
        ded: [['3.1.1.02'], [
          ['Locação Cancelada', ['3.1.1.02.01']], c('3.1.1.02.02.00002', 'PIS s/ Faturamento'),
          c('3.1.1.02.02.00001', 'COFINS s/ Faturamento'), c('3.1.1.02.02.00003', 'ISS')]],
        custo: [['3.1.2'], [
          ['Serviços de Terceiros', [CUS + '00023', CUS + '00028', CUS + '00012'], [
            c(CUS + '00023', 'Serviços de Terceiros'), c(CUS + '00028', 'Serviços PJ (CD)'), c(CUS + '00012', 'Horas de Desenvolvimento')]],
          ['Infraestrutura e Hospedagem', [CUS + '00016', CUS + '00015', CUS + '00017', CUS + '00027', CUS + '00011', CUS + '00026'], [
            c(CUS + '00016', 'Hospedagem'), c(CUS + '00015', 'Internet Link - Acesso do Cliente'), c(CUS + '00017', 'Servidor'),
            c(CUS + '00027', 'Aluguel de Firewall'), c(CUS + '00011', 'Manutenção de Equipamentos'), c(CUS + '00026', 'Equipamentos de Pequeno Valor')]],
          ['Softwares e Licenças', [CUS + '00021', CUS + '00020', CUS + '00018', CUS + '00019'], [
            c(CUS + '00021', 'Software'), c(CUS + '00020', 'Licenças de Uso'), c(CUS + '00018', 'E-mail'), c(CUS + '00019', 'Assinatura Digital')]],
          ['Comissões e Prospecção', [CUS + '00013', CUS + '00022'], [
            c(CUS + '00013', 'Comissão Vendedores'), c(CUS + '00022', 'Custo Prospecção de Clientes')]]]],
        dcom: [[], []],
        dop: [['3.2.1'], [
          ['Folha de Pagamento', ['01.00001', '01.00002', '01.00003', '01.00004', '01.00005', '01.00007', '01.00008', '01.00009', '01.00010', '01.00011', '01.00012', '01.00013', '01.00033'].map(function(x){ return ADM + x; }), [
            c(ADM + '01.00001', 'Salários e Ordenados'), c(ADM + '01.00004', 'Pró-Labore'), c(ADM + '01.00033', 'Jovem Aprendiz'),
            c(ADM + '01.00008', 'Férias e Abonos'), c(ADM + '01.00011', '13º Salário'), c(ADM + '01.00007', 'Aviso Prévio e Indenizações'),
            c(ADM + '01.00003', 'INSS'), c(ADM + '01.00005', 'INSS s/ Pró-Labore'), c(ADM + '01.00010', 'INSS s/ Férias e Abono'), c(ADM + '01.00013', 'INSS s/ 13º Salário'),
            c(ADM + '01.00002', 'FGTS'), c(ADM + '01.00009', 'FGTS s/ Férias e Abono'), c(ADM + '01.00012', 'FGTS s/ 13º Salário')]],
          ['Benefícios Func.', ['01.00015', '01.00016', '01.00017', '01.00022', '01.00025', '01.00027', '01.00029', '01.00031', '01.00032', '06.00007'].map(function(x){ return ADM + x; }), [
            c(ADM + '01.00017', 'Assistência Médica/Odont. e Farmacêutica'), c(ADM + '01.00016', 'Auxílio Alimentação'), c(ADM + '01.00022', 'Lanches e Refeições'),
            c(ADM + '01.00015', 'Vale Transporte'), c(ADM + '01.00025', 'Seguro de Vida'), c(ADM + '01.00027', 'Exame Admissional'),
            c(ADM + '01.00029', 'Cursos e Treinamentos'), c(ADM + '01.00032', 'Ponto Eletrônico'), c(ADM + '01.00031', 'Outros Benefícios'),
            c(ADM + '06.00007', 'Confraternizações')]],
          ['Marketing', [ADM + '06.00004', ADM + '06.00006', ADM + '03.00017', ADM + '03.00018', ADM + '03.00019'], [
            c(ADM + '06.00006', 'Comunicação e Marketing'), c(ADM + '03.00018', 'Gerenciamento de Mídia Social'), c(ADM + '03.00017', 'Produção Material Publicitário'),
            c(ADM + '06.00004', 'Feiras e Eventos'), c(ADM + '03.00019', 'Manutenção do Site')]],
          ['Utilidades e Serviços', [ADM + '03.00003', ADM + '03.00013'], [
            c(ADM + '03.00003', 'Internet e Telefonia'), c(ADM + '03.00013', 'Correios')]],
          ['Ocupação', [ADM + '03.00001', ADM + '03.00002', ADM + '03.00006'], [
            c(ADM + '03.00001', 'Aluguéis e Condomínios'), c(ADM + '03.00002', 'Conservação e Reparos'), c(ADM + '03.00006', 'Seguro')]],
          ['Serviços de Terceiros', [ADM + '04'], [
            c(ADM + '04.00002', 'Honorários Consultoria'), c(ADM + '04.00001', 'Honorários Jurídicos'),
            c(ADM + '04.00011', 'Honorários Contábeis'), c(ADM + '04.00012', 'Custas Processuais')]],
          ['Desp. Administrativas', [ADM + '02', ADM + '07', ADM + '09', ADM + '10', ADM + '01.00024', ADM + '01.00028'], [
            c(ADM + '07.00007', 'Cartão de Crédito'), c(ADM + '02.00002', 'Despesa com Viagens'), c(ADM + '02.00003', 'Despesa com Veículos'),
            c(ADM + '07.00002', 'Material de Escritório'), c(ADM + '10.00003', 'Perdas no Recebimento de Créditos'),
            c(ADM + '09.00001', 'Brindes e Doações Indedutíveis'), c(ADM + '01.00028', 'Associações e Sindicatos'), c(ADM + '01.00024', 'Contribuições Sindicais')]],
          ['Desp. Tributárias', ['3.2.1.02']]]],
        depr: [[ADM + '08'], []],
        out: [['3.3'], [c('3.3.1.01.02.00006', 'Receitas de Patrocínio')]],
        rfin: [['3.2.2.01.01'], [
          c('3.2.2.01.01.00003', 'Juros Recebidos'), c('3.2.2.01.01.00001', 'Rendimentos Aplicações'),
          c('3.2.2.01.01.00004', '(-) PIS s/ Receitas Financeiras'), c('3.2.2.01.01.00005', '(-) COFINS s/ Receitas Financeiras')]],
        dfin: [['3.2.2.01.02'], [
          c('3.2.2.01.02.00011', 'Juros e Multa Moratórios'), c('3.2.2.01.02.00002', 'Juros Empréstimos e Financiamentos'),
          c('3.2.2.01.02.00001', 'Juros Pagos'), c('3.2.2.01.02.00008', 'Tarifa Bancária'), c('3.2.2.01.02.00004', 'IOF')]],
        ir: [['3.4.1.01.01'], []],
        cs: [['3.4.1.01.02'], []]
      },
      // conta nova fora das linhas acima: vai para a linha do grupo mais próximo
      extra: [['3.1.1.01', 6], ['3.1.1.02', 7], ['3.1.2', 15], ['3.2.1.01.08', 59], ['3.2.1', 69], ['3.2.2.01.01', 83], ['3.2.2', 84],
              ['3.3', 79], ['3.4.1.01.02', 88], ['3.4', 87], ['3', 79]]
    };
  }
  // conciliações próprias de uma empresa do cadastro (Nuvem Datacom: relatórios do Sankhya, conciliacao/datacom.html)
  function PAINEIS_EMP(sv){
    if (/datacom/i.test((sv.id || '') + ' ' + (sv.titulo || ''))) return ['dtc-bancos', 'dtc-receber', 'dtc-pagar', 'dtc-consorcios', 'dtc-emprestimos', 'dtc-faturamento', 'dtc-piscofins', 'tributos', 'dtc-pdd', 'dtc-viagem', 'dtc-provisoes', 'dtc-folha', 'imobilizado', 'dctfweb', 'reinf', 'parcelamentos-federais'];
    return [];
  }
  window.HubEmpresaGenerica = { CATS: CATS, GRUPOS: GRUPOS, LINHAS: LINHAS, sugerir: sugerir, montar: montar, norm: norm };

  // empresa ativa cadastrada pelo Hub: monta a configuração a partir da cópia guardada neste navegador
  // (sem cópia ainda, só o nome: o hub-auth.js busca a configuração no Firebase depois do login e recarrega)
  var info = window.HubEmpresa && HubEmpresa.info;
  if (info && info.dinamica){
    var sv = null; try { sv = JSON.parse(localStorage.getItem('hubEmpCfg') || 'null'); } catch (e) {}
    if (!sv || sv.id !== info.id) sv = { id: info.id, titulo: info.nome, curto: info.curto, sub: info.sub };
    window.EMP_CFG = montar(sv);
  }
})();

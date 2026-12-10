/* LALUR · Lucro Real TRIMESTRAL (CFG.LALUR.trimestral) — usado pela Nuvem Datacom.
   Segue a planilha "LALUR - <empresa>": cada trimestre tem os 3 meses (acumulados dentro do trimestre) e o total.
   Resultado antes do IRPJ/CSLL, adições e exclusões vêm do movimento do balancete importado (BALHIST[m]._mov);
   as linhas de arrendamento (CPC 06) e as demais sem conta própria são digitadas mês a mês (valor do mês).
   Estado: lalurTrim = {man:{chave:[12 valores do mês]}, prejIR, baseCS} — vai junto com o LALUR (nhdLalurParams / base publicada). */
var lalurTrim = { man: {}, prejIR: 0, baseCS: 0 };
var LT_ABERTOS = {};   // trimestres com os meses abertos na tela ({0..3: true})

/* Cards "Onde pegar": o passo a passo de onde sai cada valor digitado. O texto padrão fica aqui (sem dados do cliente,
   o repositório é público); o admin pode editar e o texto dele vai em lalurTrim.ajuda[chave] (nuvem do Hub). */
var LT_AJUDA_PADRAO = {
  depArr: 'Book de conciliação › aba Patrimonial › filtrar o item MÁQUINAS E EQUIPAMENTOS - ARRENDAMENTOS e pegar a depreciação do mês.\n' +
    'No Hub: o valor vem direto do painel Patrimonial (classe dos bens arrendados, depreciação do mês) e aparece com a marca “Patrimonial”. Só no mês sem controle patrimonial é preciso digitar.',
  contra: 'Financeiro › ativar o filtro por arrendamentos pagos no período (já traz as duas naturezas criadas: máquinas e equipamentos e serviços) › filtrar o parceiro do arrendamento.\n' +
    'Sempre conferir no controle patrimonial se há fornecedor novo.\n' +
    'No resultado, classificar o histórico e tirar do total os valores que contenham "JUROS" e o que não for arrendamento.'
};
var LT_AJUDA_ABERTA = {}, LT_AJUDA_EDIT = null;
function ltAjudaTexto(k){ var a = lalurTrim.ajuda && lalurTrim.ajuda[k]; return a ? a : LT_AJUDA_PADRAO[k]; }
function ltAjuda(k){ LT_AJUDA_ABERTA[k] = !LT_AJUDA_ABERTA[k]; if (!LT_AJUDA_ABERTA[k] && LT_AJUDA_EDIT === k) LT_AJUDA_EDIT = null; buildLalurTrim(); }
function ltAjudaEditar(k){ LT_AJUDA_EDIT = k; buildLalurTrim(); var t = document.getElementById('ltAjTxt'); if (t) t.focus(); }
function ltAjudaSalvar(k, padrao){
  var t = document.getElementById('ltAjTxt'); lalurTrim.ajuda = lalurTrim.ajuda || {};
  if (padrao || !t || !t.value.trim()) delete lalurTrim.ajuda[k]; else lalurTrim.ajuda[k] = t.value.trim();
  LT_AJUDA_EDIT = null; saveLalurParams(); buildLalurTrim();
  var st = document.getElementById('lalurParamStatus'); if (st){ st.textContent = 'Texto salvo. Clique em "Publicar para o cliente" para gravar na nuvem.'; st.style.color = 'var(--green2)'; }
}
function ltAjudaCard(lin){
  var k = lin.k, ed = IS_ADMIN && LT_AJUDA_EDIT === k, prop = !!(lalurTrim.ajuda && lalurTrim.ajuda[k]);
  var h = '<div class="lt-aj-card"><div class="lt-aj-tit">Onde pegar · ' + ltEsc(lin.nome) + '</div>';
  if (ed){
    h += '<textarea id="ltAjTxt" rows="5">' + ltEsc(ltAjudaTexto(k)) + '</textarea>' +
      '<div class="lt-aj-acoes"><button type="button" class="fs" onclick="ltAjudaSalvar(\'' + k + '\')">Salvar</button>' +
      '<button type="button" class="fs" onclick="LT_AJUDA_EDIT=null;buildLalurTrim()">Cancelar</button>' +
      (prop ? '<button type="button" class="fs" onclick="ltAjudaSalvar(\'' + k + '\',true)">Voltar ao texto padrão</button>' : '') + '</div>';
  } else {
    h += '<ol>' + ltAjudaTexto(k).split('\n').filter(function(s){ return s.trim(); }).map(function(s){ return '<li>' + ltEsc(s) + '</li>'; }).join('') + '</ol>';
    if (IS_ADMIN) h += '<div class="lt-aj-acoes"><button type="button" class="fs" onclick="ltAjudaEditar(\'' + k + '\')">Editar texto</button></div>';
  }
  return h + '</div>';
}

function ltF(v){ return (+v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
// arredonda como a planilha/ERP: meio centavo vai para cima (40.027,005 → 40.027,01), sem o erro do ponto flutuante
function ltR(v){ v = +v || 0; return (v < 0 ? -1 : 1) * Math.round(Math.abs(v) * 100 + 1e-6) / 100; }
function ltTemMes(m){ return !!(BALHIST[m] && BALHIST[m]._mov); }
// débitos − créditos de todas as contas do mês: num balancete lido certo dá zero
function ltMovDif(m){ var mv = BALHIST[m] && BALHIST[m]._mov; if (!mv) return null; var t = 0; Object.keys(mv).forEach(function(c){ t += mv[c][0] - mv[c][1]; }); return ltR(t); }
// movimento acumulado do 1º mês do trimestre até o mês i ('d', 'c' ou 'dc' = débito − crédito)
function ltMovQ(i, code, tipo){ var t = 0; for (var m = i - i % 3; m <= i; m++) t += lalMovMes(m, code, tipo); return t; }
function ltManMes(k, m){ var a = lalurTrim.man && lalurTrim.man[k]; return a && a[m] !== undefined && a[m] !== null && a[m] !== '' ? +a[m] : null; }
// depreciação dos bens arrendados do mês pelo controle patrimonial (painel Imobilizado grava 'aud-imob-depmes')
function ltDepImob(m){
  var LC = CFG.LALUR, re = LC.classeArrend || /ARREND/i, dm = null;
  try { dm = JSON.parse(localStorage.getItem('aud-imob-depmes') || 'null'); } catch(e){}
  var mk = DRE_ANO + '-' + String(m + 1).padStart(2, '0'), x = dm && dm[mk];
  if (x){
    var t = 0, ach = false; Object.keys(x).forEach(function(c){ if (re.test(c)){ t += +x[c] || 0; ach = true; } });
    // o valor do Patrimonial fica guardado no LALUR (vai para a nuvem ao publicar): quem abre sem o Patrimonial carregado vê o mesmo
    if (ach){ t = ltR(t); lalurTrim.imob = lalurTrim.imob || {}; lalurTrim.imob[mk] = t; return t; }
  }
  var g = lalurTrim.imob && lalurTrim.imob[mk];
  return typeof g === 'number' ? g : null;
}
// valor do mês de uma linha manual (a digitada tem prioridade; a depreciação cai no controle patrimonial)
function ltValMes(lin, m){
  // depreciação dos arrendamentos: vem direto do Patrimonial; o digitado só vale no mês sem controle patrimonial
  if (lin.auto === 'imob'){ var d = ltDepImob(m); if (d !== null) return d; }
  var v = ltManMes(lin.k, m); if (v !== null) return v;
  return 0;
}
function ltManQ(lin, i){ var t = 0; for (var m = i - i % 3; m <= i; m++) t += ltValMes(lin, m); return t; }

/* Linhas do LALUR a partir da configuração.
   cfg: adicNT [conta, nome, 'man'?] (débito − crédito), adicT/exclNT/exclT {k|conta, nome, tipo}, ajustePL conta do PL. */
function ltLinhas(){
  var LC = CFG.LALUR, L = { adicNT: [], adicT: [], exclNT: [], exclT: [] };
  (LC.adicNT || []).forEach(function(a){ L.adicNT.push(a[2] === 'man' ? { k: 'n' + a[0], nome: a[0] + ' - ' + a[1], man: true } : { conta: a[0], nome: a[0] + ' - ' + a[1], tipo: 'dc' }); });
  if (LC.ajustePL){ L.adicNT.push({ conta: LC.ajustePL[0], nome: LC.ajustePL[0] + ' - ' + LC.ajustePL[1], tipo: 'c', tip: 'Créditos no período (receita lançada direto no PL)' });
    L.exclNT.push({ conta: LC.ajustePL[0], nome: LC.ajustePL[0] + ' - ' + LC.ajustePL[1], tipo: 'd', tip: 'Débitos no período (despesa lançada direto no PL)' }); }
  L.adicNT.push({ k: 'outAd', nome: 'Outras adições', man: true });
  (LC.adicT || []).forEach(function(a){ L.adicT.push({ k: a[0], nome: a[1], man: true, auto: a[2] }); });
  (LC.exclNT || []).forEach(function(a){ L.exclNT.push(a[2] === 'man' ? { k: a[0], nome: a[1], man: true } : { conta: a[0], nome: a[0] + ' - ' + a[1], tipo: a[2] || 'cd' }); });
  L.exclNT.push({ k: 'outEx', nome: 'Outras exclusões', man: true });
  L.exclT.push({ k: 'outExT', nome: 'Exclusões temporárias', man: true });
  return L;
}
function ltValLinha(lin, i){
  if (lin.man) return ltManQ(lin, i);
  var v = lin.tipo === 'cd' ? -ltMovQ(i, lin.conta, 'dc') : ltMovQ(i, lin.conta, lin.tipo);
  return ltR(v);
}

// resultado do mês m antes do IRPJ/CSLL (grupo 3 sem a provisão)
function ltResMes(m){
  var LC = CFG.LALUR, r = 0;
  (LC.resultado || ['3']).forEach(function(c){ r -= lalMovMes(m, c, 'dc'); });
  (LC.provisao || []).forEach(function(c){ r += lalMovMes(m, c, 'dc'); });
  return ltR(r);
}
/* Apuração: para cada mês i com balancete, o acumulado do trimestre até i.
   O prejuízo fiscal / base negativa passa de um trimestre para o seguinte (compensação limitada a 30% do lucro). */
function computeLalurTrim(){
  var LC = CFG.LALUR, L = ltLinhas(), out = [], prejIR = +lalurTrim.prejIR || 0, baseCS = +lalurTrim.baseCS || 0;
  var soma = function(lst, i){ return lst.reduce(function(t, l){ return t + ltValLinha(l, i); }, 0); };
  for (var i = 0; i < 12; i++){
    if (i % 3 === 0 && i && out[i - 1]){ prejIR = out[i - 1].prejIRfim; baseCS = out[i - 1].baseCSfim; }
    var falta = false; for (var m = i - i % 3; m <= i; m++) if (!ltTemMes(m)) falta = true;
    if (falta || i >= numMeses){ out.push(null); continue; }
    var n = i % 3 + 1, o = { i: i, n: n, linhas: {} };
    var res = 0; (LC.resultado || ['3']).forEach(function(c){ res -= ltMovQ(i, c, 'dc'); });
    (LC.provisao || []).forEach(function(c){ res += ltMovQ(i, c, 'dc'); });
    o.res = ltR(res);
    // como na planilha: resultado só do mês e acumulado do ano (informativos; a apuração usa o acumulado do trimestre)
    o.resMes = ltResMes(i);
    var ano = 0; for (var a = 0; a <= i; a++) ano += ltResMes(a); o.resAno = ltR(ano);
    ['adicNT', 'adicT', 'exclNT', 'exclT'].forEach(function(g){ o[g] = ltR(soma(L[g], i)); });
    o.adic = ltR(o.adicNT + o.adicT); o.excl = ltR(o.exclNT + o.exclT);
    o.base = ltR(o.res + o.adic - o.excl);
    o.lim30 = ltR(Math.max(0, o.base) * 0.30);
    o.prejIRini = prejIR; o.baseCSini = baseCS;
    o.compIR = ltR(Math.min(o.lim30, prejIR)); o.compCS = ltR(Math.min(o.lim30, baseCS));
    o.baseIR = ltR(o.base - o.compIR); o.baseCSLL = ltR(o.base - o.compCS);
    o.ir15 = ltR(Math.max(0, o.baseIR) * 0.15);
    o.adicIR = ltR(Math.max(0, o.baseIR - 20000 * n) * 0.10);
    o.irAp = ltR(Math.max(0, o.baseIR) * 0.15 + Math.max(0, o.baseIR - 20000 * n) * 0.10);   // soma sem arredondar as partes, como a planilha
    o.patLim = ltR(o.ir15 * 0.04);
    o.pat = ltR(Math.min(o.patLim, ltManQ({ k: 'pat', man: true }, i)));
    o.doa = ltR(ltManQ({ k: 'doa', man: true }, i));
    o.retIRd = {}; o.retIR = 0; (LC.retIR || []).forEach(function(r){ var v = ltR(ltMovQ(i, r[0], 'd')); o.retIRd[r[0]] = v; o.retIR += v; }); o.retIR = ltR(o.retIR);
    o.irRec = ltR(o.irAp - o.pat - o.doa - o.retIR);
    o.csAp = ltR(Math.max(0, o.baseCSLL) * 0.09);
    o.retCSd = {}; o.retCS = 0; (LC.retCS || []).forEach(function(r){ var v = ltR(ltMovQ(i, r[0], 'd')); o.retCSd[r[0]] = v; o.retCS += v; }); o.retCS = ltR(o.retCS);
    o.csRec = ltR(o.csAp - o.retCS);
    // saldo de prejuízo / base negativa no fim do período
    o.prejIRfim = ltR(prejIR - o.compIR + (o.base < 0 ? -o.base : 0));
    o.baseCSfim = ltR(baseCS - o.compCS + (o.base < 0 ? -o.base : 0));
    // conferência com a contabilidade (acumulado do trimestre)
    o.provIR = ltR(ltMovQ(i, LC.provIR, 'dc')); o.provCS = ltR(ltMovQ(i, LC.provCS, 'dc'));
    o.recIRc = ltR(ltMovQ(i, LC.recIR, 'c')); o.recCSc = ltR(ltMovQ(i, LC.recCS, 'c'));
    // do mês: apuração acumulada menos a do mês anterior do mesmo trimestre
    var pv = n > 1 ? out[i - 1] : null;
    o.irApMes = ltR(o.irAp - (pv ? pv.irAp : 0)); o.csApMes = ltR(o.csAp - (pv ? pv.csAp : 0));
    o.provIRmes = ltR(lalMovMes(i, LC.provIR, 'dc')); o.provCSmes = ltR(lalMovMes(i, LC.provCS, 'dc'));
    out.push(o);
  }
  return out;
}

// grupos recolhidos na tabela (adic, adicNT, adicT, excl, exclNT, exclT): clicar no grupo recolhe/abre as linhas dele;
// fica guardado neste navegador
var LT_RECOLHE = (function(){ try { return JSON.parse(localStorage.getItem('aud-lalur-recolhe') || '{}') || {}; } catch(e){ return {}; } })();
function ltRecolher(k){ LT_RECOLHE[k] = !LT_RECOLHE[k]; try { localStorage.setItem('aud-lalur-recolhe', JSON.stringify(LT_RECOLHE)); } catch(e){} buildLalurTrim(); }
function ltAbrir(q){ LT_ABERTOS[q] = !LT_ABERTOS[q]; buildLalurTrim(); }
function ltAbrirTodos(sim){ [0, 1, 2, 3].forEach(function(q){ LT_ABERTOS[q] = sim; }); buildLalurTrim(); }
function ltNum(v){ return v === undefined || v === null ? '<td class="dre-blank">—</td>' : '<td' + (v < -0.004 ? ' class="vn"' : '') + '>' + ltF(v) + '</td>'; }
function ltEsc(s){ return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }

function onLtCell(el){
  var k = el.getAttribute('data-k'), m = +el.getAttribute('data-m'), v = el.value.trim();
  lalurTrim.man = lalurTrim.man || {}; var a = lalurTrim.man[k] = lalurTrim.man[k] || [];
  a[m] = v === '' ? null : parseBR(v);
  saveLalurParams();
  var st = document.getElementById('lalurParamStatus'); if (st){ st.textContent = 'Valor salvo. Clique em "Publicar para o cliente" para gravar na nuvem.'; st.style.color = 'var(--green2)'; }
  buildLalurTrim();
}
function onLtParam(el){
  lalurTrim[el.getAttribute('data-k')] = parseBR(el.value);
  saveLalurParams(); buildLalurTrim();
}

function buildLalurTrim(){
  var LC = CFG.LALUR, calc = computeLalurTrim(), L = ltLinhas();
  // último mês com balancete de cada trimestre (é o valor da coluna do trimestre) e do ano (lançamentos)
  var ultQ = [null, null, null, null], ultAno = null;
  calc.forEach(function(c, m){ if (c){ ultQ[Math.floor(m / 3)] = m; ultAno = m; } });
  var algumAberto = [0, 1, 2, 3].some(function(q){ return LT_ABERTOS[q]; });
  var tb = document.getElementById('lalurTabs');
  if (tb){ tb.style.display = 'flex';
    tb.innerHTML = '<button class="fs" onclick="ltAbrirTodos(' + (algumAberto ? 'false' : 'true') + ')">' + (algumAberto ? 'Recolher todos os meses' : 'Abrir todos os meses') + '</button>'; }
  // mês com débitos ≠ créditos: balancete lido errado (ex.: importado antes da correção do leitor) — o resultado dele não vale
  var ruins = []; for (var mm = 0; mm < 12; mm++){ var dd = ltMovDif(mm); if (dd !== null && Math.abs(dd) >= 1) ruins.push(mm); }
  var av = document.getElementById('lalurAviso');
  if (av){
    if (ruins.length){ av.style.display = '';
      av.innerHTML = '<b>Balancete de ' + ruins.map(function(m){ return M[m]; }).join(', ') + ' com débitos diferentes dos créditos.</b> O resultado desse(s) mês(es) e o acumulado do trimestre ficam errados. Importe de novo o balancete (aba Balancete do Book) desse(s) mês(es) na tela Importar e publique.';
    } else av.style.display = 'none';
  }
  var pb = document.getElementById('lalurPlanBox'); if (pb) pb.style.display = 'none';
  var inf = document.getElementById('lalurInfo');
  if (inf) inf.textContent = 'Lucro Real trimestral: clique no trimestre para abrir ou recolher os meses; cada mês mostra o acumulado do trimestre até ele e o trimestre mostra o último mês com balancete · passe o mouse sobre uma linha para ver de onde vem';
  document.getElementById('lalurSub').textContent = 'Livro de Apuração do Lucro Real · Lucro Real trimestral · ' + DRE_ANO + ' · valores em R$';
  // parâmetros: saldo inicial do prejuízo fiscal e da base negativa (no lugar do campo do LALUR anual)
  var pi = document.getElementById('lalurPrejIniInput');
  if (pi){ var box = pi.parentNode;
    if (!document.getElementById('ltPrejIR')){
      box.innerHTML = '<div class="fl" style="margin-bottom:5px">Prejuízo fiscal (IRPJ) no início do ano</div><input type="text" id="ltPrejIR" class="fs" data-k="prejIR" style="width:180px" onchange="onLtParam(this)">' +
        '<div class="fl" style="margin:8px 0 5px">Base negativa (CSLL) no início do ano</div><input type="text" id="ltBaseCS" class="fs" data-k="baseCS" style="width:180px" onchange="onLtParam(this)">' +
        '<input type="hidden" id="lalurPrejIniInput">';
    }
    document.getElementById('ltPrejIR').value = fmtBR(+lalurTrim.prejIR || 0);
    document.getElementById('ltBaseCS').value = fmtBR(+lalurTrim.baseCS || 0);
  }
  // colunas: cada trimestre fechado é uma coluna; aberto, vêm os 3 meses antes dele
  var cols = [];
  [0, 1, 2, 3].forEach(function(q){ if (LT_ABERTOS[q]) for (var m = 3 * q; m < 3 * q + 3; m++) cols.push({ m: m, q: q }); cols.push({ m: 'T', q: q }); });
  var colC = function(col){ return col.m === 'T' ? (ultQ[col.q] !== null ? calc[ultQ[col.q]] : null) : calc[col.m]; };
  var val = function(col, f){ var c = colC(col); return c ? f(c, col) : undefined; };
  var row = function(lbl, tip, cls, f, pad, dif, tg){
    // tg: chave do grupo recolhível (seta antes do nome; clicar na célula recolhe/abre)
    var seta = tg ? '<svg class="lt-seta" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (LT_RECOLHE[tg] ? 'M6 4l4 4-4 4' : 'M4 6l4 4 4-4') + '"/></svg>' : '';
    var h = '<tr class="' + cls + (tg ? ' lt-tg' : '') + '"><td style="padding-left:' + (pad || 12) + 'px"' + (tg ? ' onclick="ltRecolher(\'' + tg + '\')" title="' + (LT_RECOLHE[tg] ? 'Abrir' : 'Recolher') + ' as linhas" aria-expanded="' + (LT_RECOLHE[tg] ? 'false' : 'true') + '"' : '') + '>' + seta + (tip ? '<span class="dlbl" data-tip="' + ltEsc(tip) + '">' + lbl + '</span>' : lbl) + '</td>';
    cols.forEach(function(col){ var v = val(col, f), td = ltNum(v);
      // diferença da conferência: verde quando zera, vermelha quando sobra valor
      if (dif && v !== undefined) td = td.replace('<td', '<td data-c="' + (Math.abs(v) < 0.01 ? 'ok' : 'dif') + '"');
      h += td; });
    return h + '</tr>';
  };
  var rowLin = function(lin){
    var tip = lin.man ? (lin.auto === 'imob' ? 'Vem direto do controle patrimonial (painel Patrimonial, classe dos bens arrendados: depreciação do mês). Só no mês sem controle patrimonial o valor é digitado. A coluna mostra o acumulado do trimestre.' : 'Valor do mês digitado aqui; a coluna mostra o acumulado do trimestre.') :
      'Conta ' + lin.conta + ' · ' + (lin.tipo === 'dc' ? 'débitos − créditos' : lin.tipo === 'cd' ? 'créditos − débitos' : lin.tipo === 'd' ? 'débitos' : 'créditos') + ' do balancete, acumulado no trimestre';
    var temAj = lin.k && LT_AJUDA_PADRAO[lin.k], abAj = temAj && LT_AJUDA_ABERTA[lin.k];
    var h = '<tr class="rs"><td style="padding-left:26px"><span class="dlbl" data-tip="' + ltEsc(tip) + '">' + ltEsc(lin.nome) + '</span>' +
      (temAj ? '<button type="button" class="lt-aj-bt' + (abAj ? ' on' : '') + '" onclick="ltAjuda(\'' + lin.k + '\')" title="' + (abAj ? 'Fechar' : 'Ver') + ' de onde vem este valor" aria-expanded="' + (abAj ? 'true' : 'false') + '">' +
        '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="6.3"/><path d="M8 7.2v4"/><path d="M8 4.9v.1"/></svg>Onde pegar</button>' : '') + '</td>';
    cols.forEach(function(col){
      var m = col.m, c = colC(col);
      if (lin.man && IS_ADMIN && m !== 'T' && (c || ltTemMes(m))){
        var mv = ltManMes(lin.k, m), auto = lin.auto === 'imob' ? ltDepImob(m) : null;
        if (auto !== null){   // do Patrimonial: só mostra (para trocar, ajuste o controle patrimonial)
          h += '<td><div class="lt-imob" title="Depreciação do mês dos bens arrendados no Patrimonial (' + M[m] + ')' + (mv !== null && Math.abs(mv - auto) >= 0.005 ? ' · o valor digitado antes (' + ltF(mv) + ') não é mais usado' : '') + '">' + ltF(auto) + '<span>Patrimonial</span></div>' +
            (c && m % 3 ? '<div class="lal-orig">acum. ' + ltF(ltValLinha(lin, m)) + '</div>' : '') + '</td>';
          return;
        }
        h += '<td><input class="lal-in" data-k="' + lin.k + '" data-m="' + m + '" value="' + (mv !== null ? lalurInVal(mv) : '') + '" placeholder="' + (auto !== null ? lalurInVal(auto) : '0') + '" title="Valor do mês (' + M[m] + ')" onchange="onLtCell(this)" onfocus="this.select()" inputmode="decimal">' +
          (c && m % 3 ? '<div class="lal-orig">acum. ' + ltF(ltValLinha(lin, m)) + '</div>' : '') + '</td>';
        return;
      }
      h += c ? ltNum(ltValLinha(lin, c.i)) : '<td class="dre-blank">—</td>';
    });
    h += '</tr>';
    if (abAj) h += '<tr class="lt-aj-row"><td colspan="' + (cols.length + 1) + '">' + ltAjudaCard(lin) + '</td></tr>';
    return h;
  };
  var h = '<table class="dt"><thead><tr><th>Conta</th>';
  cols.forEach(function(col){
    if (col.m !== 'T'){ var rm = ruins.indexOf(col.m) >= 0;
      h += '<th class="lt-mes' + (rm ? ' lt-ruim' : '') + '"' + (rm ? ' title="Débitos ≠ créditos no balancete deste mês: importe o balancete de novo"' : '') + '>' + M[col.m] + '<div class="lal-orig">' + (rm ? 'importar de novo' : calc[col.m] ? 'acum. trimestre' : 'sem balancete') + '</div></th>'; return; }
    var q = col.q, u = ultQ[q], ab = !!LT_ABERTOS[q], rq = ruins.some(function(m){ return Math.floor(m / 3) === q; });
    h += '<th class="lt-tri' + (rq ? ' lt-ruim' : '') + '" style="cursor:pointer;white-space:nowrap" onclick="ltAbrir(' + q + ')" title="' + (rq ? 'Há mês deste trimestre com débitos ≠ créditos: importe o balancete de novo. ' : '') + (ab ? 'Recolher' : 'Abrir') + ' os meses do ' + (q + 1) + 'º trimestre">' +
      '<svg class="ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:11px;height:11px;vertical-align:-1px;margin-right:4px"><path d="' + (ab ? 'M10 4 6 8l4 4' : 'M6 4l4 4-4 4') + '"/></svg>' +
      (q + 1) + 'º trimestre<div class="lal-orig">' + (u === null ? 'sem balancete' : u === 3 * q + 2 ? 'fechado' : 'parcial até ' + M[u]) + '</div></th>';
  });
  h += '</tr></thead><tbody>';
  var semProv = ' (receitas − despesas do grupo 3, sem a provisão de IRPJ/CSLL ' + (LC.provisao || []).join(', ') + ')';
  h += row('Resultado acumulado trimestre (antes IRPJ/CSLL)', 'Do 1º mês do trimestre até a coluna; recomeça a cada trimestre' + semProv + '. É a base da apuração.', 'rst', function(c){ return c.res; });
  h += row('Resultado do mês (antes IRPJ/CSLL)', 'Só o mês da coluna; no trimestre, a soma dos meses dele' + semProv + '.', 'rs', function(c, col){ return col.m === 'T' ? c.res : c.resMes; });
  h += row('Resultado acumulado ano (antes IRPJ/CSLL)', 'De janeiro até a coluna' + semProv + '. Só informativo: no Lucro Real trimestral cada trimestre é apurado sozinho.', 'rs', function(c){ return c.resAno; });
  h += row('( + ) Adições', 'Não temporárias + temporárias.', 'rt', function(c){ return c.adic; }, 0, false, 'adic');
  if (!LT_RECOLHE.adic){
    h += row('Não temporárias', '', 'rst', function(c){ return c.adicNT; }, 18, false, 'adicNT');
    if (!LT_RECOLHE.adicNT) L.adicNT.forEach(function(l){ h += rowLin(l); });
    h += row('Temporárias (CPC 06 · arrendamentos)', 'Despesas do arrendamento reconhecidas pelo CPC 06 que não são dedutíveis: depreciação do direito de uso e juros do passivo de arrendamento.', 'rst', function(c){ return c.adicT; }, 18, false, 'adicT');
    if (!LT_RECOLHE.adicT) L.adicT.forEach(function(l){ h += rowLin(l); });
  }
  h += row('( − ) Exclusões', 'Não temporárias + temporárias.', 'rt', function(c){ return c.excl; }, 0, false, 'excl');
  if (!LT_RECOLHE.excl){
    h += row('Não temporárias', '', 'rst', function(c){ return c.exclNT; }, 18, false, 'exclNT');
    if (!LT_RECOLHE.exclNT) L.exclNT.forEach(function(l){ h += rowLin(l); });
    h += row('Temporárias', '', 'rst', function(c){ return c.exclT; }, 18, false, 'exclT');
    if (!LT_RECOLHE.exclT) L.exclT.forEach(function(l){ h += rowLin(l); });
  }
  // apuração do IRPJ
  h += '<tr class="rt"><td colspan="' + (cols.length + 1) + '" style="padding-left:12px">Apuração · IRPJ</td></tr>';
  h += row('Base antes da compensação', 'Resultado + adições − exclusões.', 'rst', function(c){ return c.base; });
  h += row('Limite de 30% do lucro tributável', '', 'rs', function(c){ return c.lim30; }, 18);
  h += row('( − ) Compensação de prejuízo fiscal', 'Saldo de prejuízo no início do trimestre, até 30% do lucro.', 'rs', function(c){ return c.compIR; }, 18);
  h += row('Base de cálculo do IRPJ', '', 'rst', function(c){ return c.baseIR; });
  h += row('IRPJ 15%', '', 'rs', function(c){ return c.ir15; }, 18);
  h += row('Adicional 10%', 'Sobre o que passar de R$ 20.000 × meses do trimestre até a coluna (R$ 60.000 no trimestre fechado).', 'rs', function(c){ return c.adicIR; }, 18);
  h += row('IRPJ apurado', '', 'rst', function(c){ return c.irAp; });
  h += rowLin({ k: 'pat', nome: '( − ) Incentivo PAT (limite 4% do IRPJ 15%)', man: true });
  (LC.retIR || []).forEach(function(r){ h += row('( − ) ' + r[0] + ' - ' + r[1], 'Débitos da conta no trimestre (retenções sofridas).', 'rs', function(c){ return c.retIRd[r[0]]; }, 26); });
  h += rowLin({ k: 'doa', nome: '( − ) Doações incentivadas (Fundo da Criança, Pronon...)', man: true });
  h += row('IRPJ a recolher', '', 'rt', function(c){ return c.irRec; });
  h += row('Prejuízo fiscal a transportar', 'Saldo no fim do período, para os próximos trimestres.', 'rs', function(c){ return c.prejIRfim; }, 18);
  // apuração da CSLL
  h += '<tr class="rt"><td colspan="' + (cols.length + 1) + '" style="padding-left:12px">Apuração · CSLL</td></tr>';
  h += row('( − ) Compensação de base negativa', 'Saldo de base negativa no início do trimestre, até 30% do lucro.', 'rs', function(c){ return c.compCS; }, 18);
  h += row('Base de cálculo da CSLL', '', 'rst', function(c){ return c.baseCSLL; });
  h += row('CSLL apurada (9%)', '', 'rst', function(c){ return c.csAp; });
  (LC.retCS || []).forEach(function(r){ h += row('( − ) ' + r[0] + ' - ' + r[1], 'Débitos da conta no trimestre.', 'rs', function(c){ return c.retCSd[r[0]]; }, 26); });
  h += row('CSLL a recolher', '', 'rt', function(c){ return c.csRec; });
  h += row('Base negativa a transportar', '', 'rs', function(c){ return c.baseCSfim; }, 18);
  // conferência com o balancete
  h += '<tr class="lt-conf-h"><td colspan="' + (cols.length + 1) + '" style="padding-left:12px">Conferência com o balancete (acumulado do trimestre: cada trimestre começa do zero)</td></tr>';
  h += row('Provisão IRPJ contabilizada', 'Conta ' + LC.provIR + ' · débitos − créditos do 1º mês do trimestre até a coluna.', 'lt-conf', function(c){ return c.provIR; }, 18);
  h += row('Diferença IRPJ apurado − provisão', '', 'lt-conf lt-conf-d', function(c){ return ltR(c.irAp - c.provIR); }, 18, true);
  h += row('IRPJ a recolher creditado (' + LC.recIR + ')', 'Créditos da conta do 1º mês do trimestre até a coluna.', 'lt-conf', function(c){ return c.recIRc; }, 18);
  h += row('Diferença IRPJ a recolher', '', 'lt-conf lt-conf-d', function(c){ return ltR(c.irRec - c.recIRc); }, 18, true);
  h += row('Provisão CSLL contabilizada', 'Conta ' + LC.provCS + ' · débitos − créditos do 1º mês do trimestre até a coluna.', 'lt-conf', function(c){ return c.provCS; }, 18);
  h += row('Diferença CSLL apurada − provisão', '', 'lt-conf lt-conf-d', function(c){ return ltR(c.csAp - c.provCS); }, 18, true);
  h += row('CSLL a recolher creditada (' + LC.recCS + ')', 'Créditos da conta do 1º mês do trimestre até a coluna.', 'lt-conf', function(c){ return c.recCSc; }, 18);
  h += row('Diferença CSLL a recolher', '', 'lt-conf lt-conf-d', function(c){ return ltR(c.csRec - c.recCSc); }, 18, true);
  h += '</tbody></table>';
  h += ltLancamentos(calc, ultAno);
  var w = document.getElementById('lalurTableWrap'); w.style.display = 'block'; w.innerHTML = h;
}

// lançamentos sugeridos do último mês com balancete do trimestre aberto (provisão do mês e compensação das retenções)
function ltLancamentos(calc, m){
  if (m === null || !calc[m]) return '';
  var LC = CFG.LALUR, c = calc[m], ref = String(m + 1).padStart(2, '0') + '/' + DRE_ANO, L = [];
  var mes = function(code, tipo){ return ltR(lalMovMes(m, code, tipo)); };
  L.push({ d: LC.provIR, c: LC.recIR, v: c.irApMes, feito: c.provIRmes, h: 'PROVISÃO DE IRPJ S/ LUCRO REAL TRIMESTRAL REF. ' + ref });
  (LC.retIR || []).forEach(function(r){ var v = mes(r[0], 'd'); if (v) L.push({ d: LC.recIR, c: r[0], v: v, feito: mes(r[0], 'c'), h: 'COMPENSAÇÃO DE ' + r[1].toUpperCase() + ' COM IRPJ A RECOLHER REF. ' + ref }); });
  L.push({ d: LC.provCS, c: LC.recCS, v: c.csApMes, feito: c.provCSmes, h: 'PROVISÃO DE CSLL S/ LUCRO REAL TRIMESTRAL REF. ' + ref });
  (LC.retCS || []).forEach(function(r){ var v = mes(r[0], 'd'); if (v) L.push({ d: LC.recCS, c: r[0], v: v, feito: mes(r[0], 'c'), h: 'COMPENSAÇÃO DE ' + r[1].toUpperCase() + ' COM CSLL A RECOLHER REF. ' + ref }); });
  var nome = function(cd){ return (typeof CONTA_NOMES !== 'undefined' && CONTA_NOMES[cd]) ? ' <span style="color:var(--gray)">' + ltEsc(CONTA_NOMES[cd]) + '</span>' : ''; };
  var h = '<div class="cc" style="margin-top:16px"><div class="ctop"><div><div class="ctitle">Lançamentos de ' + M[m] + ' (IRPJ e CSLL)</div><div class="cdesc">Provisão do mês = apuração acumulada do trimestre menos a do mês anterior do mesmo trimestre; as retenções do mês abatem o imposto a recolher. “Já lançado” vem do balancete.</div></div></div>' +
    '<table class="dt"><thead><tr><th>Débito</th><th>Crédito</th><th>Valor</th><th>Já lançado</th><th>Situação</th><th>Histórico</th></tr></thead><tbody>';
  L.forEach(function(x){
    var dif = ltR(x.v - x.feito), ok = Math.abs(dif) < 0.01;
    h += '<tr><td>' + x.d + nome(x.d) + '</td><td>' + x.c + nome(x.c) + '</td>' + ltNum(x.v) + ltNum(x.feito) +
      '<td style="color:' + (ok ? 'var(--green2)' : 'var(--orange,#E67E22)') + '">' + (ok ? '✓ lançado' : 'falta ' + ltF(dif)) + '</td><td style="white-space:normal">' + x.h.toUpperCase() + '</td></tr>';
  });
  return h + '</tbody></table></div>';
}

/* Relatório à diretoria: apuração do trimestre até a data-base */
function relSecLalurTrim(d){
  var bm = Math.min(d.bm, numMeses - 1), calc = computeLalurTrim(), c = calc[bm];
  if (!c) return { html: '<p>Sem dados para apuração do LALUR na data-base.</p>', xl: { name: 'LALUR', rows: [['Sem dados.']], w: [60] } };
  var t = Math.floor(bm / 3) + 1, tit = 'Apuração do ' + t + 'º trimestre até ' + M[bm] + '/' + String(DRE_ANO).slice(2);
  var R = [
    ['Resultado antes do IRPJ e CSLL', c.res, c.res, 'rst'],
    ['( + ) Adições', c.adic, c.adic, 'rs'],
    ['( − ) Exclusões', c.excl, c.excl, 'rs'],
    ['= Base antes da compensação', c.base, c.base, 'rst'],
    ['( − ) Prejuízo fiscal / base negativa (30%)', c.compIR, c.compCS, 'rs'],
    ['= Base de cálculo', c.baseIR, c.baseCSLL, 'rst'],
    ['IRPJ 15% / CSLL 9%', c.ir15, c.csAp, 'rs'],
    ['Adicional IRPJ 10%', c.adicIR, null, 'rs'],
    ['= Apurado no trimestre', c.irAp, c.csAp, 'rst'],
    ['( − ) PAT, doações e retenções', ltR(c.pat + c.doa + c.retIR), c.retCS, 'rs'],
    ['= A recolher', c.irRec, c.csRec, 'rt'],
    ['Provisão contabilizada no trimestre', c.provIR, c.provCS, 'rs'],
    ['Diferença (apurado − provisão)', ltR(c.irAp - c.provIR), ltR(c.csAp - c.provCS), 'rst']
  ];
  var xr = [[tit, 'IRPJ', 'CSLL']];
  var h = '<div class="rp-grid2 w64"><div><table class="rp-t"><thead><tr><th>' + tit + '</th><th>IRPJ</th><th>CSLL</th></tr></thead><tbody>' + R.map(function(x){
    xr.push([x[0], x[1], x[2] === null ? '' : x[2]]);
    return '<tr class="' + x[3] + '"><td>' + x[0] + '</td><td' + (x[1] < 0 ? ' class="neg"' : '') + '>' + relN(x[1], 2) + '</td><td' + (x[2] < 0 ? ' class="neg"' : '') + '>' + (x[2] === null ? '—' : relN(x[2], 2)) + '</td></tr>';
  }).join('') + '</tbody></table></div>';
  var tm = ltR(c.irRec + c.csRec), df = ltR(c.irAp + c.csAp - c.provIR - c.provCS);
  h += '<div><div class="rp-kpis c1"><div class="rp-k"><div class="l">IRPJ + CSLL a recolher no trimestre</div><div class="v">' + relR(tm) + '</div><div class="p">Lucro Real trimestral · ' + t + 'º trimestre</div></div>' +
    '<div class="rp-k' + (Math.abs(df) >= 1 ? ' neg' : '') + '"><div class="l">Diferença com a provisão</div><div class="v">' + relR(df) + '</div><div class="p">' + (Math.abs(df) < 1 ? 'Apuração confere com a provisão ✓' : 'Revisar provisão contabilizada') + '</div></div></div></div></div>';
  return { html: h, xl: { name: 'LALUR', rows: xr, w: [48, 16, 16] } };
}

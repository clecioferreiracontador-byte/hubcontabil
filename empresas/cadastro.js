/* Área técnica do Hub (só admin): cadastro de empresa nova e telas liberadas por cliente.
   Usa as funções do index.html (findBalanceteSheet, buildCodeMap, conferirSaldos, doImport, basePosImport,
   admEsc, admMsg, IS_ADMIN, DRE_ANO, MF) e o montador empresas/generica.js.

   Empresa nova: nome, logo e o plano de contas / balancete (.xlsx). O Hub sugere a classificação dos grupos
   (receita, deduções, custos, despesas, financeiro, IR/CSLL; ativo/passivo/PL e as linhas do balanço), você
   confere, e ao cadastrar: a configuração vai para o Firebase, a empresa entra no seletor do topo e, se veio
   um balancete com saldos, ele é importado sozinho ao abrir a empresa (DRE, balanço e Book de conciliação). */
(function(){
  var G = function(){ return window.HubEmpresaGenerica; };
  var $ = function(id){ return document.getElementById(id); };
  var esc = function(x){ return window.admEsc ? admEsc(x) : String(x == null ? '' : x); };
  var fmt = function(v){ return (Math.round((v || 0) * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };

  /* ======================= telas por cliente ======================= */
  var TELAS = [['ov', 'Visão geral'], ['dre', 'DRE'], ['anos', 'Comparativo'], ['ares', 'Análise de resultado'], ['comp', 'Comparativo do período'], ['icv', 'ICV dos gestores'], ['av', 'Análise vertical'],
    ['ind', 'Indicadores'], ['fluxo', 'Fluxo de caixa e PE'], ['bal', 'Balanço'], ['lalur', 'LALUR'], ['mercado', 'Mercado'],
    ['mapa', 'Mapa de vendas'], ['agenda', 'Agenda'], ['rel', 'Relatório consolidado']];
  var IDS = TELAS.map(function(t){ return t[0]; });
  function telaDoItem(el){
    var oc = el.getAttribute('onclick') || '', m = oc.match(/setPage\('(\w+)'/);
    return m ? m[1] : (/openRelatorio/.test(oc) ? 'rel' : null);
  }
  function permitida(id){ var T = window.HubAuth && HubAuth.telas; return !T || window.IS_ADMIN || IDS.indexOf(id) < 0 || T.indexOf(id) >= 0; }
  /* esconde do menu as telas que o cliente não tem; se estiver numa delas, vai para a primeira liberada */
  function aplicarTelas(){
    var itens = [].slice.call(document.querySelectorAll('.nav-item'));
    itens.forEach(function(el){ var id = telaDoItem(el); if (id && IDS.indexOf(id) >= 0) el.classList.toggle('tela-bloq', !permitida(id)); });
    var ativo = document.querySelector('.page.active'), id = ativo ? ativo.id.replace(/^page-/, '') : '';
    if (id && !permitida(id)){
      var prim = itens.filter(function(el){ var t = telaDoItem(el); return t && t !== 'rel' && !el.classList.contains('tela-bloq') && el.style.display !== 'none'; })[0];
      if (prim && window.setPage) setPage(telaDoItem(prim), prim);
    }
  }
  // trava também a navegação direta (atalhos e botões dentro das telas)
  function protegerNavegacao(){
    if (window.setPage && !window.setPage.__telas){
      var sp = window.setPage; window.setPage = function(n){ if (!permitida(n)){ alert('Esta tela não está liberada para o seu acesso.'); return; } return sp.apply(this, arguments); }; window.setPage.__telas = true;
    }
    if (window.openRelatorio && !window.openRelatorio.__telas){
      var orl = window.openRelatorio; window.openRelatorio = function(){ if (!permitida('rel')){ alert('O relatório consolidado não está liberado para o seu acesso.'); return; } return orl.apply(this, arguments); }; window.openRelatorio.__telas = true;
    }
  }
  function checksTelas(marcadas, extra){
    return TELAS.map(function(t){ return '<label style="white-space:nowrap;margin:2px 10px 2px 0;display:inline-flex;gap:5px;align-items:center"><input type="checkbox" value="' + t[0] + '"' +
      (!marcadas || marcadas.indexOf(t[0]) >= 0 ? ' checked' : '') + (extra || '') + '> ' + t[1] + '</label>'; }).join('');
  }
  function rotTelas(T){ return !T ? 'Todas' : T.length + ' de ' + TELAS.length; }
  /* botão da coluna "Telas" da lista de usuários: abre a linha com as caixas logo abaixo */
  function admTelasAbrir(btn){
    var tr = btn.closest('tr'), prox = tr.nextElementSibling;
    if (prox && prox.classList.contains('adm-telas-row')){ prox.remove(); btn.setAttribute('aria-expanded', 'false'); return; }
    var a = (window.ADM_LISTA || []).filter(function(x){ return x.email === btn.dataset.email; })[0]; if (!a) return;
    var n = document.createElement('tr'); n.className = 'adm-telas-row';
    n.innerHTML = '<td colspan="7" style="background:rgba(255,255,255,.03)"><div class="adm-note" style="margin-bottom:4px">Telas que <b>' + esc(a.email) + '</b> vê no Hub (vale para todas as empresas dela):</div>' +
      checksTelas(Array.isArray(a.telas) ? a.telas : null, ' data-email="' + esc(a.email) + '" onchange="admTelasMudou(this)"') + '</td>';
    tr.parentNode.insertBefore(n, tr.nextSibling); btn.setAttribute('aria-expanded', 'true');
  }
  async function admTelasMudou(ck){
    var a = (window.ADM_LISTA || []).filter(function(x){ return x.email === ck.dataset.email; })[0]; if (!a) return;
    var box = ck.closest('td'), sel = [].slice.call(box.querySelectorAll('input:checked')).map(function(x){ return x.value; });
    if (!sel.length){ ck.checked = true; admMsg('admMsgU', 'Deixe pelo menos uma tela liberada.', 'err'); return; }
    var telas = sel.length === TELAS.length ? null : sel;
    ck.disabled = true;
    try {
      await HubAuth.salvarAcesso(a.email, a.papel, a.nome, !!a.book, HubAuth.empresasDe(a), telas);
      a.telas = telas || undefined;
      var b = document.querySelector('.adm-telas-btn[data-email="' + CSS.escape(a.email) + '"]'); if (b) b.textContent = rotTelas(telas);
      admMsg('admMsgU', '✓ Telas de ' + a.email + ': ' + (telas ? telas.map(function(t){ return TELAS[IDS.indexOf(t)][1]; }).join(', ') : 'todas') + '.', 'ok');
    } catch (e){ ck.checked = !ck.checked; admMsg('admMsgU', '⚠︎ ' + (e.code === 'permission-denied' ? 'o seu acesso não permite alterar usuários' : e.message), 'err'); }
    ck.disabled = false;
  }
  /* telas marcadas no formulário de novo usuário (null = todas) */
  function telasDoForm(){
    var box = $('admTelasNovo'); if (!box) return null;
    var sel = [].slice.call(box.querySelectorAll('input:checked')).map(function(x){ return x.value; });
    return sel.length === TELAS.length || !sel.length ? null : sel;
  }

  /* ======================= empresa nova ======================= */
  var CAD = null;   // { contas:{conta:desc}, cm: codeMap do balancete (ou null), sug: {nivel, dre, grupos, linhas}, logo, editando }
  function lerPlano(wb){
    // plano de contas ou balancete: a linha de cabeçalho tem "Conta" e "Descrição/Título/Nome"
    var contas = {};
    wb.SheetNames.forEach(function(sn){
      var rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: null });
      var N = function(v){ return G().norm(v); };
      var hi = rows.findIndex(function(r){ return r && r.some(function(c){ return /^(CONTA|CODIGO|CLASSIFICACAO)( CONTABIL)?$/.test(N(c)); }) && r.some(function(c){ return /^(DESCRI|TITULO|NOME)/.test(N(c)); }); });
      if (hi < 0) return;
      var H = rows[hi].map(N), cc = H.findIndex(function(h){ return /^(CONTA|CODIGO|CLASSIFICACAO)( CONTABIL)?$/.test(h); }), cd = H.findIndex(function(h){ return /^(DESCRI|TITULO|NOME)/.test(h); });
      for (var i = hi + 1; i < rows.length; i++){
        var r = rows[i]; if (!r) continue;
        var c = String(r[cc] == null ? '' : r[cc]).trim(); if (!/^\d+(\.\d+)*$/.test(c)) continue;
        if (r[cd] != null && String(r[cd]).trim() && !contas[c]) contas[c] = String(r[cd]).trim();
      }
    });
    return contas;
  }
  function abrirCadastro(editId){
    if (!window.IS_ADMIN) return;
    if ($('empBox') && !$('page-emp').classList.contains('active') && window.setPage) setPage('emp', $('cadNav'));
    CAD = { contas: {}, cm: null, sug: null, logo: '', logoSeloClaro: false, editando: editId || '' };
    var pg = $('empBox'), m = pg || $('cadModal');
    var meses = (typeof MF !== 'undefined' ? MF : []).map(function(n, i){ return '<option value="' + i + '"' + (i === Math.max(0, new Date().getMonth() - 1) ? ' selected' : '') + '>' + n + '/' + window.DRE_ANO + '</option>'; }).join('');
    m.innerHTML = '<div class="adm-box cad-box' + (pg ? ' emp-in' : '') + '"' + (pg ? '' : ' role="dialog" aria-modal="true"') + ' aria-labelledby="cadTit">' +
      '<div class="adm-top"><h3 id="cadTit">' + (editId ? 'Editar empresa' : 'Cadastrar empresa') + '</h3><button class="fs" onclick="fecharCadastro()">' + (pg ? '← Voltar às empresas' : '✕ Fechar') + '</button></div>' +
      '<p class="adm-note">Cadastre a empresa com o plano de contas ou o balancete do mês: o Hub sugere a classificação dos grupos para montar a DRE e o balanço, e o Book de conciliação já sai pronto. LALUR, mercado e as conciliações próprias ficam para a personalização.</p>' +
      '<h4>1 · Dados da empresa</h4><div class="adm-add">' +
      camposDados({}, true) +
      '<label class="cad-c">Nome curto no Hub<input class="fs" id="cadCurto" placeholder="ex.: Alfa" oninput="cadIdAuto()"></label>' +
      '<label class="cad-c">Identificador<input class="fs" id="cadId" placeholder="ex.: alfa"' + (editId ? ' disabled' : '') + '></label></div>' +
      '<h4>2 · Assinaturas</h4><div class="adm-add">' + camposAssin(null) + '</div>' +
      '<h4>3 · Logo</h4><div class="adm-add"><input type="file" id="cadLogoIn" accept="image/png,image/jpeg,image/svg+xml,image/webp" style="display:none" onchange="cadLogo(this.files[0]);this.value=\'\'">' +
      '<button class="fs" type="button" onclick="document.getElementById(\'cadLogoIn\').click()">Escolher logo (PNG, JPG ou SVG)</button>' +
      '<label class="adm-ck"><input type="checkbox" id="cadLogoClaro" onchange="CAD&&(CAD.logoSeloClaro=this.checked)"> logo branca / clara (fica sobre selo azul no modo claro)</label>' +
      '<span id="cadLogoPrev" class="cad-logo"></span></div>' +
      '<h4>4 · Plano de contas / balancete</h4><div class="adm-add"><input type="file" id="cadPlanoIn" accept=".xlsx,.xls,.xlsm,.csv" multiple style="display:none" onchange="cadPlano(this.files);this.value=\'\'">' +
      '<button class="fs" type="button" onclick="document.getElementById(\'cadPlanoIn\').click()">Selecionar arquivo(s) (.xlsx)</button>' +
      '<label class="adm-ck">Mês do balancete <select class="fs" id="cadMes">' + meses + '</select></label>' +
      '<label class="adm-ck">Nível dos grupos <select class="fs" id="cadNivel" onchange="cadSugerir()"><option value="2">2 (ex.: 3.1)</option><option value="3" selected>3 (ex.: 3.1.1)</option><option value="4">4 (ex.: 3.1.1.01)</option></select></label></div>' +
      '<div id="cadPlanoInfo" class="adm-note"></div>' +
      '<div id="cadClass"></div>' +
      '<div id="cadMsg" class="adm-note"></div>' +
      '<div class="adm-add"><button class="fs adm-pri" type="button" id="cadSalvar" onclick="cadSalvar()">' + (editId ? 'Salvar alterações' : 'Cadastrar empresa') + '</button></div>' +
      (pg ? '' : '<h4>Empresas cadastradas pelo Hub</h4><div id="cadLista" class="adm-note">Carregando…</div>') + '</div>';
    if (!pg) m.style.display = 'flex';
    cadListar();
    if (pg) window.scrollTo(0, 0);
    if (editId) cadCarregar(editId);
  }
  function fecharCadastro(){ CAD = null; if ($('empBox')){ empTab('emp'); return; } var m = $('cadModal'); m.style.display = 'none'; m.innerHTML = ''; }
  function cadMsg(t, tipo){ if (window.admMsg) admMsg('cadMsg', t, tipo); }
  function slug(s){ return G().norm(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30); }
  function cadIdAuto(){ var i = $('cadId'); if (!i || i.disabled || i.dataset.mexido) return; i.value = slug($('cadCurto').value || $('cadFant').value || $('cadNome').value); }
  var REGIMES = ['Simples Nacional','Lucro Presumido','Lucro Real anual','Lucro Real trimestral','Lucro Arbitrado','MEI','Imune / isenta'];
  /* CNPJ: máscara 00.000.000/0000-00 (aceita o CNPJ alfanumérico) e conferência dos dígitos verificadores */
  function cnpjLimpo(v){ return String(v || '').toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 14); }
  function cadCnpjMasc(el){ var c = cnpjLimpo(el.value), o = c.slice(0, 2);
    if (c.length > 2) o += '.' + c.slice(2, 5); if (c.length > 5) o += '.' + c.slice(5, 8); if (c.length > 8) o += '/' + c.slice(8, 12); if (c.length > 12) o += '-' + c.slice(12);
    el.value = o; }
  function cnpjValido(v){
    var c = cnpjLimpo(v); if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(c) || c.split('').every(function(x){ return x === c[0]; })) return false;
    var dv = function(n){ var s = 0, p = n - 7; for (var i = 0; i < n; i++){ s += (c.charCodeAt(i) - 48) * p--; if (p < 2) p = 9; } var r = s % 11; return r < 2 ? 0 : 11 - r; };
    return dv(12) === +c[12] && dv(13) === +c[13];
  }
  async function cadListar(){
    var el = $('cadLista'); if (!el) return;
    var l = {};
    try { l = await HubAuth.listarEmpresasCad(); } catch (e){ el.innerHTML = '<p class="adm-note">Não foi possível ler as empresas cadastradas: ' + esc(e.message) + '</p>'; }
    var L = HubEmpresa.lista || {}, ids = Object.keys(L).concat(Object.keys(l).filter(function(id){ return !L[id]; }));
    ids.sort(function(a, b){ return String((L[a] || l[a]).nome).localeCompare(String((L[b] || l[b]).nome), 'pt-BR'); });
    var D = {};
    await Promise.all(ids.map(async function(id){ try { D[id] = await HubAuth.lerCadastroEmp(id); } catch (e) {} }));
    EMP_DADOS = {};
    el.innerHTML = '<div class="adm-scroll emp-lista"><table class="adm-t"><thead><tr><th>Empresa (razão social)</th><th>Nome fantasia</th><th>CNPJ</th><th>Cidade / UF</th><th>Regime</th><th>Origem</th><th>Cadastrada em</th><th></th></tr></thead><tbody>' +
      ids.map(function(id){ var e = L[id] || l[id], cad = l[id], fixa = !cad && !(L[id] && L[id].dinamica), d = dadosDe(id, e, cad, D[id]);
        EMP_DADOS[id] = d; if (!AUD_PADRAO && d.assin && d.assin.aud && d.assin.aud.razao) AUD_PADRAO = d.assin.aud;
        return '<tr><td><b>' + esc(d.razao) + '</b><br><span class="emp-fant">' + esc(id) + '</span></td><td>' + esc(d.fantasia || '–') + '</td><td style="white-space:nowrap">' + esc(d.cnpj || '–') + '</td><td>' + esc(d.cidade || '–') + '</td><td>' + esc(d.regime || '–') + '</td><td>' + (fixa ? 'Personalizada' : 'Cadastro do Hub') + '</td><td>' + (cad && cad.em ? new Date(cad.em).toLocaleDateString('pt-BR') : '–') + '</td><td style="white-space:nowrap;text-align:right">' +
          '<button class="fs" type="button" onclick="' + (fixa ? 'abrirDados' : 'abrirCadastro') + '(\'' + id + '\')">Editar</button> ' +
          (HubEmpresa.id === id ? '<span class="emp-aberta">aberta</span>' : '<button class="fs" type="button" onclick="HubEmpresa.trocar(\'' + id + '\')">Abrir</button>') + '</td></tr>'; }).join('') +
      '</tbody></table></div>';
  }
  /* dados cadastrais de uma empresa: o que foi salvo em "cadastro" vale; senão o cadastro do Hub; senão o subtítulo ("CNPJ: x · cidade") */
  var EMP_DADOS = {};
  function dadosDe(id, e, cad, salvo){
    var sub = (cad && cad.sub) || (window.HubEmpresa && HubEmpresa.id === id && window.CFG ? CFG.sub : '') || (e && e.sub) || '';
    var m = /CNPJ:?\s*([0-9A-Za-z.\/-]{14,18})\s*(?:·\s*(.*))?/.exec(sub);
    var d = { razao: (e && e.nome) || id, fantasia: (cad && cad.fantasia) || '', cnpj: (cad && cad.cnpj) || (m ? m[1] : ''), regime: (cad && cad.regime) || '',
      cidade: (cad && cad.cidade) || (m ? (m[2] || '') : ''), assin: null };
    if (salvo) Object.keys(d).forEach(function(k){ if (salvo[k] !== undefined) d[k] = salvo[k]; });
    return d;
  }
  /* empresa personalizada (NHD, Landix, Centerfrio...): edita só os dados cadastrais; o resto da configuração fica no código */
  function abrirDados(id){
    if (!window.IS_ADMIN || !$('empBox')) return;
    if (!$('page-emp').classList.contains('active') && window.setPage) setPage('emp', $('cadNav'));
    CAD = null;
    var d = EMP_DADOS[id] || dadosDe(id, (HubEmpresa.lista || {})[id], null, null);
    $('empBox').innerHTML = '<div class="adm-box cad-box emp-in"><div class="adm-top"><h3>Editar dados · ' + esc(d.razao) + '</h3><button class="fs" type="button" onclick="fecharCadastro()">← Voltar às empresas</button></div>' +
      '<p class="adm-note">Empresa personalizada: aqui mudam só os dados cadastrais. Ao salvar, o CNPJ e a cidade passam a aparecer no topo do Hub dessa empresa.</p>' +
      '<div class="adm-add">' + camposDados(d) + '</div>' +
      '<h4>Assinaturas</h4><div class="adm-add">' + camposAssin(d.assin) + '</div>' +
      '<div id="cadMsg" class="adm-note"></div><div class="adm-add"><button class="fs adm-pri" type="button" id="cadSalvar" onclick="salvarDados(\'' + id + '\')">Salvar alterações</button></div></div>';
    window.scrollTo(0, 0);
  }
  /* assinaturas dos relatórios (balancete em PDF): representante do cliente e responsável técnico da Audicon.
     Ficam no cadastro da empresa na nuvem (empresas/<id>/dados/cadastro), nunca no código. Os dados da Audicon
     vêm preenchidos do último cadastro que já os tenha (AUD_PADRAO). */
  var AUD_PADRAO = null;
  function cpfLimpo(v){ return String(v || '').replace(/\D/g, '').slice(0, 11); }
  function cpfFmt(v){ var c = cpfLimpo(v); return c.length === 11 ? c.slice(0, 3) + '.' + c.slice(3, 6) + '.' + c.slice(6, 9) + '-' + c.slice(9) : String(v || '').trim(); }
  function cpfValido(v){
    var c = cpfLimpo(v); if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
    for (var t = 9; t < 11; t++){ var sm = 0; for (var i = 0; i < t; i++) sm += +c[i] * (t + 1 - i); if (((sm * 10) % 11) % 10 !== +c[t]) return false; }
    return true;
  }
  function cadCpfMasc(el){ var c = cpfLimpo(el.value), o = c.slice(0, 3);
    if (c.length > 3) o += '.' + c.slice(3, 6); if (c.length > 6) o += '.' + c.slice(6, 9); if (c.length > 9) o += '-' + c.slice(9); el.value = o; }
  function camposAssin(a){
    a = a || {}; var cli = a.cli || {}, aud = a.aud || {};
    if (!aud.razao && AUD_PADRAO) aud = AUD_PADRAO;
    var f = function(id, rot, v, ph, extra, cls){ return '<label class="cad-c' + (cls ? ' ' + cls : '') + '">' + rot + '<input class="fs" id="' + id + '" placeholder="' + ph + '" value="' + esc(v || '') + '"' + (extra || '') + '></label>'; };
    var cpf = ' maxlength="14" oninput="cadCpfMasc(this)"';
    return '<p class="adm-note" style="flex-basis:100%;margin:0">Saem no fim do balancete em PDF, um campo de assinatura para cada lado.</p>' +
      f('asCliNome', 'Representante do cliente', cli.nome, 'nome completo do sócio', '', 'cad-l2') +
      f('asCliCpf', 'CPF do representante', cli.cpf, '000.000.000-00', cpf) +
      f('asCliCargo', 'Cargo', cli.cargo, 'ex.: Sócio administrador') +
      f('asAudRazao', 'Escritório (Audicon)', aud.razao, 'ex.: Audicon Contadores e Associados Ltda', '', 'cad-l2') +
      f('asAudCnpj', 'CNPJ do escritório', aud.cnpj, '00.000.000/0000-00', ' maxlength="18" oninput="cadCnpjMasc(this)"') +
      f('asAudCrc', 'CRC do escritório', aud.crc, 'ex.: CRC-MG 000.000') +
      f('asAudNome', 'Contador responsável', aud.nome, 'nome completo', '', 'cad-l2') +
      f('asAudCpf', 'CPF do contador', aud.cpf, '000.000.000-00', cpf) +
      f('asAudCrcC', 'CRC do contador', aud.crcContador, 'ex.: CRC-MG 00.000');
  }
  /* lê os campos; devolve {assin} ou {erro} */
  function lerAssin(){
    if (!$('asCliNome')) return { assin: null };
    var v = function(id){ return ($(id).value || '').trim(); };
    var a = { cli: { nome: v('asCliNome'), cpf: cpfFmt(v('asCliCpf')), cargo: v('asCliCargo') },
      aud: { razao: v('asAudRazao'), cnpj: v('asAudCnpj'), crc: v('asAudCrc'), nome: v('asAudNome'), cpf: cpfFmt(v('asAudCpf')), crcContador: v('asAudCrcC') } };
    if (a.cli.cpf && !cpfValido(a.cli.cpf)) return { erro: 'CPF do representante do cliente inválido: confira os números.', campo: 'asCliCpf' };
    if (a.aud.cpf && !cpfValido(a.aud.cpf)) return { erro: 'CPF do contador responsável inválido: confira os números.', campo: 'asAudCpf' };
    if (a.aud.cnpj && !cnpjValido(a.aud.cnpj)) return { erro: 'CNPJ do escritório inválido: confira os números.', campo: 'asAudCnpj' };
    return { assin: a };
  }
  function camposDados(d, comIdAuto){
    var oi = comIdAuto ? ' oninput="cadIdAuto()"' : '';
    return '<label class="cad-c cad-l2">Razão social<input class="fs" id="cadNome" placeholder="ex.: Alfa Comércio de Alimentos Ltda" value="' + esc(d.razao || '') + '"' + oi + '></label>' +
      '<label class="cad-c">Nome fantasia<input class="fs" id="cadFant" placeholder="ex.: Alfa Alimentos" value="' + esc(d.fantasia || '') + '"' + oi + '></label>' +
      '<label class="cad-c">CNPJ<input class="fs" id="cadCnpj" placeholder="00.000.000/0000-00" maxlength="18" value="' + esc(d.cnpj || '') + '" oninput="cadCnpjMasc(this)"></label>' +
      '<label class="cad-c">Cidade / UF<input class="fs" id="cadSub" placeholder="ex.: Uberlândia MG" value="' + esc(d.cidade || '') + '"></label>' +
      '<label class="cad-c">Regime tributário<select class="fs" id="cadRegime"><option value="">Selecione…</option>' + REGIMES.map(function(r){ return '<option' + (r === d.regime ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select></label>';
  }
  async function salvarDados(id){
    var d = { razao: $('cadNome').value.trim(), fantasia: $('cadFant').value.trim(), cnpj: $('cadCnpj').value.trim(), cidade: $('cadSub').value.trim(), regime: $('cadRegime').value, savedAt: new Date().toISOString() };
    if (!d.razao){ cadMsg('Informe a razão social.', 'err'); return; }
    var la = lerAssin(); if (la.erro){ cadMsg(la.erro, 'err'); $(la.campo).focus(); return; } d.assin = la.assin;
    if (d.cnpj && !cnpjValido(d.cnpj)){ cadMsg('CNPJ inválido: confira os números.', 'err'); $('cadCnpj').focus(); return; }
    var b = $('cadSalvar'); b.disabled = true; cadMsg('Salvando…');
    try {
      await HubAuth.gravarCadastroEmp(id, d);
      if (d.assin && d.assin.aud && d.assin.aud.razao) AUD_PADRAO = d.assin.aud;
      if (HubEmpresa.id === id) aplicarDados(d);
      $('cadMsg').innerHTML = '✓ Dados de ' + esc(d.razao) + ' salvos.'; $('cadMsg').style.color = 'var(--green2)';
    } catch (e){ cadMsg('⚠︎ ' + (e.code === 'permission-denied' ? 'o seu acesso não permite alterar empresas' : e.message), 'err'); }
    b.disabled = false;
  }
  /* topo do Hub com o CNPJ e a cidade salvos (chamado ao abrir a empresa) */
  function aplicarDados(d){
    if (d && d.assin) window.EMP_ASSIN = d.assin;   // usado no balancete em PDF
    if (d && d.razao) window.EMP_CAD = { razao: d.razao, cnpj: d.cnpj || '' };
    if (!d || !window.CFG) return;
    var sub = [d.cnpj ? 'CNPJ: ' + d.cnpj : '', d.cidade].filter(Boolean).join(' · ');
    if (sub){ CFG.sub = sub; var s = $('tbSub'); if (s) s.textContent = sub; }
  }
  async function carregarDadosEmp(){
    try { if (window.HubAuth && HubAuth.lerCadastroEmp && window.HubEmpresa) aplicarDados(await HubAuth.lerCadastroEmp(HubEmpresa.id)); } catch (e) {}
  }
  /* ======================= página "Empresas" (empresas + usuários e acessos) ======================= */
  var EMP_TAB = 'emp';
  function empTab(tb){
    if (!window.IS_ADMIN || !$('empBox')) return;
    if (tb) EMP_TAB = tb;
    document.querySelectorAll('#page-emp .emp-seg button').forEach(function(b){ var on = b.getAttribute('data-t') === EMP_TAB; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    var sub = $('empSub');
    if (EMP_TAB === 'msg') EMP_TAB = 'emp';
    if (EMP_TAB === 'usu'){
      if (sub) sub.textContent = 'Quem entra no Hub, quais empresas e telas cada cliente vê e quem pode ver o Book.';
      if (window.abrirAcessos) abrirAcessos();
      return;
    }
    CAD = null;
    if (sub) sub.textContent = 'Empresas do Hub. Cadastre uma nova a partir do plano de contas ou do balancete, ou abra uma para trabalhar nela.';
    $('empBox').innerHTML = '<div class="adm-box emp-in"><div class="adm-top"><h3>Empresas no Hub</h3><button class="fs adm-pri" type="button" onclick="abrirCadastro()">+ Cadastrar empresa</button></div><div id="cadLista" class="adm-note">Carregando…</div></div>';
    cadListar();
  }
  async function cadCarregar(id){
    try {
      var c = await HubAuth.lerConfigEmpresa(id); if (!c){ cadMsg('Configuração de ' + id + ' não encontrada.', 'err'); return; }
      $('cadNome').value = c.titulo || ''; $('cadCurto').value = c.curto || ''; $('cadId').value = id;
      $('cadFant').value = c.fantasia || ''; $('cadCnpj').value = c.cnpj || ''; $('cadRegime').value = c.regime || '';
      $('cadSub').value = c.cnpj !== undefined ? (c.cidade || '') : (c.sub || '');   // cadastro antigo: o subtítulo ia inteiro neste campo
      try { var cs = await HubAuth.lerCadastroEmp(id); if (cs && cs.assin && $('asCliNome')){ var cx = cs.assin.cli || {}, ax = cs.assin.aud || {};
        $('asCliNome').value = cx.nome || ''; $('asCliCpf').value = cx.cpf || ''; $('asCliCargo').value = cx.cargo || '';
        if (ax.razao){ $('asAudRazao').value = ax.razao; $('asAudCnpj').value = ax.cnpj || ''; $('asAudCrc').value = ax.crc || ''; $('asAudNome').value = ax.nome || ''; $('asAudCpf').value = ax.cpf || ''; $('asAudCrcC').value = ax.crcContador || ''; } } } catch (e) {}
      CAD.logo = c.logo || ''; CAD.logoSeloClaro = !!c.logoSeloClaro; $('cadLogoClaro').checked = CAD.logoSeloClaro; mostrarLogo();
      CAD.sug = { nivel: c.nivel || 3, dre: c.dre || [], grupos: c.grupos || [], linhas: c.linhas || [] };
      $('cadNivel').value = String(CAD.sug.nivel);
      (c.dre || []).concat(c.grupos || [], c.linhas || []).forEach(function(g){ CAD.contas[g.c] = g.d; });
      $('cadPlanoInfo').textContent = 'Classificação salva em ' + (c.savedAt ? new Date(c.savedAt).toLocaleString('pt-BR') : '—') + '. Para ver contas novas ou trocar o nível, selecione o plano/balancete de novo.';
      renderClass();
    } catch (e){ cadMsg('⚠︎ ' + e.message, 'err'); }
  }
  /* logo: imagem reduzida (até 640×200) em PNG; SVG vai como está se for pequeno */
  function cadLogo(f){
    if (!f || !CAD) return;
    var rd = new FileReader();
    rd.onload = function(){
      var url = rd.result;
      if (/svg/.test(f.type)){ if (url.length > 250000){ cadMsg('SVG grande demais (máx. ~180 KB).', 'err'); return; } CAD.logo = url; mostrarLogo(); return; }
      var im = new Image();
      im.onload = function(){
        var k = Math.min(1, 640 / im.naturalWidth, 200 / im.naturalHeight), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        CAD.logo = c.toDataURL('image/png'); mostrarLogo();
      };
      im.onerror = function(){ cadMsg('Não consegui abrir a imagem.', 'err'); };
      im.src = url;
    };
    rd.readAsDataURL(f);
  }
  function mostrarLogo(){ var p = $('cadLogoPrev'); if (p) p.innerHTML = CAD && CAD.logo ? '<img src="' + CAD.logo + '" alt="Logo da empresa"><button class="fs" type="button" onclick="CAD.logo=\'\';mostrarLogo()">Tirar</button>' : '<span class="muted">sem logo (usa o nome)</span>'; }
  async function cadPlano(files){
    if (!CAD || !files || !files.length) return;
    var info = $('cadPlanoInfo'); info.textContent = 'Lendo…';
    try {
      for (var i = 0; i < files.length; i++){
        var wb = XLSX.read(new Uint8Array(await files[i].arrayBuffer()), { type: 'array', cellDates: false });
        Object.assign(CAD.contas, lerPlano(wb));
        // balancete com saldos: guarda para importar ao abrir a empresa
        try {
          var found = findBalanceteSheet(wb), cm = buildCodeMap(found.rows.slice(found.headerRow + 1), balCols(found.rows[found.headerRow]));
          var comValor = Object.keys(cm).filter(function(c){ var x = cm[c]; return /^\d+(\.\d+)*$/.test(c) && (x.a || x.d || x.c || x.f); });
          if (comValor.length >= 10){ CAD.cm = cm; CAD.cmArq = files[i].name; Object.keys(cm).forEach(function(c){ if (/^\d+(\.\d+)*$/.test(c) && cm[c].n && !CAD.contas[c]) CAD.contas[c] = cm[c].n; }); }
        } catch (e) {}
      }
      var n = Object.keys(CAD.contas).length;
      if (n < 10){ info.textContent = '⚠︎ Não reconheci o plano de contas (esperado cabeçalho com Conta e Descrição).'; return; }
      if (!Object.keys(CAD.contas).some(function(c){ return c.indexOf('.') > 0; })){ info.textContent = '⚠︎ As contas vieram sem pontos (ex.: 11101001). Exporte o plano com a máscara (ex.: 1.1.1.01.001) para o Hub achar os grupos.'; return; }
      info.innerHTML = '✓ ' + n.toLocaleString('pt-BR') + ' contas lidas' + (CAD.cm ? ' · balancete com saldos (<b>' + esc(CAD.cmArq) + '</b>): será importado no mês escolhido ao abrir a empresa' : ' · sem saldos (só o plano): importe o balancete depois em Importações') + '.';
      cadSugerir();
    } catch (e){ info.textContent = '⚠︎ ' + e.message; }
  }
  function cadSugerir(){
    if (!CAD || !Object.keys(CAD.contas).length) return;
    var nv = +$('cadNivel').value || 3, ant = CAD.sug, s = G().sugerir(CAD.contas, nv);
    // mantém o que já foi escolhido à mão
    if (ant){ var k = {}; [].concat(ant.dre, ant.grupos, ant.linhas).forEach(function(g){ k[g.c] = g.k; });
      [].concat(s.dre, s.grupos, s.linhas).forEach(function(g){ if (g.c in k) g.k = k[g.c]; }); }
    CAD.sug = s; renderClass();
  }
  function sel(lista, val, attr, vazio){
    return '<select class="fs" ' + attr + '><option value="">' + vazio + '</option>' + lista.map(function(o){ return '<option value="' + o[0] + '"' + (o[0] === val ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
  }
  function renderClass(){
    var el = $('cadClass'); if (!el || !CAD || !CAD.sug) return;
    var S = CAD.sug, Gn = G();
    var linha = function(tipo, g, i, lista, vazio){ return '<tr><td>' + esc(g.c) + '</td><td>' + esc(g.d) + '</td><td>' + sel(lista, g.k, 'aria-label="Classificação de ' + esc(g.c) + '" onchange="cadClassif(\'' + tipo + '\',' + i + ',this.value)"', vazio) + '</td></tr>'; };
    var gMap = {}; S.grupos.forEach(function(g){ gMap[g.c] = g.k; });
    el.innerHTML = '<h4>4 · Confira a classificação</h4>' +
      '<p class="adm-note">Sugerida pelo nome das contas. Cada grupo vira uma linha da DRE dentro da categoria escolhida; o que ficar “fora da DRE” não entra no resultado (ex.: apuração). Conta nova que aparecer depois entra sozinha no grupo de cima.</p>' +
      '<div class="adm-scroll"><table class="adm-t"><thead><tr><th>Conta</th><th>Grupo do resultado</th><th>Na DRE</th></tr></thead><tbody>' +
      S.dre.map(function(g, i){ return linha('dre', g, i, Gn.CATS, '— fora da DRE —'); }).join('') + '</tbody></table></div>' +
      '<div class="adm-scroll" style="max-height:22vh"><table class="adm-t"><thead><tr><th>Conta</th><th>Grupo patrimonial</th><th>No balanço</th></tr></thead><tbody>' +
      S.grupos.map(function(g, i){ return linha('grupos', g, i, Gn.GRUPOS, '— fora do balanço —'); }).join('') + '</tbody></table></div>' +
      '<div class="adm-scroll"><table class="adm-t"><thead><tr><th>Conta</th><th>Linha patrimonial</th><th>Linha do balanço</th></tr></thead><tbody>' +
      S.linhas.map(function(g, i){ var gr = gMap[g.c.split('.').slice(0, 2).join('.')] || ''; return linha('linhas', g, i, Gn.LINHAS.filter(function(l){ return !gr || l[2] === gr; }), '— “outros” do grupo —'); }).join('') + '</tbody></table></div>' +
      '<div id="cadConf" class="adm-note"></div>';
    conferir();
  }
  function cadClassif(tipo, i, v){ if (!CAD || !CAD.sug) return; CAD.sug[tipo][i].k = v; if (tipo === 'grupos') renderClass(); else conferir(); }
  /* conferência com o balancete importado: resultado pelas contas classificadas × todas as de resultado; ativo × passivo + PL */
  function conferir(){
    var el = $('cadConf'); if (!el) return;
    if (!CAD.cm){ el.textContent = 'Sem balancete com saldos: a conferência dos totais aparece quando você selecionar o balancete.'; return; }
    var cm = CAD.cm, cods = Object.keys(cm).filter(function(c){ return /^\d+(\.\d+)*$/.test(c); });
    var folha = function(c){ return !cods.some(function(o){ return o !== c && o.indexOf(c + '.') === 0; }); };
    var folhas = cods.filter(folha);
    var soma = function(pref, campo){ return folhas.filter(function(c){ return c === pref || c.indexOf(pref + '.') === 0; }).reduce(function(t, c){ return t + (campo === 'f' ? cm[c].f : cm[c].d - cm[c].c); }, 0); };
    var S = CAD.sug, res = 0, rec = 0;
    S.dre.forEach(function(g){ if (!g.k) return; var v = soma(g.c, 'm'); res -= v; if (g.k === 'rb') rec -= v; });
    var digs = {}; S.dre.forEach(function(g){ if (g.k) digs[g.c.charAt(0)] = 1; });
    var resTodas = -folhas.filter(function(c){ return digs[c.charAt(0)]; }).reduce(function(t, c){ return t + cm[c].d - cm[c].c; }, 0);
    var at = 0, pt = 0; S.grupos.forEach(function(g){ if (!g.k) return; var v = soma(g.c, 'f'); if (g.k === 'ac' || g.k === 'anc') at += v; else pt -= v; });
    var okR = Math.abs(res - resTodas) < 1, okB = Math.abs(at - pt) < 1 || Math.abs(at - pt - resTodas) < 1;
    el.innerHTML = 'Receita bruta classificada: <b>' + fmt(rec) + '</b> · Resultado pelas contas classificadas: <b>' + fmt(res) + '</b> ' +
      (okR ? '<span style="color:var(--green2)">✓ igual ao resultado do balancete</span>' : '<span style="color:var(--red2)">≠ resultado do balancete (' + fmt(resTodas) + '): há grupo de resultado fora da DRE</span>') +
      '<br>Ativo: <b>' + fmt(at) + '</b> · Passivo + PL: <b>' + fmt(pt) + '</b> ' + (okB ? '<span style="color:var(--green2)">✓ fecha' + (Math.abs(at - pt) < 1 ? '' : ' com o resultado do período') + '</span>' : '<span style="color:var(--red2)">não fecha: confira os grupos patrimoniais</span>');
  }
  async function cadSalvar(){
    if (!CAD) return;
    var titulo = $('cadNome').value.trim(), fantasia = $('cadFant').value.trim(), curto = $('cadCurto').value.trim() || fantasia || titulo, id = CAD.editando || $('cadId').value.trim().toLowerCase();
    var cnpj = $('cadCnpj').value.trim(), regime = $('cadRegime').value, cidade = $('cadSub').value.trim();
    if (!titulo){ cadMsg('Informe a razão social da empresa.', 'err'); return; }
    if (cnpj && !cnpjValido(cnpj)){ cadMsg('CNPJ inválido: confira os números.', 'err'); $('cadCnpj').focus(); return; }
    if (!CAD.sug || !CAD.sug.dre.length){ cadMsg('Selecione o plano de contas ou o balancete para classificar os grupos.', 'err'); return; }
    var la = lerAssin(); if (la.erro){ cadMsg(la.erro, 'err'); $(la.campo).focus(); return; }
    if (!CAD.editando && HubEmpresa.lista[id]){ cadMsg('Já existe uma empresa com o identificador "' + id + '".', 'err'); return; }
    var cfg = { id: id, titulo: titulo, curto: curto, fantasia: fantasia, cnpj: cnpj, regime: regime, cidade: cidade,
      sub: [cnpj ? 'CNPJ ' + cnpj : '', cidade].filter(Boolean).join(' · '), logo: CAD.logo || '', logoSeloClaro: !!CAD.logoSeloClaro,
      nivel: CAD.sug.nivel, dre: CAD.sug.dre, grupos: CAD.sug.grupos, linhas: CAD.sug.linhas };
    var b = $('cadSalvar'); b.disabled = true; cadMsg('Salvando no Firebase…');
    try {
      cfg = await HubAuth.cadastrarEmpresa(cfg);
      var dc = { razao: titulo, fantasia: fantasia, cnpj: cnpj, cidade: cidade, regime: regime, assin: la.assin, savedAt: new Date().toISOString() };
      try { await HubAuth.gravarCadastroEmp(id, dc); if (la.assin && la.assin.aud && la.assin.aud.razao) AUD_PADRAO = la.assin.aud; if (HubEmpresa.id === id) aplicarDados(dc); } catch (e) { console.warn('assinaturas não salvas', e); }
      HubEmpresa.gravarEm(id, 'hubEmpCfg', JSON.stringify(cfg));
      var pend = '';
      if (CAD.cm){ HubEmpresa.gravarEm(id, 'hubImportPendente', JSON.stringify({ mes: +$('cadMes').value, cm: CAD.cm, arquivo: CAD.cmArq })); pend = ' O balancete de ' + MF[+$('cadMes').value] + ' será importado ao abrir a empresa.'; }
      $('cadMsg').innerHTML = '✓ ' + esc(titulo) + (CAD.editando ? ' atualizada.' : ' cadastrada.') + pend + ' Para liberar a empresa a um cliente, marque-a em Empresas › Usuários e acessos. ' +
        (HubEmpresa.id === id ? '<button class="fs adm-pri" type="button" onclick="location.reload()">Recarregar</button>' : '<button class="fs adm-pri" type="button" onclick="HubEmpresa.trocar(\'' + id + '\')">Abrir a empresa agora</button>');
      $('cadMsg').style.color = 'var(--green2)';
      CAD.editando = id; $('cadId').disabled = true; cadListar();
    } catch (e){ cadMsg('⚠︎ ' + (e.code === 'permission-denied' ? 'o seu acesso não permite cadastrar empresas' : e.message), 'err'); }
    b.disabled = false;
  }
  /* ao abrir a empresa recém-cadastrada: importa o balancete que veio no cadastro (DRE, balanço e Book) */
  function importarPendente(){
    var raw = null; try { raw = localStorage.getItem('hubImportPendente'); } catch (e) {}
    if (!raw || !window.IS_ADMIN) return;
    try { localStorage.removeItem('hubImportPendente'); } catch (e) {}
    var p = null; try { p = JSON.parse(raw); } catch (e) { return; }
    if (!p || !p.cm || !(p.mes >= 0)) return;
    var st = $('impStatus');
    try {
      var conf = conferirSaldos(p.cm);
      if (conf.modo === 'mov' && !BALHIST[p.mes - 1]){ if (st){ st.innerHTML = '⚠︎ O balancete do cadastro traz só o movimento do mês, sem saldo anterior: importe o balancete com Saldo anterior e Saldo atual.'; st.style.color = 'var(--red2)'; } }
      else {
        var inc = doImport(p.mes, p.cm, conf.modo === 'mov');
        if (st){ st.innerHTML = '✓ Balancete de ' + MF[p.mes] + '/' + DRE_ANO + ' do cadastro (' + esc(p.arquivo || '') + ') importado: DRE, balanço e Book de conciliação atualizados.' + (window.msgContasNovas ? msgContasNovas(inc, BALHIST[p.mes]) : ''); st.style.color = 'var(--green2)'; basePosImport(st); }
      }
      var nav = document.getElementById('impNav'); if (nav && window.setPage) setPage('imp', nav);
    } catch (e){ if (st){ st.textContent = '⚠︎ Não consegui importar o balancete do cadastro: ' + e.message; st.style.color = 'var(--red2)'; } }
  }

  Object.assign(window, { HUB_TELAS: TELAS, aplicarTelas: aplicarTelas, protegerNavegacao: protegerNavegacao, checksTelas: checksTelas, rotTelas: rotTelas,
    admTelasAbrir: admTelasAbrir, admTelasMudou: admTelasMudou, telasDoForm: telasDoForm,
    empTab: empTab, abrirCadastro: abrirCadastro, fecharCadastro: fecharCadastro, cadIdAuto: cadIdAuto, cadCnpjMasc: cadCnpjMasc, cadLogo: cadLogo, mostrarLogo: mostrarLogo,
    abrirDados: abrirDados, salvarDados: salvarDados, cadCpfMasc: cadCpfMasc, carregarDadosEmp: carregarDadosEmp, cadPlano: cadPlano, cadSugerir: cadSugerir, cadClassif: cadClassif, cadSalvar: cadSalvar, importarPendente: importarPendente });
  Object.defineProperty(window, 'CAD', { get: function(){ return CAD; }, configurable: true });
})();

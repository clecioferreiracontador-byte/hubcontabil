/* Base local do Hub Contábil (IndexedDB do navegador, nada é publicado).
   Guarda os lançamentos do razão importados no Book de conciliação; o dashboard usa a mesma base
   para abrir os lançamentos das linhas da DRE.
   lanc2 (v2): um registro por conta e mês {conta, mes, L:[{id, data, hist, doc, cp, fil, cc, pj, deb, cred}]} — gravar e ler
         o razão grande (500 mil+ lançamentos no mês) fica dezenas de vezes mais rápido que um registro por lançamento.
   lanc (v1, antigo): um registro por lançamento; só é lido para os meses ainda não regravados no formato novo.
   As funções devolvem sempre {id, conta, mes, data, hist, doc, cp, fil, cc, pj, deb, cred}, nos dois formatos.
   meta: 'razao' -> {agg:{mes:{conta:{d,c,n}}}, saldoAnt:{mes:{conta:valor}}, desc:{conta:descr}, arquivos:[...]}
         'balancete:aaaa-mm' -> {contas:{conta:{desc,sa,d,c,sf}}, book:{conta:{obs,status,dif,ref}}, origem} */
(function(){
  const NOME = 'audicon-hub' + ((window.HubEmpresa && HubEmpresa.sufixo) || ''), VER = 2;   // um banco por empresa
  let dbp = null;
  function db(){
    if (dbp) return dbp;
    dbp = new Promise((ok, err) => {
      const rq = indexedDB.open(NOME, VER);
      rq.onupgradeneeded = () => {
        const d = rq.result;
        if (!d.objectStoreNames.contains('lanc')){
          const s = d.createObjectStore('lanc', { keyPath: 'id', autoIncrement: true });
          s.createIndex('mes', 'mes'); s.createIndex('conta', 'conta');
        }
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta');
        if (!d.objectStoreNames.contains('lanc2')) d.createObjectStore('lanc2', { keyPath: ['conta', 'mes'] }).createIndex('mes', 'mes');
      };
      // outra aba com a versão antiga aberta: fecha a conexão dela para a atualização do banco não travar
      rq.onsuccess = () => { rq.result.onversionchange = () => { rq.result.close(); dbp = null; }; ok(rq.result); };
      rq.onerror = () => err(rq.error);
    });
    return dbp;
  }
  const req = r => new Promise((ok, err) => { r.onsuccess = () => ok(r.result); r.onerror = () => err(r.error); });
  const fim = t => new Promise((ok, err) => { t.oncomplete = () => ok(); t.onerror = () => err(t.error); t.onabort = () => err(t.error); });
  async function getMeta(k){ const d = await db(); return req(d.transaction('meta').objectStore('meta').get(k)); }
  async function setMeta(k, v){ const d = await db(); const t = d.transaction('meta', 'readwrite'); t.objectStore('meta').put(v, k); await fim(t); avisarBal(k); }
  async function delMeta(k){ const d = await db(); const t = d.transaction('meta', 'readwrite'); t.objectStore('meta').delete(k); await fim(t); avisarBal(k); }
  /* Balancete novo (importado no Book, completado pelo razão ou removido): avisa as outras telas pelo localStorage
     (evento "storage", que chega aos painéis do Hub abertos em segundo plano e a outras abas). Cada painel da
     Conciliação recarrega e passa a usar o balancete novo; quem quiser tratar sem recarregar registra
     HubDB.aoMudarBalancete(fn). */
  const KB = 'aud-hub-balancete-ver';
  function avisarBal(k){
    if (String(k).indexOf('balancete:') !== 0) return;
    try { localStorage.setItem(KB, JSON.stringify({ mes: String(k).slice(10), t: Date.now() })); } catch(e){}
  }
  const ouvintes = [];
  function aoMudarBalancete(fn){ if (typeof fn === 'function') ouvintes.push(fn); }
  window.addEventListener('storage', e => {
    if (e.key !== KB || !e.newValue || e.newValue === e.oldValue) return;
    let x = {}; try { x = JSON.parse(e.newValue) || {}; } catch(er){}
    if (ouvintes.length){ ouvintes.forEach(fn => { try { fn(x.mes); } catch(er){} }); return; }
    if (!/\/conciliacao\//.test(location.pathname)) return;   // o painel principal do Hub não recarrega
    // várias gravações seguidas (balancete + meses completados pelo razão) viram uma recarga só;
    // trava de segurança: no máximo 3 recargas em 20 s por painel
    clearTimeout(window.__recargaBal);
    window.__recargaBal = setTimeout(() => {
      const kr = 'recarga-bal:' + location.pathname + location.search, agora = Date.now(); let r = [];
      try { r = JSON.parse(sessionStorage.getItem(kr) || '[]').filter(t => agora - t < 20000); } catch(er){}
      if (r.length >= 3) return;
      r.push(agora); try { sessionStorage.setItem(kr, JSON.stringify(r)); } catch(er){}
      location.reload();
    }, 600);
  });
  async function metaKeys(){ const d = await db(); return req(d.transaction('meta').objectStore('meta').getAllKeys()); }
  // formato antigo (v1) ainda tem lançamentos? (lido uma vez por página; some quando o último mês antigo é regravado)
  let temV1 = null;
  async function antigo(){ if (temV1 === null){ const d = await db(); temV1 = (await req(d.transaction('lanc').objectStore('lanc').count())) > 0; } return temV1; }
  const VAZIO = { cc: 1, pj: 1, fil: 1, cp: 1, doc: 1 };
  function enxuto(l, id){ const o = { id }; for (const k in l){ if (k === 'conta' || k === 'mes' || k === 'id') continue; const v = l[k]; if (VAZIO[k] && (v === '' || v == null)) continue; o[k] = v; } return o; }
  function abrir(rec){ return rec.L.map(x => Object.assign({ conta: rec.conta, mes: rec.mes, doc: '', cp: '', fil: '', cc: '', pj: '' }, x)); }
  // apaga do formato antigo os lançamentos do mês (só das contas informadas, se houver). O mês inteiro sai por faixa de
  // ids (cada importação antiga gravou ids seguidos), o que leva segundos em vez de minutos no razão de 500 mil linhas.
  async function apagarV1(d, m, soContas){
    const t = d.transaction('lanc', 'readwrite'), st = t.objectStore('lanc'), ix = st.index('mes');
    if (soContas){
      ix.openCursor(IDBKeyRange.only(m)).onsuccess = e => { const c = e.target.result; if (!c) return; if (soContas.has(c.value.conta)) c.delete(); c.continue(); };
      return fim(t);
    }
    const ks = await req(ix.getAllKeys(IDBKeyRange.only(m)));
    if (ks.length){
      ks.sort((a, b) => a - b);
      let ini = ks[0];
      for (let i = 1; i <= ks.length; i++){
        if (i < ks.length && ks[i] === ks[i - 1] + 1) continue;
        st.delete(IDBKeyRange.bound(ini, ks[i - 1]));   // ids seguidos, todos deste mês: sai em bloco
        if (i < ks.length) ini = ks[i];
      }
    }
    return fim(t);
  }
  // substitui os lançamentos dos meses/contas presentes no arquivo e grava os novos
  async function gravarRazao(linhas, saldoAnt, desc, arquivo){
    const d = await db();
    const meses = [...new Set(linhas.map(l => l.mes))], contas = new Set(linhas.map(l => l.conta));
    // formato antigo: apaga só se ainda houver lançamentos antigos nesses meses
    if (await antigo()){
      const ag = ((await getMeta('razao')) || {}).agg || {};
      for (const m of meses) await apagarV1(d, m, Object.keys(ag[m] || {}).every(c => contas.has(c)) ? null : contas);
      temV1 = null;
    }
    // um registro por conta e mês (put substitui o que havia); ids crescentes guardam a ordem do arquivo
    const grupos = new Map(); let id = Date.now() * 1000;
    linhas.forEach(l => { const k = l.conta + '|' + l.mes; let g = grupos.get(k); if (!g) grupos.set(k, g = { conta: l.conta, mes: l.mes, L: [] }); g.L.push(enxuto(l, id++)); });
    const t = d.transaction('lanc2', 'readwrite'), st = t.objectStore('lanc2');
    meses.forEach(m => contas.forEach(c => { if (!grupos.has(c + '|' + m)) st.delete([c, m]); }));
    grupos.forEach(g => st.put(g)); await fim(t);
    const info = (await getMeta('razao')) || { agg: {}, saldoAnt: {}, desc: {}, arquivos: [] };
    meses.forEach(m => { info.agg[m] = info.agg[m] || {}; contas.forEach(c => { delete info.agg[m][c]; }); });
    linhas.forEach(l => { const a = (info.agg[l.mes][l.conta] = info.agg[l.mes][l.conta] || { d: 0, c: 0, n: 0 }); a.d += l.deb; a.c += l.cred; a.n++; });
    Object.keys(saldoAnt || {}).forEach(m => { info.saldoAnt[m] = Object.assign(info.saldoAnt[m] || {}, saldoAnt[m]); });
    Object.assign(info.desc, desc || {});
    info.arquivos = info.arquivos.filter(a => a.nome !== arquivo).concat([{ nome: arquivo, meses, contas: contas.size, linhas: linhas.length, em: new Date().toISOString() }]);
    await setMeta('razao', info);
    const novas = await completarComRazao(meses, info);
    return { meses, contas: contas.size, linhas: linhas.length, novas };
  }
  // Conta que aparece no razão do mês mas não existe no balancete guardado do mesmo mês (conta criada depois
  // do fechamento anterior): entra no balancete com saldo anterior = saldo final do mês anterior (ou o "Saldo
  // anterior" do razão), débito/crédito do razão e saldo final calculado. As contas-mãe que já estão no
  // balancete recebem o mesmo valor, para os totais baterem. As contas criadas assim ficam marcadas
  // (auto: 'razao') e são refeitas a cada importação; um balancete importado depois substitui tudo.
  const r2 = v => Math.round((+v || 0) * 100) / 100;
  const mesAnt = m => { const [y, mm] = m.split('-').map(Number); const d = new Date(y, mm - 2, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  const ehFolha = c => /^\d(\.\d+){3,}$/.test(c);
  async function completarComRazao(meses, info){
    info = info || await getMeta('razao');
    const novas = {};
    if (!info || !info.agg) return novas;
    for (const m of meses || Object.keys(info.agg)){
      const agg = info.agg[m] || {};
      const bal = await getMeta('balancete:' + m); if (!bal || !bal.contas) continue;
      const C = bal.contas, maes = c => Object.keys(C).filter(k => !C[k].auto && c.indexOf(k + '.') === 0);
      const mexe = (c, x, s) => maes(c).forEach(k => { ['sa', 'd', 'c', 'sf'].forEach(f => { C[k][f] = r2((+C[k][f] || 0) + s * x[f]); }); });
      // desfaz as contas criadas numa importação anterior do razão
      const tinha = Object.keys(C).filter(c => C[c].auto === 'razao');
      tinha.forEach(c => { mexe(c, C[c], -1); delete C[c]; });
      const ant = await getMeta('balancete:' + mesAnt(m)), sa0 = (info.saldoAnt && info.saldoAnt[m]) || {};
      const lista = Object.keys(agg).filter(c => ehFolha(c) && !C[c] && !Object.keys(C).some(k => k.indexOf(c + '.') === 0));
      lista.forEach(c => {
        const a = agg[c], sa = ant && ant.contas && ant.contas[c] ? +ant.contas[c].sf || 0 : (+sa0[c] || 0);
        const x = { desc: (info.desc && info.desc[c]) || (ant && ant.contas && ant.contas[c] && ant.contas[c].desc) || '', sa: r2(sa), d: r2(a.d), c: r2(a.c), sf: r2(sa + a.d - a.c), auto: 'razao' };
        C[c] = x; mexe(c, x, 1);
      });
      if (lista.length) novas[m] = lista;
      if (lista.length || tinha.length){ if (lista.length) bal.contasNovas = lista; else delete bal.contasNovas; await setMeta('balancete:' + m, bal); }
    }
    return novas;
  }
  const ordem = (a, b) => a.data.localeCompare(b.data) || a.conta.localeCompare(b.conta) || (a.id - b.id);
  async function lancamentos(meses, filtro){
    const d = await db(), v1 = await antigo(), out = [];
    const t = d.transaction(v1 ? ['lanc2', 'lanc'] : ['lanc2']), ix2 = t.objectStore('lanc2').index('mes'), ix1 = v1 ? t.objectStore('lanc').index('mes') : null;
    for (const m of meses){
      (await req(ix2.getAll(IDBKeyRange.only(m)))).forEach(rec => abrir(rec).forEach(l => { if (!filtro || filtro(l)) out.push(l); }));
      if (ix1) (await req(ix1.getAll(IDBKeyRange.only(m)))).forEach(l => { if (!filtro || filtro(l)) out.push(l); });
    }
    return out.sort(ordem);
  }
  // lançamentos de uma conta: lê só os registros conta+mês pedidos (sem meses: o ano todo da conta)
  async function lancamentosConta(conta, meses){
    const d = await db(), v1 = await antigo();
    const t = d.transaction(v1 ? ['lanc2', 'lanc'] : ['lanc2']), st = t.objectStore('lanc2'); let out = [];
    if (meses) for (const m of meses){ const rec = await req(st.get([conta, m])); if (rec) out = out.concat(abrir(rec)); }
    else (await req(st.getAll(IDBKeyRange.bound([conta, ''], [conta, '\uffff'])))).forEach(rec => { out = out.concat(abrir(rec)); });
    if (v1) (await req(t.objectStore('lanc').index('conta').getAll(IDBKeyRange.only(conta)))).forEach(l => { if (!meses || meses.includes(l.mes)) out.push(l); });
    return out.sort((a, b) => a.data.localeCompare(b.data) || (a.id - b.id));
  }
  // remove do razão os lançamentos dos meses informados (e os arquivos que ficarem sem mês)
  async function removerRazaoMeses(meses){
    const d = await db(); const t = d.transaction(['lanc', 'lanc2'], 'readwrite');
    [t.objectStore('lanc').index('mes'), t.objectStore('lanc2').index('mes')].forEach(ix => meses.forEach(m => { ix.openCursor(IDBKeyRange.only(m)).onsuccess = e => { const c = e.target.result; if (!c) return; c.delete(); c.continue(); }; }));
    await fim(t); temV1 = null;
    const info = await getMeta('razao'); if (!info) return;
    meses.forEach(m => { delete info.agg[m]; delete info.saldoAnt[m]; });
    info.arquivos = (info.arquivos || []).map(a => Object.assign({}, a, { meses: (a.meses || []).filter(m => !meses.includes(m)) })).filter(a => a.meses.length);
    if (!Object.keys(info.agg).length) await delMeta('razao'); else await setMeta('razao', info);
    await completarComRazao(meses, info);   // tira dos balancetes as contas que só existiam nesse razão
  }
  async function limparRazao(){ const d = await db(); const t = d.transaction(['lanc', 'lanc2'], 'readwrite'); t.objectStore('lanc').clear(); t.objectStore('lanc2').clear(); await fim(t); temV1 = false; const info = await getMeta('razao'); await delMeta('razao'); if (info) await completarComRazao(Object.keys(info.agg || {}), { agg: {} }); }
  window.HubDB = { getMeta, setMeta, delMeta, metaKeys, aoMudarBalancete, gravarRazao, completarComRazao, lancamentos, lancamentosConta, limparRazao, removerRazaoMeses };
})();

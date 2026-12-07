/* Base local do Hub Contábil (IndexedDB do navegador, nada é publicado).
   Guarda os lançamentos do razão importados no Book de conciliação; o dashboard usa a mesma base
   para abrir os lançamentos das linhas da DRE.
   lanc: {conta, mes:'aaaa-mm', data:'aaaa-mm-dd', hist, doc, cp, fil, deb, cred}
   meta: 'razao' -> {agg:{mes:{conta:{d,c,n}}}, saldoAnt:{mes:{conta:valor}}, desc:{conta:descr}, arquivos:[...]}
         'balancete:aaaa-mm' -> {contas:{conta:{desc,sa,d,c,sf}}, book:{conta:{obs,status,dif,ref}}, origem} */
(function(){
  const NOME = 'audicon-hub' + ((window.HubEmpresa && HubEmpresa.sufixo) || ''), VER = 1;   // um banco por empresa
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
      };
      rq.onsuccess = () => ok(rq.result);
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
  // substitui os lançamentos dos meses/contas presentes no arquivo e grava os novos
  async function gravarRazao(linhas, saldoAnt, desc, arquivo){
    const d = await db();
    const meses = [...new Set(linhas.map(l => l.mes))], contas = new Set(linhas.map(l => l.conta));
    let t = d.transaction('lanc', 'readwrite'); const st = t.objectStore('lanc'), ix = st.index('mes');
    meses.forEach(m => { ix.openCursor(IDBKeyRange.only(m)).onsuccess = e => { const c = e.target.result; if (!c) return; if (contas.has(c.value.conta)) c.delete(); c.continue(); }; });
    await fim(t);
    t = d.transaction('lanc', 'readwrite'); const st2 = t.objectStore('lanc'); linhas.forEach(l => st2.add(l)); await fim(t);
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
  async function lancamentos(meses, filtro){
    const d = await db(); const ix = d.transaction('lanc').objectStore('lanc').index('mes'); const out = [];
    for (const m of meses){ const arr = await req(ix.getAll(IDBKeyRange.only(m))); arr.forEach(l => { if (!filtro || filtro(l)) out.push(l); }); }
    return out.sort((a, b) => a.data.localeCompare(b.data) || a.conta.localeCompare(b.conta) || (a.id - b.id));
  }
  // lançamentos de uma conta (usa o índice por conta: bem mais rápido que ler o mês inteiro)
  async function lancamentosConta(conta, meses){
    const d = await db(); const arr = await req(d.transaction('lanc').objectStore('lanc').index('conta').getAll(IDBKeyRange.only(conta)));
    return arr.filter(l => !meses || meses.includes(l.mes)).sort((a, b) => a.data.localeCompare(b.data) || (a.id - b.id));
  }
  // remove do razão os lançamentos dos meses informados (e os arquivos que ficarem sem mês)
  async function removerRazaoMeses(meses){
    const d = await db(); const t = d.transaction('lanc', 'readwrite'); const ix = t.objectStore('lanc').index('mes');
    meses.forEach(m => { ix.openCursor(IDBKeyRange.only(m)).onsuccess = e => { const c = e.target.result; if (!c) return; c.delete(); c.continue(); }; });
    await fim(t);
    const info = await getMeta('razao'); if (!info) return;
    meses.forEach(m => { delete info.agg[m]; delete info.saldoAnt[m]; });
    info.arquivos = (info.arquivos || []).map(a => Object.assign({}, a, { meses: (a.meses || []).filter(m => !meses.includes(m)) })).filter(a => a.meses.length);
    if (!Object.keys(info.agg).length) await delMeta('razao'); else await setMeta('razao', info);
    await completarComRazao(meses, info);   // tira dos balancetes as contas que só existiam nesse razão
  }
  async function limparRazao(){ const d = await db(); const t = d.transaction('lanc', 'readwrite'); t.objectStore('lanc').clear(); await fim(t); const info = await getMeta('razao'); await delMeta('razao'); if (info) await completarComRazao(Object.keys(info.agg || {}), { agg: {} }); }
  window.HubDB = { getMeta, setMeta, delMeta, metaKeys, aoMudarBalancete, gravarRazao, completarComRazao, lancamentos, lancamentosConta, limparRazao, removerRazaoMeses };
})();

/* Empresa ativa do Hub Contábil (vários clientes no mesmo Hub).
   Carregar ANTES de qualquer outro script da página (index e telas de conciliação).
   - A empresa escolhida fica na aba (sessionStorage) e a última usada fica no navegador.
   - NHD Foods é a empresa original: seus dados continuam nas chaves e coleções de sempre.
   - Para as outras empresas, toda chave do localStorage ganha o prefixo "emp:<id>:", e o banco local
     (HubDB) e as coleções do Firebase ficam separados por empresa: uma empresa nunca lê dado da outra. */
(function(){
  var EMPRESAS = {
    nhd:    { id: 'nhd',    nome: 'NHD Foods',        curto: 'NHD',    sub: 'Belive' },
    landix: { id: 'landix', nome: 'Landix Sistemas',  curto: 'Landix', sub: 'Landix Sistemas S/A' },
    centerfrio: { id: 'centerfrio', nome: 'Centerfrio', curto: 'Centerfrio', sub: 'Centerfrio Distribuição e Logística' }
  };
  var K_ABA = 'hubEmpresa', K_ULT = 'hubEmpresaUlt', K_CAD = 'hubEmpresasCad';
  var FIXAS = Object.keys(EMPRESAS);
  /* Empresas cadastradas pelo próprio Hub (Admin › Nova empresa): ficam no Firebase e, neste navegador, na
     chave global "hubEmpresasCad" ({id: {id, nome, curto, sub}}). A configuração (DRE, balanço, logo) de cada
     uma é montada por empresas/generica.js. O hub-auth.js atualiza esta lista depois do login. */
  var get00 = window.Storage && Storage.prototype.getItem;
  function cadastradas(){ try { return JSON.parse(get00.call(window.localStorage, K_CAD) || '{}') || {}; } catch (e) { return {}; } }
  (function(){ var c = cadastradas(); Object.keys(c).forEach(function(id){ var e = c[id];
    if (!e || FIXAS.indexOf(id) >= 0 || !/^[a-z0-9-]{2,30}$/.test(id)) return;
    EMPRESAS[id] = { id: id, nome: e.nome || id, curto: e.curto || e.nome || id, sub: e.sub || '', dinamica: true }; }); })();
  /* Demonstração comercial (?demo no endereço): empresa fictícia, dados fictícios de demo/dados e nada no
     Firebase. Fica isolada das empresas reais: chaves "emp:demo:..." e banco local próprio, e não muda a
     última empresa usada no navegador. */
  var DEMO = /[?&]demo(=|&|$)/.test(location.search);
  if (DEMO) EMPRESAS = { demo: { id: 'demo', nome: 'Sabor do Campo', curto: 'Sabor do Campo', sub: 'Sabor do Campo Alimentos Ltda' } };
  var ls = null; try { ls = window.localStorage; } catch (e) {}
  var proto = window.Storage && Storage.prototype;
  var get0 = proto && proto.getItem, set0 = proto && proto.setItem, del0 = proto && proto.removeItem;
  function ler(){
    var id = null;
    try { id = sessionStorage.getItem(K_ABA); } catch (e) {}
    if (DEMO) return 'demo';
    if (!id && ls) try { id = get0.call(ls, K_ULT); } catch (e) {}
    return EMPRESAS[id] ? id : 'nhd';
  }
  var atual = ler();
  var PREF = atual === 'nhd' ? '' : 'emp:' + atual + ':';
  // chaves que valem para o Hub inteiro (não são dado de empresa)
  var GLOBAL = /^(hubEmpresa|firebase|hubTema$|hubSbRecolhido$|hubSbMini$|nhdGhToken$|nhdFullVals$|nhdSkpiCollapsed$)/;
  if (PREF && proto && ls){
    var k = function(st, key){ key = String(key); return st === ls && !GLOBAL.test(key) ? PREF + key : key; };
    proto.getItem = function(key){ return get0.call(this, k(this, key)); };
    proto.setItem = function(key, v){ return set0.call(this, k(this, key), v); };
    proto.removeItem = function(key){ return del0.call(this, k(this, key)); };
    // avisos de outra tela (evento "storage"): só os desta empresa, já com a chave sem o prefixo
    var add0 = window.addEventListener;
    window.addEventListener = function(tipo, fn, op){
      if (tipo === 'storage' && typeof fn === 'function'){
        var f = fn;
        fn = function(e){
          if (e.storageArea !== ls || !e.key || GLOBAL.test(e.key)) return f.call(this, e);
          if (e.key.indexOf(PREF) !== 0) return;
          return f.call(this, { key: e.key.slice(PREF.length), newValue: e.newValue, oldValue: e.oldValue, storageArea: e.storageArea, url: e.url });
        };
      }
      return add0.call(this, tipo, fn, op);
    };
  }
  window.HubEmpresa = {
    lista: EMPRESAS,
    demo: DEMO,
    get id(){ return atual; },
    get info(){ return EMPRESAS[atual]; },
    /* sufixo para nomes de banco/coleção: '' na NHD */
    get sufixo(){ return atual === 'nhd' ? '' : '-' + atual; },
    /* chave do localStorage como fica gravada (para comparar com StorageEvent.key) */
    chave: function(key){ return PREF && !GLOBAL.test(key) ? PREF + key : key; },
    trocar: function(id){
      if (!EMPRESAS[id]) return;
      try { sessionStorage.setItem(K_ABA, id); } catch (e) {}
      try { if (ls) set0.call(ls, K_ULT, id); } catch (e) {}
      var top = window.top || window;
      top.location.reload();
    },
    fixas: FIXAS,
    /* lista das empresas cadastradas pelo Hub: grava no navegador e diz se mudou (aí a página recarrega) */
    registrar: function(cad){
      var novo = {}; Object.keys(cad || {}).forEach(function(id){ var e = cad[id]; if (!e || FIXAS.indexOf(id) >= 0 || !/^[a-z0-9-]{2,30}$/.test(id)) return;
        novo[id] = { id: id, nome: e.nome || id, curto: e.curto || e.nome || id, sub: e.sub || '' }; });
      if (!DEMO) Object.keys(novo).forEach(function(id){ EMPRESAS[id] = Object.assign({ dinamica: true }, novo[id]); });
      var antes = JSON.stringify(cadastradas()), depois = JSON.stringify(novo);
      if (antes === depois) return false;
      try { if (ls) set0.call(ls, K_CAD, depois); } catch (e) {}
      return true;
    },
    /* grava uma chave do localStorage já no espaço de outra empresa (ex.: a empresa acabada de cadastrar) */
    gravarEm: function(id, key, v){ if (!ls) return; set0.call(ls, id === 'nhd' ? key : 'emp:' + id + ':' + key, v); },
    /* apaga estas chaves em todas as empresas (ao sair do Hub) */
    apagarTodas: function(chaves){
      if (!ls) return;
      Object.keys(EMPRESAS).forEach(function(e){ chaves.forEach(function(c){ try { del0.call(ls, e === 'nhd' ? c : 'emp:' + e + ':' + c); } catch (x) {} }); });
    },
    fixar: function(id){
      if (DEMO) return;
      try { sessionStorage.setItem(K_ABA, id); } catch (e) {}
      try { if (ls) set0.call(ls, K_ULT, id); } catch (e) {}
    }
  };
  HubEmpresa.fixar(atual);
})();

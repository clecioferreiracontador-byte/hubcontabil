/* Acesso ao Hub Contábil (NHD Foods, Landix e demais empresas da Audicon) — login por e-mail e senha no Firebase.
   Os dados do painel (base da DRE/balanço/LALUR, agenda e mapa de vendas) ficam no Firestore,
   coleção "dados", e só abrem para quem está na coleção "acessos" (documento = e-mail em minúsculas,
   campos papel: 'admin' | 'cliente' e nome). As regras do Firestore garantem isso no servidor:
   este arquivo só desenha a tela e chama o Firebase.
   Fluxo: entrar → e-mail confirmado? → está em "acessos"? → libera o painel (window.__hubPronto). */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendEmailVerification, sendPasswordResetEmail, signOut } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, doc, getDoc, setDoc, deleteDoc, collection, getDocs, serverTimestamp, deleteField, query, where, onSnapshot }
  from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyBJPNkF8_kvwlem6-niVzOT6PHM3DjsWcg',
  authDomain: 'hub-contabil-21f89.firebaseapp.com',
  projectId: 'hub-contabil-21f89',
  storageBucket: 'hub-contabil-21f89.firebasestorage.app',
  messagingSenderId: '567470064809',
  appId: '1:567470064809:web:9ccd8e30277014d3e815b8'
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
auth.languageCode = 'pt-BR';
const db = getFirestore(app);

/* chaves deste navegador que guardam dados do painel (apagadas ao sair) */
const LS_DADOS = ['nhdDashBase', 'nhdAgendaDraft', 'nhdMapaDraft', 'nhdLalurParams'];
let USER = null, ACESSO = null, liberado = false;

/* ---------------- empresa ativa (empresa.js) ----------------
   NHD Foods continua nas coleções de sempre ("dados", "book"); as outras empresas ficam em
   empresas/<id>/dados e empresas/<id>/book. O acesso de cada pessoa lista as empresas que ela vê
   (campo "empresas"; sem o campo = só NHD). Admin vê todas. */
const EMP = (window.HubEmpresa && HubEmpresa.id) || 'nhd';
const todasEmp = () => Object.keys((window.HubEmpresa && HubEmpresa.lista) || { nhd: 1 });
const col = nome => EMP === 'nhd' ? [nome] : ['empresas', EMP, nome];
const empresasDe = a => !a ? [] : a.papel === 'admin' ? todasEmp()
  : (Array.isArray(a.empresas) && a.empresas.length ? a.empresas.filter(e => todasEmp().includes(e)) : ['nhd']);
/* Telas do Hub que o cliente vê (campo "telas" do acesso; sem o campo = todas). Só esconde as telas no painel:
   a base publicada é uma só para a empresa, então isto não é uma trava do banco. */
const telasDe = a => !a || a.papel === 'admin' || !Array.isArray(a.telas) ? null : a.telas.slice();

/* ---------------- empresas cadastradas pelo Hub (Área técnica › Nova empresa) ----------------
   empresas/_cadastro/dados/lista  → {empresas: {id: {id, nome, curto, sub, em}}}   (só admin lê e grava)
   empresas/<id>/dados/config      → configuração da empresa (empresas/generica.js)   (quem tem a empresa lê)
   Os dois vão no mesmo formato dos outros documentos de "dados" ({json, savedAt}) e as regras atuais do banco já
   cobrem os dois caminhos: não é preciso mudar nada no Firebase. */
const RESERVADAS = ['nhd', 'landix', 'centerfrio', 'demo', '_cadastro'];
async function lerDocEmp(emp, nome){
  const s = await getDoc(doc(db, 'empresas', emp, 'dados', nome));
  if (!s.exists()) return null;
  try { return JSON.parse(s.data().json); } catch (e) { return null; }
}
async function gravarDocEmp(emp, nome, obj){
  if (!ACESSO || ACESSO.papel !== 'admin') throw new Error('só o administrador cadastra empresas');
  const savedAt = (obj && obj.savedAt) || new Date().toISOString();
  await setDoc(doc(db, 'empresas', emp, 'dados', nome), { json: JSON.stringify(obj), savedAt, por: emailDe(USER), em: serverTimestamp() });
  return savedAt;
}
async function listarEmpresasCad(){ const l = await lerDocEmp('_cadastro', 'lista'); return (l && l.empresas) || {}; }
async function lerConfigEmpresa(id){ return lerDocEmp(id, 'config'); }
/* dados cadastrais editáveis de qualquer empresa (inclusive as personalizadas): razão social, fantasia, CNPJ, regime, cidade */
async function lerCadastroEmp(id){ return lerDocEmp(id, 'cadastro'); }
async function gravarCadastroEmp(id, d){ return gravarDocEmp(id, 'cadastro', d); }
async function cadastrarEmpresa(cfg){
  const id = String(cfg && cfg.id || '').trim();
  if (!/^[a-z0-9-]{2,30}$/.test(id)) throw new Error('identificador inválido (use letras minúsculas, números e hífen)');
  if (RESERVADAS.includes(id) || (window.HubEmpresa && HubEmpresa.fixas.includes(id))) throw new Error('o identificador "' + id + '" já é de outra empresa');
  if (!cfg.titulo) throw new Error('informe o nome da empresa');
  cfg.savedAt = new Date().toISOString();
  const json = JSON.stringify(cfg);
  if (json.length > 900000) throw new Error('a configuração ficou grande demais (' + Math.round(json.length / 1024) + ' KB): use um logo menor');
  await gravarDocEmp(id, 'config', cfg);
  const lista = await listarEmpresasCad();
  lista[id] = { id, nome: cfg.titulo, curto: cfg.curto || cfg.titulo, sub: cfg.sub || '', fantasia: cfg.fantasia || '', cnpj: cfg.cnpj || '', regime: cfg.regime || '', cidade: cfg.cidade || '', em: cfg.savedAt };
  await gravarDocEmp('_cadastro', 'lista', { empresas: lista, savedAt: cfg.savedAt });
  if (window.HubEmpresa) HubEmpresa.registrar(lista);
  return cfg;
}
/* depois do login: lista de empresas cadastradas e configuração da empresa ativa; true = recarregar a página */
async function sincronizarEmpresas(){
  if (!window.HubEmpresa || !HubEmpresa.registrar) return false;
  let cad = {};
  if (ACESSO.papel === 'admin'){ try { cad = await listarEmpresasCad(); } catch (e) { return false; } }
  else {
    const ids = (Array.isArray(ACESSO.empresas) ? ACESSO.empresas : []).filter(e => !HubEmpresa.fixas.includes(e) && /^[a-z0-9-]{2,30}$/.test(e));
    for (const id of ids){ try { const c = await lerConfigEmpresa(id); if (c) cad[id] = { id, nome: c.titulo, curto: c.curto, sub: c.sub }; } catch (e) {} }
  }
  if (HubEmpresa.registrar(cad)) return true;
  const info = HubEmpresa.info;
  if (info && info.dinamica){
    const c = await lerConfigEmpresa(info.id);
    let local = null; try { local = JSON.parse(localStorage.getItem('hubEmpCfg') || 'null'); } catch (e) {}
    if (c && (!local || local.savedAt !== c.savedAt)){ try { localStorage.setItem('hubEmpCfg', JSON.stringify(c)); } catch (e) {} return true; }
  }
  return false;
}

/* ---------------- dados ---------------- */
const emailDe = u => String((u && u.email) || '').toLowerCase();
async function lerDoc(nome){
  const s = await getDoc(doc(db, ...col('dados'), nome));
  if (!s.exists()) return null;
  const d = s.data();
  try { return JSON.parse(d.json); } catch (e) { throw new Error('o documento "' + nome + '" está corrompido'); }
}
async function gravarDoc(nome, obj){
  if (!ACESSO || ACESSO.papel !== 'admin') throw new Error('só o administrador publica');
  const savedAt = (obj && obj.savedAt) || new Date().toISOString();
  await setDoc(doc(db, ...col('dados'), nome), { json: JSON.stringify(obj), savedAt, por: emailDe(USER), em: serverTimestamp() });
  return savedAt;
}
async function listarAcessos(){
  const q = await getDocs(collection(db, 'acessos'));
  return q.docs.map(d => Object.assign({ email: d.id }, d.data())).sort((a, b) => (a.papel === b.papel ? a.email.localeCompare(b.email) : a.papel === 'admin' ? -1 : 1));
}
async function salvarAcesso(email, papel, nome, book, empresas, telas){
  email = String(email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('e-mail inválido');
  if (papel !== 'admin' && papel !== 'cliente') throw new Error('papel inválido');
  const d = { papel, nome: String(nome || '').trim(), book: !!book, por: emailDe(USER), em: serverTimestamp() };
  if (Array.isArray(empresas)){
    empresas = empresas.filter(e => todasEmp().includes(e));
    if (papel !== 'admin' && !empresas.length) throw new Error('marque pelo menos uma empresa');
    d.empresas = empresas;
  }
  // telas do cliente: lista = só estas; null = volta a ver todas; sem o argumento = não muda
  if (Array.isArray(telas)) d.telas = telas.map(String);
  else if (telas === null) d.telas = deleteField();
  await setDoc(doc(db, 'acessos', email), d, { merge: true });
}

/* ---------------- Book de conciliação (coleção "book", um documento por mês) ----------------
   O pacote do mês vai compactado (gzip + base64) para caber no limite de 1 MB do documento.
   Lê: admin ou quem tem book = true no acesso. Grava: só admin (regras do banco). */
async function gz(txt){
  const cs = new Blob([txt]).stream().pipeThrough(new CompressionStream('gzip'));
  const buf = new Uint8Array(await new Response(cs).arrayBuffer());
  let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return btoa(bin);
}
async function gunzip(b64){
  const bin = atob(b64), buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}
const podeBook = () => !!ACESSO && (ACESSO.papel === 'admin' || ACESSO.book === true);
async function gravarBook(mes, pac){
  if (!ACESSO || ACESSO.papel !== 'admin') throw new Error('só o administrador salva o Book');
  if (!/^\d{4}-\d{2}$/.test(mes)) throw new Error('mês inválido');
  const z = await gz(JSON.stringify(pac));
  if (z.length > 1000000) throw new Error('o Book de ' + mes + ' ficou grande demais para o Firebase (' + Math.round(z.length / 1024) + ' KB compactado; limite de ~1.000 KB)');
  await setDoc(doc(db, ...col('book'), mes), { gz: z, salvoEm: pac.salvoEm || new Date().toISOString(), por: emailDe(USER), em: serverTimestamp() });
  return Math.round(z.length / 1024);
}
/* todos os meses salvos: {aaaa-mm: pacote} (os documentos do razão, aaaa-mm_razN, ficam de fora) */
async function lerBooks(){
  const q = await getDocs(collection(db, ...col('book'))), out = {};
  for (const d of q.docs){ if (!/^\d{4}-\d{2}$/.test(d.id)) continue; try { out[d.id] = JSON.parse(await gunzip(d.data().gz)); } catch (e) { console.warn('Book ' + d.id + ' ilegível', e); } }
  return out;
}
/* Razão do mês para quem vê o Book: vai na mesma coleção, em partes compactadas (o mês inteiro passa do
   limite de 1 MB de um documento). aaaa-mm_raz0 = cabeçalho {assin, partes, linhas, saldoAnt, desc};
   aaaa-mm_raz1..N = blocos de lançamentos [conta, data, hist, doc, cp, fil, deb, cred]. */
async function gravarRazaoMes(mes, pac){
  if (!ACESSO || ACESSO.papel !== 'admin') throw new Error('só o administrador salva o razão');
  if (!/^\d{4}-\d{2}$/.test(mes)) throw new Error('mês inválido');
  const L = pac.linhas || [];
  let tam = Math.max(1000, Math.ceil(L.length / 3)), blocos;
  for (;;){
    blocos = [];
    for (let i = 0; i < L.length; i += tam) blocos.push(await gz(JSON.stringify(L.slice(i, i + tam))));
    if (!blocos.some(b => b.length > 950000) || tam <= 500) break;
    tam = Math.floor(tam / 2);
  }
  if (blocos.some(b => b.length > 950000)) throw new Error('o razão de ' + mes + ' ficou grande demais para o Firebase');
  let antes = 0;
  try { const h = await getDoc(doc(db, ...col('book'), mes + '_raz0')); if (h.exists()) antes = JSON.parse(await gunzip(h.data().gz)).partes || 0; } catch (e) {}
  for (let i = 0; i < blocos.length; i++) await setDoc(doc(db, ...col('book'), mes + '_raz' + (i + 1)), { gz: blocos[i], em: serverTimestamp() });
  const cab = { assin: pac.assin, partes: blocos.length, linhas: L.length, saldoAnt: pac.saldoAnt || {}, desc: pac.desc || {}, salvoEm: new Date().toISOString() };
  await setDoc(doc(db, ...col('book'), mes + '_raz0'), { gz: await gz(JSON.stringify(cab)), por: emailDe(USER), em: serverTimestamp() });
  for (let i = blocos.length + 1; i <= antes; i++) await deleteDoc(doc(db, ...col('book'), mes + '_raz' + i));
  return { partes: blocos.length, kb: Math.round(blocos.reduce((a, b) => a + b.length, 0) / 1024) };
}
/* lê o razão do mês; se a assinatura for a mesma que o navegador já tem, não baixa de novo */
async function lerRazaoMes(mes, assinLocal){
  const h = await getDoc(doc(db, ...col('book'), mes + '_raz0'));
  if (!h.exists()) return null;
  const cab = JSON.parse(await gunzip(h.data().gz));
  if (assinLocal && cab.assin === assinLocal) return { cab, mesmo: true };
  let linhas = [];
  for (let i = 1; i <= cab.partes; i++){
    const d = await getDoc(doc(db, ...col('book'), mes + '_raz' + i));
    if (!d.exists()) throw new Error('parte ' + i + ' do razão de ' + mes + ' não encontrada');
    linhas = linhas.concat(JSON.parse(await gunzip(d.data().gz)));
  }
  return { cab, linhas };
}
async function removerAcesso(email){
  email = String(email || '').toLowerCase();
  if (email === emailDe(USER)) throw new Error('você não pode remover o seu próprio acesso');
  await deleteDoc(doc(db, 'acessos', email));
}
/* ---------------- Fale conosco (bate-papo) ----------------
   Coleção "mensagens", um documento por mensagem: {conversa: e-mail do cliente, de: 'cliente'|'audicon',
   email/nome de quem escreveu, empresa, pagina, texto, enviadaEm, lida}. O cliente lê e escreve só na
   conversa dele; o admin vê todas e responde. As regras do Firestore conferem isso no servidor. */
const ehAdm = () => !!(ACESSO && ACESSO.papel === 'admin');
function normMsg(id, x){ return { id, conversa: x.conversa || x.email || '', de: x.de || 'cliente', email: x.email || '', nome: x.nome || '', empresa: x.empresa || '',
  pagina: x.pagina || '', assunto: x.assunto || '', texto: x.texto || '', enviadaEm: x.enviadaEm || '', lida: !!x.lida,
  anexos: Array.isArray(x.anexos) ? x.anexos : [], chamado: x.chamado || '', chamadoEm: x.chamadoEm || '', chamadoPor: x.chamadoPor || '', chamadoPorEmail: x.chamadoPorEmail || '' }; }
/* Anexos do bate-papo (prints, imagens, PDFs, planilhas): coleção "anexos", o arquivo em base64 (data URL) dividido em
   partes de até ANX_PARTE caracteres (documento do Firestore tem limite de 1 MB): "<id>", "<id>-1", "<id>-2"...
   Cada parte leva a conversa, para as regras deixarem o cliente ler só os anexos da conversa dele.
   Na mensagem fica só a lista {id, nome, tipo, tam, partes, mini} (mini = miniatura pequena das imagens). */
const ANX_PARTE = 700000, ANX_MAX = 8 * 1024 * 1024, ANX_QTD = 6;
const novoId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
async function gravarAnexo(conversa, a){
  const dados = String(a.dados || ''), id = novoId(), n = Math.max(1, Math.ceil(dados.length / ANX_PARTE));
  if (!dados || +a.tam > ANX_MAX) throw new Error('arquivo “' + (a.nome || '') + '” maior que 8 MB');
  for (let i = 0; i < n; i++)
    await setDoc(doc(db, 'anexos', i ? id + '-' + i : id), { conversa, email: emailDe(USER), nome: String(a.nome || 'arquivo').slice(0, 150), tipo: String(a.tipo || '').slice(0, 100),
      tam: +a.tam || 0, parte: i, partes: n, dados: dados.slice(i * ANX_PARTE, (i + 1) * ANX_PARTE), em: serverTimestamp() });
  return { id, nome: String(a.nome || 'arquivo').slice(0, 150), tipo: String(a.tipo || '').slice(0, 100), tam: +a.tam || 0, partes: n, mini: String(a.mini || '').slice(0, 60000) };
}
/* devolve o data URL do anexo (junta as partes) */
async function lerAnexo(id, partes){
  if (!USER || !ACESSO) throw new Error('entre no Hub para abrir o anexo');
  let s = '';
  for (let i = 0; i < (+partes || 1); i++){ const d = await getDoc(doc(db, 'anexos', i ? id + '-' + i : id)); if (!d.exists()) throw new Error('anexo não encontrado'); s += d.data().dados || ''; }
  return s;
}
/* comoAdmin: true = caixa de todas as conversas (admin); false = só a conversa de quem está logado */
function ouvirMensagens(comoAdmin, cb){
  if (!USER || !ACESSO) return () => {};
  const q = comoAdmin && ehAdm() ? collection(db, 'mensagens') : query(collection(db, 'mensagens'), where('conversa', '==', emailDe(USER)));
  return onSnapshot(q, s => cb(s.docs.map(d => normMsg(d.id, d.data()))), e => cb(null, e));
}
async function enviarMensagem(m){
  if (!USER || !ACESSO) throw new Error('entre no Hub para enviar a mensagem');
  const texto = String((m && m.texto) || '').trim().slice(0, 4000), lista = (Array.isArray(m && m.anexos) ? m.anexos : []).slice(0, ANX_QTD);
  if (!texto && !lista.length) throw new Error('escreva a mensagem');
  const audicon = !!(m.comoAdmin && ehAdm()), conversa = audicon ? String(m.conversa || '').toLowerCase() : emailDe(USER);
  if (!conversa) throw new Error('conversa não informada');
  const anexos = [];
  for (const a of lista){ if (m.progresso) m.progresso(anexos.length + 1, lista.length, a.nome); anexos.push(await gravarAnexo(conversa, a)); }
  const id = novoId(), msg = { conversa, de: audicon ? 'audicon' : 'cliente', email: emailDe(USER), nome: String(ACESSO.nome || '').slice(0, 120),
    empresa: String(m.empresa || '').slice(0, 120), pagina: String(m.pagina || '').slice(0, 60), texto, enviadaEm: new Date().toISOString(), em: serverTimestamp(), lida: false };
  if (anexos.length) msg.anexos = anexos;
  if (m.chamado) msg.chamado = 'pendente';   // chamado: nasce pendente; só o admin muda o status
  await setDoc(doc(db, 'mensagens', id), msg);
}
async function marcarLidas(ids){ for (const id of ids || []) await setDoc(doc(db, 'mensagens', id), { lida: true }, { merge: true }); }
/* status do chamado (admin): pendente | andamento | resolvido */
async function statusChamado(id, st){
  if (!ehAdm()) throw new Error('só o administrador');
  if (['pendente', 'andamento', 'resolvido'].indexOf(st) < 0) throw new Error('status inválido');
  await setDoc(doc(db, 'mensagens', id), { chamado: st, chamadoEm: new Date().toISOString(), chamadoPor: String(ACESSO.nome || emailDe(USER)).slice(0, 120), chamadoPorEmail: emailDe(USER) }, { merge: true });
}
async function apagarConversa(conversa){
  if (!ehAdm()) throw new Error('só o administrador');
  const s = await getDocs(query(collection(db, 'mensagens'), where('conversa', '==', conversa)));
  for (const d of s.docs) await deleteDoc(d.ref);
  try { const a = await getDocs(query(collection(db, 'anexos'), where('conversa', '==', conversa))); for (const d of a.docs) await deleteDoc(d.ref); } catch (e) {}
}
async function sair(){
  LS_DADOS.forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
  /* cópias das outras empresas (chaves "emp:<id>:...") */
  if (window.HubEmpresa) HubEmpresa.apagarTodas(LS_DADOS);
  try { sessionStorage.removeItem('nhdVerCliente'); } catch (e) {}
  await signOut(auth);
  location.reload();
}
window.HubAuth = { lerDoc, gravarDoc, listarAcessos, salvarAcesso, removerAcesso, sair, gravarBook, lerBooks, gravarRazaoMes, lerRazaoMes,
  cadastrarEmpresa, listarEmpresasCad, lerConfigEmpresa, lerCadastroEmp, gravarCadastroEmp, enviarMensagem, ouvirMensagens, marcarLidas, apagarConversa, lerAnexo, statusChamado,
  get podeBook(){ return podeBook(); },
  get telas(){ return telasDe(ACESSO); }, telasDe,
  get empresa(){ return EMP; }, get empresas(){ return empresasDe(ACESSO); }, empresasDe, get todasEmpresas(){ return todasEmp(); },
  get email(){ return emailDe(USER); }, get papel(){ return ACESSO && ACESSO.papel; }, get nome(){ return (ACESSO && ACESSO.nome) || ''; } };

/* ---------------- demonstração comercial (?demo) ----------------
   Empresa e números fictícios (empresas/demo.js + demo/dados/*.json). Nada é lido nem gravado no Firebase:
   o que o visitante publica fica só no navegador dele (chaves "emp:demo:..."), e "Sair" volta tudo ao original. */
const DEMO = !!(window.HubEmpresa && HubEmpresa.demo);
const DEMO_PERFIS = {
  cliente: { email: 'diretoria@sabordocampo.demo', papel: 'cliente', nome: 'Marina Albuquerque', rot: 'Diretoria do cliente' },
  admin: { email: 'contabil@audicon.demo', papel: 'admin', nome: 'Equipe Audicon', rot: 'Audicon (administrador)' }
};
const DEMO_ACESSOS = [
  { email: 'contabil@audicon.demo', papel: 'admin', nome: 'Equipe Audicon' },
  { email: 'diretoria@sabordocampo.demo', papel: 'cliente', nome: 'Marina Albuquerque (Diretoria)' },
  { email: 'controladoria@sabordocampo.demo', papel: 'cliente', nome: 'Rafael Costa (Controladoria)' },
  { email: 'financeiro@sabordocampo.demo', papel: 'cliente', nome: 'Juliana Prado (Financeiro)' }
];
const dLer = (k, d) => { try { const v = localStorage.getItem('demoHub:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const dGrava = (k, v) => { try { localStorage.setItem('demoHub:' + k, JSON.stringify(v)); } catch (e) {} };
const DEMO_OUV = [], DEMO_ANX = {};   // quem está ouvindo as mensagens na demonstração; anexos da demonstração (memória)
if (DEMO){
  const soAdmin = () => { if (!ACESSO || ACESSO.papel !== 'admin') throw new Error('só o administrador publica'); };
  const indisponivel = async () => { throw new Error('não disponível na demonstração'); };
  Object.assign(window.HubAuth, {
    lerDoc: async nome => {
      const local = dLer('doc:' + nome, null); if (local) return local;
      const r = await fetch('demo/dados/' + nome + '.json?v=1', { cache: 'no-cache' });
      return r.ok ? r.json() : null;
    },
    gravarDoc: async (nome, obj) => { soAdmin(); const savedAt = (obj && obj.savedAt) || new Date().toISOString(); dGrava('doc:' + nome, obj); return savedAt; },
    listarAcessos: async () => dLer('acessos', DEMO_ACESSOS).slice(),
    salvarAcesso: async (email, papel, nome, book, empresas, telas) => {
      soAdmin(); email = String(email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('e-mail inválido');
      const todos = dLer('acessos', DEMO_ACESSOS), ant = todos.filter(a => a.email === email)[0] || {};
      const l = todos.filter(a => a.email !== email), n = { email, papel, nome: String(nome || '').trim(), book: !!book };
      const t = telas === undefined ? ant.telas : telas; if (Array.isArray(t) && papel !== 'admin') n.telas = t.slice();
      l.push(n); dGrava('acessos', l);
    },
    removerAcesso: async email => {
      soAdmin(); if (email === emailDe(USER)) throw new Error('você não pode remover o seu próprio acesso');
      dGrava('acessos', dLer('acessos', DEMO_ACESSOS).filter(a => a.email !== email));
    },
    lerBooks: async () => ({}), lerRazaoMes: async () => null, gravarBook: indisponivel, gravarRazaoMes: indisponivel,
    cadastrarEmpresa: indisponivel, listarEmpresasCad: async () => ({}), lerConfigEmpresa: async () => null,
    lerCadastroEmp: async id => dLer('cad:' + id, null), gravarCadastroEmp: async (id, d) => { soAdmin(); dGrava('cad:' + id, d); return d.savedAt; },
    /* Fale conosco na demonstração: as mensagens ficam só neste navegador */
    ouvirMensagens: (comoAdmin, cb) => {
      const f = () => { const l = dLer('msgs', []), eu = emailDe(USER); cb(comoAdmin && ehAdm() ? l : l.filter(x => x.conversa === eu)); };
      DEMO_OUV.push(f); f(); return () => { const i = DEMO_OUV.indexOf(f); if (i >= 0) DEMO_OUV.splice(i, 1); };
    },
    /* anexos na demonstração: só na memória desta aba (somem ao recarregar) */
    enviarMensagem: async m => { const texto = String((m && m.texto) || '').trim(), lista = Array.isArray(m && m.anexos) ? m.anexos.slice(0, 6) : [];
      if (!texto && !lista.length) throw new Error('escreva a mensagem');
      const audicon = !!(m.comoAdmin && ehAdm()), l = dLer('msgs', []);
      const anexos = lista.map(a => { const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7); DEMO_ANX[id] = a.dados; return { id, nome: a.nome, tipo: a.tipo, tam: a.tam, partes: 1, mini: a.mini || '' }; });
      l.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), conversa: audicon ? m.conversa : emailDe(USER), de: audicon ? 'audicon' : 'cliente', email: emailDe(USER), nome: (ACESSO && ACESSO.nome) || '',
        empresa: m.empresa || '', pagina: m.pagina || '', texto, enviadaEm: new Date().toISOString(), lida: false, anexos, chamado: m.chamado ? 'pendente' : '' });
      dGrava('msgs', l); DEMO_OUV.forEach(f => f()); },
    statusChamado: async (id, st) => { soAdmin(); dGrava('msgs', dLer('msgs', []).map(x => x.id === id ? Object.assign(x, { chamado: st, chamadoEm: new Date().toISOString(), chamadoPor: (ACESSO && ACESSO.nome) || '', chamadoPorEmail: emailDe(USER) }) : x)); DEMO_OUV.forEach(f => f()); },
    lerAnexo: async id => { if (!DEMO_ANX[id]) throw new Error('na demonstração o anexo fica só até recarregar a página'); return DEMO_ANX[id]; },
    marcarLidas: async ids => { dGrava('msgs', dLer('msgs', []).map(x => ids.indexOf(x.id) >= 0 ? Object.assign(x, { lida: true }) : x)); DEMO_OUV.forEach(f => f()); },
    apagarConversa: async c => { soAdmin(); dGrava('msgs', dLer('msgs', []).filter(x => x.conversa !== c)); DEMO_OUV.forEach(f => f()); },
    sair: async () => {
      /* apaga tudo o que o visitante mudou (chaves "emp:demo:...") e volta para a tela de entrada */
      const pref = 'emp:demo:', ks = [];
      try { for (let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if (k && k.indexOf(pref) === 0) ks.push(k.slice(pref.length)); } } catch (e) {}
      ks.forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
      try { sessionStorage.removeItem('hubDemoPerfil'); sessionStorage.removeItem('nhdVerCliente'); } catch (e) {}
      location.reload();
    }
  });
}

/* ---------------- mensagens de erro ---------------- */
function erroMsg(e){
  const c = (e && e.code) || '';
  const M = {
    'auth/invalid-credential': 'E-mail ou senha incorretos.',
    'auth/wrong-password': 'E-mail ou senha incorretos.',
    'auth/user-not-found': 'E-mail ou senha incorretos.',
    'auth/invalid-email': 'Confira o e-mail digitado.',
    'auth/email-already-in-use': 'Este e-mail já tem cadastro. Use "Entrar" ou "Esqueci a senha".',
    'auth/weak-password': 'A senha precisa ter pelo menos 8 caracteres.',
    'auth/too-many-requests': 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.',
    'auth/network-request-failed': 'Sem conexão com o servidor. Confira a internet e tente de novo.',
    'auth/user-disabled': 'Este acesso foi desativado. Fale com a Audicon.',
    'auth/operation-not-allowed': 'O login por e-mail e senha não está ativado no Firebase.',
    'permission-denied': 'Seu acesso não permite esta ação.'
  };
  return M[c] || ('Não foi possível concluir: ' + ((e && e.message) || e));
}

/* ---------------- tela ---------------- */
const PONTOS_DEMO = [
  ['M3 13V7M7 13V4M11 13V9M15 13V2', 'DRE gerencial', 'Mês a mês, com análise vertical, indicadores e o resultado acumulado do ano.'],
  ['M2 14h14M4 11V6h3v5M9 11V3h3v8', 'Balanço & Índices', 'Saldos finais, liquidez, endividamento, capital de giro e prazos médios.'],
  ['M2 9h3l2-5 4 10 2-5h3', 'Fluxo de caixa e PE', 'De onde veio e para onde foi o caixa, e o ponto de equilíbrio do mês.'],
  ['M4 2h7l3 3v11H4zM7 8h5M7 11h5', 'LALUR', 'Apuração acumulada de IRPJ e CSLL no Lucro Real, mês a mês.'],
  ['M9 2a7 7 0 1 0 0 14A7 7 0 0 0 9 2zM2 9h14M9 2c2 2 3 4.5 3 7s-1 5-3 7c-2-2-3-4.5-3-7s1-5 3-7z', 'Mercado e vendas', 'Comparação com o setor e mapa de vendas por estado e cidade.'],
  ['M3 4h12v11H3zM3 7h12M7 2v3M11 2v3', 'Agenda e relatório', 'Agenda do fechamento e relatório consolidado em PDF e Excel.']
];
const PONTOS = [
  ['M3 13V7M7 13V4M11 13V9M15 13V2', 'DRE gerencial', 'Mês a mês, com análise vertical sobre a receita bruta e a líquida.'],
  ['M2 14h14M4 11V6h3v5M9 11V3h3v8', 'Balanço & Índices', 'Saldos finais, liquidez, endividamento e capital de giro.'],
  ['M4 2h7l3 3v11H4zM7 8h5M7 11h5', 'LALUR', 'Apuração acumulada de IRPJ e CSLL no Lucro Real.'],
  ['M3 4h12v11H3zM3 7h12M7 2v3M11 2v3', 'Agenda de fechamento', 'Tarefas do cliente e da contabilidade, com prazos e andamento.'],
  ['M3 3h12v12H3zM6 7l2 2 4-4M6 12h6', 'Book de conciliação', 'Cada conta do balancete com o suporte e a conferência do mês.'],
  ['M4 2h10v14H4zM7 6h4M7 9h4M7 12h2', 'Relatório consolidado', 'DRE, balanço e indicadores em PDF e Excel para a diretoria.']
];
const ic = d => '<svg viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="' + d + '" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const css = `
body.hub-locked{overflow:hidden}
body.hub-locked>*:not(#hubLogin):not(#hubTrans){display:none!important}
#hubLogin{position:fixed;inset:0;z-index:100000;display:flex;background:#0B1626;color:#EDEAE4;font-family:Calibri,"Segoe UI",Arial,sans-serif;overflow:auto}
#hubLogin[hidden]{display:none}
.hl-side{flex:1.15;position:relative;padding:48px 56px;display:flex;flex-direction:column;gap:28px;justify-content:center;
  background:radial-gradient(1200px 600px at 0% 0%,rgba(201,168,76,.16),transparent 60%),linear-gradient(160deg,#0F2035 0%,#0B1626 70%);border-right:1px solid rgba(201,168,76,.18);overflow:hidden}
.hl-side:after{content:"";position:absolute;right:-120px;bottom:-120px;width:360px;height:360px;border-radius:50%;border:1px solid rgba(201,168,76,.18);box-shadow:0 0 0 40px rgba(201,168,76,.04),0 0 0 90px rgba(201,168,76,.025)}
.hl-logos{display:flex;align-items:center;gap:18px}.hl-logos img{height:52px;width:auto;object-fit:contain}.hl-logos i{width:1px;height:40px;background:rgba(201,168,76,.35)}
.hl-kick{font-size:12.5px;letter-spacing:.18em;text-transform:uppercase;color:#C9A84C;font-weight:700}
.hl-side h1{margin:6px 0 0;font-size:38px;line-height:1.12;font-weight:600;letter-spacing:-.01em;max-width:560px}
.hl-side h1 b{color:#E8C96A;font-weight:700}
.hl-lead{margin:10px 0 0;color:#A0B0BE;font-size:16px;line-height:1.5;max-width:520px}
.hl-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;max-width:640px;position:relative;z-index:1}
.hl-pt{display:flex;gap:12px;align-items:flex-start;padding:14px;border-radius:12px;background:rgba(255,255,255,.03);border:1px solid rgba(201,168,76,.14)}
.hl-pt svg{flex:none;width:34px;height:34px;padding:7px;border-radius:9px;color:#E8C96A;background:rgba(201,168,76,.12)}
.hl-pt b{display:block;font-size:15px;font-weight:700;color:#EDEAE4}.hl-pt span{display:block;font-size:13px;color:#A0B0BE;line-height:1.4;margin-top:2px}
.hl-foot{font-size:12.5px;color:#6E7E8E}
.hl-form{flex:.85;display:flex;align-items:center;justify-content:center;padding:40px 28px}
.hl-card{width:min(400px,100%);display:flex;flex-direction:column;gap:16px}
.hl-card h2{margin:0;font-size:26px;font-weight:600}.hl-sub{margin:-8px 0 4px;color:#A0B0BE;font-size:14.5px;line-height:1.45}
.hl-card label{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:700;color:#A0B0BE;letter-spacing:.02em}
.hl-in{position:relative}
.hl-card input{width:100%;box-sizing:border-box;padding:12px 14px;border-radius:10px;border:1px solid rgba(201,168,76,.28);background:#0F2035;color:#EDEAE4;font:inherit;font-size:15.5px;outline:none;transition:border-color .15s,box-shadow .15s}
.hl-card input:focus{border-color:#C9A84C;box-shadow:0 0 0 3px rgba(201,168,76,.18)}
.hl-eye{position:absolute;right:8px;top:50%;transform:translateY(-50%);background:none;border:0;color:#A0B0BE;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;padding:6px}
.hl-eye:hover{color:#E8C96A}
.hl-btn{padding:12px 16px;border-radius:10px;border:1px solid #C9A84C;background:linear-gradient(180deg,#E8C96A,#C9A84C);color:#0B1626;font:inherit;font-size:15.5px;font-weight:800;cursor:pointer;transition:filter .15s}
.hl-btn:hover{filter:brightness(1.06)}.hl-btn[disabled]{opacity:.6;cursor:wait}
.hl-btn.sec{background:transparent;color:#E8C96A}
.hl-links{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;font-size:14px}
.hl-lk{background:none;border:0;padding:0;color:#E8C96A;font:inherit;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
.hl-lk:hover{color:#fff}
.hl-msg{font-size:14px;line-height:1.45;padding:10px 12px;border-radius:10px;display:none}
.hl-msg.on{display:block}.hl-msg.err{background:rgba(231,76,60,.14);color:#F1948A;border:1px solid rgba(231,76,60,.35)}
.hl-msg.ok{background:rgba(46,204,113,.12);color:#7DDBA3;border:1px solid rgba(46,204,113,.3)}
.hl-msg.info{background:rgba(201,168,76,.1);color:#E8C96A;border:1px solid rgba(201,168,76,.3)}
.hl-sec{font-size:12.5px;color:#6E7E8E;display:flex;gap:8px;align-items:center}.hl-sec svg{width:16px;height:16px;flex:none}
.hl-spin{width:28px;height:28px;border-radius:50%;border:3px solid rgba(201,168,76,.25);border-top-color:#C9A84C;animation:hlr .8s linear infinite;margin:6px auto}
@keyframes hlr{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.hl-spin{animation-duration:2.4s}}
@media (max-width:900px){
  #hubLogin{flex-direction:column}
  .hl-side{order:2;padding:28px 20px 36px;border-right:0;border-top:1px solid rgba(201,168,76,.18);gap:18px}
  .hl-side h1{font-size:26px}.hl-lead{font-size:14.5px}.hl-logos img{height:38px}
  .hl-form{order:1;padding:28px 16px 24px}
  .hl-grid{grid-template-columns:minmax(0,1fr)}
}`;
const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

/* ---------------- tela de transição (entrando / carregando o painel) ----------------
   A marca da Audicon (a imagem oficial do topo) monta de baixo para cima, um brilho passa por ela e ela
   fica pulsando até o painel terminar de carregar. Fica no ar pelo menos o tempo da animação. */
const cssT = `
#hubTrans{position:fixed;inset:0;z-index:100001;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;
  background:radial-gradient(900px 520px at 50% 40%,rgba(201,168,76,.12),transparent 62%),linear-gradient(160deg,#0F2035 0%,#0B1626 70%);
  color:#EDEAE4;font-family:"Red Hat Display",Calibri,"Segoe UI",Arial,sans-serif;opacity:1;transition:opacity .5s ease}
#hubTrans.sai{opacity:0;pointer-events:none}
#hubTrans .ht-logo{position:relative;width:min(320px,72vw);animation:htPulse 1.9s 1.9s ease-in-out infinite}
#hubTrans .ht-logo img{display:block;width:100%;height:auto;clip-path:inset(100% 0 0 0);animation:htMonta 1.3s .1s cubic-bezier(.55,0,.25,1) forwards}
#hubTrans .ht-brilho{position:absolute;inset:0;pointer-events:none;opacity:0;
  background:linear-gradient(105deg,transparent 40%,rgba(255,248,228,.45) 49%,rgba(255,255,255,.6) 50%,rgba(255,248,228,.45) 51%,transparent 60%) no-repeat;background-size:260% 100%;background-position:130% 0;
  -webkit-mask:var(--ht-logo) center/contain no-repeat;mask:var(--ht-logo) center/contain no-repeat;animation:htBrilho 2.6s 1.35s ease-in-out infinite}
#hubTrans .ht-hub{display:flex;align-items:center;gap:14px;opacity:0;transform:translateY(6px);animation:htIn .6s 1.35s forwards}
#hubTrans .ht-hub i{display:block;width:44px;height:1px;background:linear-gradient(90deg,transparent,#C9A84C)}
#hubTrans .ht-hub i:last-child{background:linear-gradient(90deg,#C9A84C,transparent)}
#hubTrans .ht-hub b{font-size:15px;font-weight:600;letter-spacing:.42em;padding-left:.42em;color:#EDEAE4;text-transform:uppercase;white-space:nowrap}
#hubTrans .ht-msg{font-size:14px;color:#A0B0BE;opacity:0;animation:htIn .5s 1.6s forwards}
#hubTrans .ht-msg:after{content:"";display:inline-block;width:1.2em;text-align:left;animation:htPts 1.4s steps(4) infinite}
@keyframes htMonta{to{clip-path:inset(0 0 0 0)}}
@keyframes htBrilho{0%{opacity:1;background-position:130% 0}45%,100%{opacity:1;background-position:-30% 0}}
@keyframes htIn{to{opacity:1;transform:none}}
@keyframes htPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.03)}}
@keyframes htPts{0%{content:""}25%{content:"."}50%{content:".."}75%{content:"..."}}
@media (prefers-reduced-motion:reduce){
  #hubTrans .ht-logo,#hubTrans .ht-brilho{animation:none}
  #hubTrans .ht-logo img{animation:none;clip-path:none}
  #hubTrans .ht-msg,#hubTrans .ht-hub{animation:none;opacity:1;transform:none}
}`;
const stT = document.createElement('style'); stT.textContent = cssT; document.head.appendChild(stT);
const trans = document.createElement('div');
trans.id = 'hubTrans'; trans.setAttribute('role', 'status'); trans.setAttribute('aria-live', 'polite');
// a própria marca da Audicon (a mesma imagem do topo do painel), sem redesenhar nada
const logoAud = new URL('audicon-logo.svg', import.meta.url).href;
trans.style.setProperty('--ht-logo', 'url("' + logoAud + '")');
trans.innerHTML = '<div class="ht-logo"><img src="' + logoAud + '" alt="Audicon Contadores"><div class="ht-brilho"></div></div>' +
  '<div class="ht-hub"><i></i><b>Hub Contábil</b><i></i></div><div class="ht-msg">Carregando</div>';
// se a imagem nova não carregar, usa a marca do topo do painel
trans.querySelector('.ht-logo img').addEventListener('error', ev => { const b = (document.querySelector('.tb-aud-logo') || {}).src; if (b && ev.target.src !== b){ ev.target.src = b; trans.style.setProperty('--ht-logo', 'url("' + b + '")'); } });
let transDesde = 0, transFim = null, transTrava = null;
function mostrarTrans(texto){
  trans.querySelector('.ht-msg').textContent = texto || 'Carregando';
  clearTimeout(transFim); clearTimeout(transTrava);
  if (!trans.isConnected || trans.classList.contains('sai')){
    trans.classList.remove('sai');
    // recomeça a animação do A a cada vez que a tela aparece
    trans.querySelectorAll('.ht-logo,.ht-logo img,.ht-brilho,.ht-hub,.ht-msg').forEach(e => { e.style.animation = 'none'; void e.getBoundingClientRect(); e.style.animation = ''; });
    document.body.appendChild(trans); transDesde = Date.now();
  }
  transTrava = setTimeout(esconderTrans, 25000);   // nunca prende a tela se algo falhar
}
function esconderTrans(imediato){
  if (!trans.isConnected) return;
  clearTimeout(transFim); clearTimeout(transTrava);
  const falta = imediato ? 0 : Math.max(0, 2000 - (Date.now() - transDesde));   // deixa a marca terminar de montar
  transFim = setTimeout(() => { trans.classList.add('sai'); setTimeout(() => { if (trans.classList.contains('sai')) trans.remove(); }, 520); }, falta);
}
window.HubTransicao = { mostrar: mostrarTrans, esconder: esconderTrans };

const raiz = document.createElement('div');
raiz.id = 'hubLogin'; raiz.setAttribute('role', 'main');
// A tela de login é neutra: só a marca da Audicon, sem nome nem logo de cliente (a empresa só aparece depois de
// entrar, já a liberada para o usuário). O título e o ícone da aba também ficam neutros até liberar o painel.
function logos(){
  const b = document.querySelector('.tb-aud-logo');
  return '<img src="' + (b ? b.src : logoAud) + '" alt="Audicon Contadores">';
}
const FAV_NEUTRO = new URL('audicon-a.svg', import.meta.url).href;   // ícone da aba: o A da Audicon
const neutro = { titulo: null, fav: null, obs: null };
function abaNeutra(){
  const lk = () => document.querySelector('link[rel~="icon"]');
  const aplica = () => {
    if (document.title !== 'Hub Contábil · Audicon'){ neutro.titulo = document.title; document.title = 'Hub Contábil · Audicon'; }
    const l = lk(); if (l && l.href !== FAV_NEUTRO){ neutro.fav = l.href; l.href = FAV_NEUTRO; }
  };
  aplica();
  // o painel ainda pode trocar o título/ícone para os da empresa enquanto carrega: guarda e mantém neutro
  neutro.obs = new MutationObserver(aplica);
  neutro.obs.observe(document.head, { subtree: true, childList: true, attributes: true, characterData: true, attributeFilter: ['href'] });
}
function abaDaEmpresa(){
  if (neutro.obs){ neutro.obs.disconnect(); neutro.obs = null; }
  if (neutro.titulo) document.title = neutro.titulo;
  const l = document.querySelector('link[rel~="icon"]'); if (l && neutro.fav) l.href = neutro.fav;
}
function montar(){
  raiz.innerHTML = '<section class="hl-side" aria-label="O que tem no Hub">' +
    '<div class="hl-logos">' + logos() + '</div>' +
    '<div><div class="hl-kick">Hub Contábil · Audicon Contadores</div><h1>O fechamento do mês, <b>num lugar só</b>.</h1>' +
    '<p class="hl-lead">Resultado, balanço, impostos e o andamento do fechamento, atualizados pela Audicon a cada balancete.</p></div>' +
    '<div class="hl-grid">' + (DEMO ? PONTOS_DEMO : PONTOS).map(p => '<div class="hl-pt">' + ic(p[0]) + '<div><b>' + p[1] + '</b><span>' + p[2] + '</span></div></div>').join('') + '</div>' +
    '<div class="hl-foot">' + (DEMO ? 'Demonstração com empresa e números fictícios · Audicon Contadores' : 'Audicon Contadores · acesso restrito a usuários liberados') + '</div></section>' +
    '<section class="hl-form"><div class="hl-card" id="hlCard"></div></section>';
  document.body.appendChild(raiz);
}

let modo = 'carregando';
const $ = id => document.getElementById(id);
function msg(t, tipo){ const m = $('hlMsg'); if (!m) return; m.textContent = t || ''; m.className = 'hl-msg' + (t ? ' on ' + (tipo || 'err') : ''); }
const cadeado = '<div class="hl-sec">' + ic('M5 8V6a4 4 0 0 1 8 0v2M4 8h10v8H4z') + 'Conexão protegida. Seus dados só abrem para usuários liberados pela Audicon.</div>';
function campoSenha(id, rot, auto){
  return '<label for="' + id + '">' + rot + '<span class="hl-in"><input id="' + id + '" type="password" autocomplete="' + auto + '" required minlength="8">' +
    '<button type="button" class="hl-eye" data-alvo="' + id + '" aria-label="Mostrar senha">Mostrar</button></span></label>';
}
function tela(m, extra){
  modo = m; const c = $('hlCard'); if (!c) return;
  if (m === 'carregando') mostrarTrans('Verificando o seu acesso'); else esconderTrans(true);
  const em = (extra && extra.email) || ($('hlEmail') && $('hlEmail').value) || '';
  const campoEmail = '<label for="hlEmail">E-mail<input id="hlEmail" type="email" autocomplete="username" required value="' + em.replace(/"/g, '&quot;') + '"></label>';
  if (m === 'carregando') c.innerHTML = '<h2>Hub Contábil</h2><div class="hl-spin" role="status" aria-label="Verificando acesso"></div><p class="hl-sub" style="text-align:center">Verificando o seu acesso…</p>';
  else if (m === 'entrar') c.innerHTML = '<form id="hlF" class="hl-card" novalidate><h2>Entrar</h2><p class="hl-sub">Use o e-mail liberado pela Audicon.</p>' +
    campoEmail + campoSenha('hlSenha', 'Senha', 'current-password') + '<div id="hlMsg" class="hl-msg" role="alert"></div>' +
    '<button class="hl-btn" id="hlGo">Entrar</button><div class="hl-links"><button type="button" class="hl-lk" data-ir="esqueci">Esqueci a senha</button><button type="button" class="hl-lk" data-ir="criar">Primeiro acesso</button></div>' + cadeado + '</form>';
  else if (m === 'criar') c.innerHTML = '<form id="hlF" class="hl-card" novalidate><h2>Primeiro acesso</h2><p class="hl-sub">Crie a sua senha com o e-mail que a Audicon liberou. Depois enviamos um link para confirmar o e-mail.</p>' +
    campoEmail + campoSenha('hlSenha', 'Nova senha (mínimo 8 caracteres)', 'new-password') + campoSenha('hlSenha2', 'Repita a senha', 'new-password') +
    '<div id="hlMsg" class="hl-msg" role="alert"></div><button class="hl-btn" id="hlGo">Criar senha</button><div class="hl-links"><button type="button" class="hl-lk" data-ir="entrar">Já tenho senha</button></div></form>';
  else if (m === 'esqueci') c.innerHTML = '<form id="hlF" class="hl-card" novalidate><h2>Esqueci a senha</h2><p class="hl-sub">Enviamos um link para você cadastrar uma senha nova.</p>' +
    campoEmail + '<div id="hlMsg" class="hl-msg" role="alert"></div><button class="hl-btn" id="hlGo">Enviar link</button><div class="hl-links"><button type="button" class="hl-lk" data-ir="entrar">Voltar para entrar</button></div></form>';
  else if (m === 'confirmar') c.innerHTML = '<h2>Confirme o seu e-mail</h2><p class="hl-sub">Enviamos um link de confirmação para <b>' + emailDe(USER) + '</b>. Abra o e-mail (confira também o spam), clique no link e volte aqui.</p>' +
    '<div id="hlMsg" class="hl-msg" role="alert"></div><button class="hl-btn" data-acao="jaconfirmei">Já confirmei</button><button class="hl-btn sec" data-acao="reenviar">Reenviar o e-mail</button>' +
    '<div class="hl-links"><button type="button" class="hl-lk" data-acao="sair">Entrar com outro e-mail</button></div>';
  else if (m === 'demo') c.innerHTML = '<div class="hl-card"><div class="hl-kick">Demonstração</div><h2>Conheça o Hub Contábil</h2>' +
    '<p class="hl-sub">Navegue pelo painel da <b>Sabor do Campo Alimentos</b>, uma indústria fictícia. Todos os nomes e números são ilustrativos.</p>' +
    '<button class="hl-btn" data-demo="cliente">Entrar como diretoria do cliente</button>' +
    '<p class="hl-sub" style="margin:-6px 0 4px;font-size:13px">O que o cliente vê: resultado, balanço, indicadores, mercado, agenda e relatórios.</p>' +
    '<button class="hl-btn sec" data-demo="admin">Entrar como Audicon (administrador)</button>' +
    '<p class="hl-sub" style="margin:-6px 0 4px;font-size:13px">Inclui a importação do balancete, a publicação para o cliente e a liberação de usuários.</p>' +
    '<div class="hl-sec">' + ic('M9 2a7 7 0 1 0 0 14A7 7 0 0 0 9 2zM9 8v4M9 5.5v.01') + 'Nada do que você fizer aqui sai deste navegador. Ao sair, a demonstração volta ao original.</div></div>';
  else if (m === 'semacesso') c.innerHTML = '<h2>Acesso não liberado</h2><p class="hl-sub">O e-mail <b>' + emailDe(USER) + '</b> entrou, mas ainda não foi liberado para o Hub. Peça para a Audicon incluir este e-mail na lista de acessos e entre de novo.</p>' +
    '<div id="hlMsg" class="hl-msg" role="alert"></div><button class="hl-btn" data-acao="jaconfirmei">Verificar de novo</button><div class="hl-links"><button type="button" class="hl-lk" data-acao="sair">Sair</button></div>';
  if (extra && extra.msg) msg(extra.msg, extra.tipo);
  const f = $('hlEmail') && !em ? $('hlEmail') : $('hlSenha') || $('hlEmail');
  if (f) setTimeout(() => f.focus(), 30);
}
raiz.addEventListener('click', ev => {
  const t = ev.target.closest('button'); if (!t) return;
  if (t.dataset.alvo){ const i = $(t.dataset.alvo); const v = i.type === 'password'; i.type = v ? 'text' : 'password'; t.textContent = v ? 'Ocultar' : 'Mostrar'; t.setAttribute('aria-label', v ? 'Ocultar senha' : 'Mostrar senha'); return; }
  if (t.dataset.ir){ tela(t.dataset.ir); return; }
  if (t.dataset.demo){ entrarDemo(t.dataset.demo); return; }
  if (t.dataset.acao === 'sair'){ signOut(auth).then(() => tela('entrar')); return; }
  if (t.dataset.acao === 'reenviar'){ ocupado(t, true); sendEmailVerification(USER).then(() => msg('E-mail reenviado. Confira a caixa de entrada e o spam.', 'ok')).catch(e => msg(erroMsg(e))).finally(() => ocupado(t, false)); return; }
  if (t.dataset.acao === 'jaconfirmei'){ ocupado(t, true); verificar(true).finally(() => ocupado(t, false)); }
});
function ocupado(b, on){ if (b){ b.disabled = on; } }
raiz.addEventListener('submit', async ev => {
  ev.preventDefault(); msg('');
  const b = $('hlGo'), email = ($('hlEmail').value || '').trim().toLowerCase();
  if (!email){ msg('Informe o e-mail.'); return; }
  ocupado(b, true);
  try {
    if (modo === 'entrar'){
      const s = $('hlSenha').value; if (!s){ msg('Informe a senha.'); return; }
      mostrarTrans('Entrando');
      await signInWithEmailAndPassword(auth, email, s);
    } else if (modo === 'criar'){
      const s = $('hlSenha').value, s2 = $('hlSenha2').value;
      if (s.length < 8){ msg('A senha precisa ter pelo menos 8 caracteres.'); return; }
      if (s !== s2){ msg('As duas senhas não são iguais.'); return; }
      const cred = await createUserWithEmailAndPassword(auth, email, s);
      await sendEmailVerification(cred.user);
    } else if (modo === 'esqueci'){
      await sendPasswordResetEmail(auth, email);
      tela('entrar', { email, msg: 'Se este e-mail tiver cadastro, você vai receber o link em instantes. Confira também o spam.', tipo: 'ok' });
    }
  } catch (e) { esconderTrans(true); msg(erroMsg(e)); }
  finally { ocupado(b, false); }
});

/* confirma e-mail e lista de acessos; libera o painel uma única vez */
async function verificar(forcar){
  if (!USER) return;
  try {
    if (forcar){ await USER.reload(); USER = auth.currentUser; }
    if (!USER.emailVerified){ tela('confirmar'); if (forcar) msg('O e-mail ainda não aparece como confirmado. Clique no link do e-mail e tente de novo.', 'info'); return; }
    await USER.getIdToken(true); /* o token precisa trazer o e-mail confirmado para as regras do banco */
    const a = await getDoc(doc(db, 'acessos', emailDe(USER)));
    if (!a.exists()){ tela('semacesso'); if (forcar) msg('Ainda não foi liberado. Fale com a Audicon.', 'info'); return; }
    ACESSO = a.data();
    // empresa nova ou configuração atualizada: recarrega (no máximo duas vezes seguidas, para nunca entrar em laço)
    if (!liberado && await sincronizarEmpresas()){
      let n = 0; try { n = +sessionStorage.getItem('hubSyncRecarga') || 0; sessionStorage.setItem('hubSyncRecarga', n + 1); } catch (e) {}
      if (n < 2){ location.reload(); return; }
    }
    try { sessionStorage.removeItem('hubSyncRecarga'); } catch (e) {}
    const minhas = empresasDe(ACESSO);
    if (!minhas.length){ tela('semacesso'); return; }
    if (!minhas.includes(EMP)){ HubEmpresa.trocar(minhas[0]); return; }   // recarrega já na empresa liberada
    if (liberado) return;
    liberado = true;
    mostrarTrans('Carregando o seu painel');
    raiz.hidden = true; document.body.classList.remove('hub-locked'); abaDaEmpresa();
    window.__hubPronto && window.__hubPronto({ email: emailDe(USER), papel: ACESSO.papel, nome: ACESSO.nome || '', book: podeBook() });
  } catch (e) {
    tela(USER && USER.emailVerified ? 'semacesso' : 'entrar', { msg: erroMsg(e) });
  }
}

function entrarDemo(perfil){
  const p = DEMO_PERFIS[perfil] || DEMO_PERFIS.cliente;
  try { sessionStorage.setItem('hubDemoPerfil', perfil); } catch (e) {}
  USER = { email: p.email }; ACESSO = { papel: p.papel, nome: p.nome, book: false, empresas: ['demo'] };
  if (liberado) return;
  liberado = true;
  mostrarTrans('Carregando a demonstração');
  raiz.hidden = true; document.body.classList.remove('hub-locked'); abaDaEmpresa();
  window.__hubPronto && window.__hubPronto({ email: p.email, papel: p.papel, nome: p.nome, book: false });
}

document.body.classList.add('hub-locked');
montar(); abaNeutra(); tela('carregando');
if (DEMO){
  /* recarregar a página mantém o perfil escolhido nesta aba */
  let pf = null; try { pf = sessionStorage.getItem('hubDemoPerfil'); } catch (e) {}
  if (pf && DEMO_PERFIS[pf]) entrarDemo(pf); else tela('demo');
}
if (!DEMO) onAuthStateChanged(auth, u => {
  USER = u;
  if (!u){ if (liberado) location.reload(); else tela('entrar'); return; }
  verificar(false);
});

/* Fale conosco: botão "?" fixo no canto inferior direito, para quem está logado no Hub.
   Cliente: escreve a mensagem (assunto + texto) e ela vai para o Firebase (HubAuth.enviarMensagem, coleção
   "mensagens"), com o e-mail, a empresa aberta e a tela em que estava.
   Admin: o botão mostra quantas mensagens novas há e abre Área técnica › Empresas › Mensagens, onde dá para
   responder por e-mail, marcar como lida e apagar. */
(function(){
var $=function(id){return document.getElementById(id);};
var esc=function(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var LISTA=null,ok=false;
var ASSUNTOS=['Dúvida','Sugestão','Problema ou erro','Pedido de relatório','Outro'];
function adm(){return !!window.IS_ADMIN;}
function init(){
  if(!window.HubAuth||!HubAuth.email)return;
  if(!ok){
    ok=true;
    var b=document.createElement('button');b.id='faleBtn';b.type='button';b.title='Fale conosco';b.setAttribute('aria-label','Fale conosco');
    b.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9.2" stroke="currentColor" stroke-width="1.8"/><path d="M9.4 9.3a2.7 2.7 0 0 1 5.2 1c0 1.8-2.6 2.2-2.6 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="17.3" r="1.05" fill="currentColor"/></svg><span id="faleQt"></span>';
    b.onclick=abrir;
    var p=document.createElement('div');p.id='falePainel';p.setAttribute('role','dialog');p.setAttribute('aria-labelledby','faleTit');
    document.body.appendChild(b);document.body.appendChild(p);
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&p.classList.contains('on'))fechar();});
  }
  contar();
}
async function contar(){
  var q=$('faleQt');if(!q)return;
  if(!adm()){q.textContent='';q.style.display='none';return;}
  try{LISTA=await HubAuth.listarMensagens();}catch(e){LISTA=null;}
  var n=LISTA?LISTA.filter(function(m){return !m.lida;}).length:0;
  q.textContent=n>9?'9+':String(n);q.style.display=n?'flex':'none';
  $('faleBtn').title=n?'Fale conosco · '+n+' mensagem(ns) nova(s)':'Fale conosco';
}
function telaAtual(){var a=document.querySelector('.page.active');var n=a&&document.querySelector('.nav-item.active');return n?n.innerText.trim():(a?a.id.replace('page-',''):'');}
function abrir(){
  if(adm()){var n=$('cadNav');if(n&&window.setPage){setPage('emp',n);if(window.empTab)empTab('msg');}return;}
  var p=$('falePainel');
  var emp=window.HubEmpresa&&HubEmpresa.lista&&HubEmpresa.lista[HubEmpresa.id];
  p.innerHTML='<div class="fale-top"><b id="faleTit">Fale conosco</b><button type="button" class="fale-x" onclick="FaleConosco.fechar()" aria-label="Fechar">✕</button></div>'+
    '<p class="fale-txt">Dúvida, sugestão ou algo que não está certo? Escreva aqui: a equipe da Audicon recebe no Hub e responde no seu e-mail (<b>'+esc(HubAuth.email)+'</b>).</p>'+
    '<label class="fale-l">Assunto<select class="fs" id="faleAss">'+ASSUNTOS.map(function(a){return '<option>'+a+'</option>';}).join('')+'</select></label>'+
    '<label class="fale-l">Mensagem<textarea class="fs" id="faleTexto" rows="5" maxlength="4000" placeholder="Escreva a sua mensagem"></textarea></label>'+
    '<div class="fale-rod"><span id="faleMsg"></span><button type="button" class="fs adm-pri" id="faleEnv" onclick="FaleConosco.enviar()">Enviar</button></div>'+
    '<div class="fale-info">'+(emp?'Empresa: '+esc(emp.nome)+' · ':'')+'tela: '+esc(telaAtual())+'</div>';
  p.classList.add('on');setTimeout(function(){var t=$('faleTexto');if(t)t.focus();},50);
}
function fechar(){var p=$('falePainel');if(p)p.classList.remove('on');var b=$('faleBtn');if(b)b.focus();}
async function enviar(){
  var t=$('faleTexto'),m=$('faleMsg'),b=$('faleEnv');if(!t)return;
  var txt=t.value.trim();if(!txt){m.textContent='Escreva a mensagem.';m.className='err';t.focus();return;}
  var emp=window.HubEmpresa&&HubEmpresa.lista&&HubEmpresa.lista[HubEmpresa.id];
  b.disabled=true;m.textContent='Enviando…';m.className='';
  try{
    await HubAuth.enviarMensagem({assunto:$('faleAss').value,texto:txt,empresa:emp?emp.nome:'',pagina:telaAtual()});
    $('falePainel').innerHTML='<div class="fale-top"><b id="faleTit">Fale conosco</b><button type="button" class="fale-x" onclick="FaleConosco.fechar()" aria-label="Fechar">✕</button></div>'+
      '<p class="fale-ok">✓ Mensagem enviada. A equipe da Audicon responde no seu e-mail.</p><div class="fale-rod"><span></span><button type="button" class="fs" onclick="FaleConosco.abrir()">Escrever outra</button></div>';
  }catch(e){m.textContent='Não foi possível enviar: '+(e.code==='permission-denied'?'o envio ainda não está liberado. Avise a Audicon.':(e.message||e));m.className='err';b.disabled=false;}
}
/* ---------- admin: Empresas › Mensagens ---------- */
async function renderAdmin(box){
  box.innerHTML='<div class="adm-box emp-in"><div class="adm-top"><h3>Mensagens do Fale conosco</h3><button class="fs" type="button" onclick="FaleConosco.renderAdmin(document.getElementById(\'empBox\'))">Atualizar</button></div><div id="faleLista" class="adm-note">Carregando…</div></div>';
  var el=$('faleLista');
  try{LISTA=await HubAuth.listarMensagens();}
  catch(e){el.innerHTML=e.code==='permission-denied'?'Para receber as mensagens, publique a regra de “mensagens” no Firebase (console › Firestore › Regras), igual ao arquivo firestore.rules do repositório.':'Não foi possível ler as mensagens: '+esc(e.message||e);return;}
  contar();
  if(!LISTA.length){el.textContent='Nenhuma mensagem ainda. Os clientes escrevem pelo botão “?” no canto inferior direito.';return;}
  el.outerHTML='<div class="fale-lista">'+LISTA.map(function(m){
    var d=m.enviadaEm?new Date(m.enviadaEm):null;
    var resp='mailto:'+encodeURIComponent(m.email||'')+'?subject='+encodeURIComponent('Re: '+(m.assunto||'Fale conosco')+' · Hub Contábil');
    return '<div class="fale-m'+(m.lida?'':' nova')+'"><div class="fale-mh"><span class="fale-dot" aria-hidden="true"></span><b>'+esc(m.assunto||'Mensagem')+'</b><span class="muted">'+(d?d.toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'')+'</span>'+(m.lida?'':'<span class="fale-tag">nova</span>')+'</div>'+
      '<div class="fale-de">'+esc(m.nome||'')+(m.nome?' · ':'')+esc(m.email||'')+(m.empresa?' · '+esc(m.empresa):'')+(m.pagina?' · tela '+esc(m.pagina):'')+'</div>'+
      '<div class="fale-corpo">'+esc(m.texto).replace(/\n/g,'<br>')+'</div>'+
      '<div class="fale-ac"><a class="fs" href="'+resp+'">Responder por e-mail</a><button class="fs" type="button" onclick="FaleConosco.marcar(\''+esc(m.id)+'\','+(m.lida?'false':'true')+')">'+(m.lida?'Marcar como nova':'Marcar como lida')+'</button><button class="fs adm-del" type="button" onclick="FaleConosco.apagar(\''+esc(m.id)+'\')">Apagar</button></div></div>';
  }).join('')+'</div>';
}
async function marcar(id,lida){try{await HubAuth.marcarMensagem(id,lida);}catch(e){alert('Não foi possível: '+(e.message||e));}renderAdmin($('empBox'));}
async function apagar(id){if(!confirm('Apagar esta mensagem? Não dá para desfazer.'))return;try{await HubAuth.apagarMensagem(id);}catch(e){alert('Não foi possível apagar: '+(e.message||e));}renderAdmin($('empBox'));}
window.FaleConosco={init:init,abrir:abrir,fechar:fechar,enviar:enviar,renderAdmin:renderAdmin,marcar:marcar,apagar:apagar,contar:contar};
})();

/* Fale conosco em forma de bate-papo: botão "?" fixo no canto inferior direito para quem está logado.
   Cliente: abre a conversa dele com a Audicon (balões; as respostas chegam ao vivo).
   Admin: o mesmo botão abre a lista de conversas (não lidas primeiro); clicando numa, responde ali mesmo.
   Os dados vêm de HubAuth.ouvirMensagens (Firestore, coleção "mensagens", ao vivo), enviarMensagem,
   marcarLidas e apagarConversa. No modo "Ver como cliente" o admin vê o chat como cliente. */
(function(){
var $=function(id){return document.getElementById(id);};
var esc=function(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var MSGS=[],ERRO=null,parar=null,modoAdm=null,ABERTA=null,criado=false,enviando=false;
function adm(){return !!window.IS_ADMIN;}
function hora(iso){if(!iso)return '';var d=new Date(iso),h=new Date();var mesmoDia=d.toDateString()===h.toDateString();
  return mesmoDia?d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):d.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});}
function empresaAtual(){var e=window.HubEmpresa&&HubEmpresa.lista&&HubEmpresa.lista[HubEmpresa.id];return e?e.nome:'';}
function telaAtual(){var n=document.querySelector('.nav-item.active');if(n)return n.innerText.trim();var a=document.querySelector('.page.active');return a?a.id.replace('page-',''):'';}

function init(){
  if(!window.HubAuth||!HubAuth.email)return;
  if(!criado){
    criado=true;
    var b=document.createElement('button');b.id='faleBtn';b.type='button';b.title='Fale conosco';b.setAttribute('aria-label','Fale conosco');b.setAttribute('aria-expanded','false');
    b.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9.2" stroke="currentColor" stroke-width="1.8"/><path d="M9.4 9.3a2.7 2.7 0 0 1 5.2 1c0 1.8-2.6 2.2-2.6 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="17.3" r="1.05" fill="currentColor"/></svg><span id="faleQt"></span>';
    b.onclick=function(){var p=$('falePainel');if(p.classList.contains('on'))fechar();else abrir();};
    var p=document.createElement('div');p.id='falePainel';p.setAttribute('role','dialog');p.setAttribute('aria-label','Fale conosco');
    document.body.appendChild(b);document.body.appendChild(p);
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&p.classList.contains('on'))fechar();});
  }
  // escuta as mensagens (ao vivo); troca de modo quando o admin entra/sai do "Ver como cliente"
  if(modoAdm!==adm()){
    if(parar)try{parar();}catch(e){}
    modoAdm=adm();ABERTA=null;MSGS=[];ERRO=null;
    parar=HubAuth.ouvirMensagens(modoAdm,function(l,err){
      if(!l){ERRO=err;MSGS=[];}else{ERRO=null;MSGS=l.slice().sort(function(a,b){return String(a.enviadaEm).localeCompare(String(b.enviadaEm));});}
      contar();if($('falePainel').classList.contains('on'))desenhar(true);
    });
  }
}
// não lidas: para o admin, as do cliente; para o cliente, as respostas da Audicon
function naoLidas(conv){return MSGS.filter(function(m){return !m.lida&&(modoAdm?m.de==='cliente':m.de==='audicon')&&(!conv||m.conversa===conv);});}
function contar(){
  var q=$('faleQt');if(!q)return;var n=naoLidas().length;
  q.textContent=n>9?'9+':String(n);q.style.display=n?'flex':'none';
  $('faleBtn').title=n?'Fale conosco · '+n+' mensagem(ns) nova(s)':'Fale conosco';
}
function abrir(){init();var p=$('falePainel');p.classList.add('on');$('faleBtn').setAttribute('aria-expanded','true');desenhar(false);}
function fechar(){var p=$('falePainel');if(p)p.classList.remove('on');var b=$('faleBtn');if(b){b.setAttribute('aria-expanded','false');b.focus();}}

/* ---------- desenho ---------- */
function topo(titulo,sub,voltar,extra){
  return '<div class="fc-top">'+(voltar?'<button type="button" class="fc-ic" onclick="FaleConosco.voltar()" aria-label="Voltar às conversas">←</button>':'<img class="fc-logo" src="auth/audicon-a.svg" alt="Audicon">')+
    '<div class="fc-tt"><b>'+esc(titulo)+'</b>'+(sub?'<span>'+esc(sub)+'</span>':'')+'</div>'+(extra||'')+
    '<button type="button" class="fc-ic" onclick="FaleConosco.fechar()" aria-label="Fechar">✕</button></div>';
}
function bolhas(lista,ladoMeu){
  var h='',dia='';
  lista.forEach(function(m){
    var d=m.enviadaEm?new Date(m.enviadaEm).toLocaleDateString('pt-BR'):'';
    if(d&&d!==dia){dia=d;h+='<div class="fc-dia">'+(d===new Date().toLocaleDateString('pt-BR')?'Hoje':d)+'</div>';}
    var meu=m.de===ladoMeu;
    h+='<div class="fc-b '+(meu?'eu':'ele')+'">'+(!meu&&m.de==='audicon'?'<i>Audicon'+(m.nome?' · '+esc(m.nome.split(' ')[0]):'')+'</i>':'')+
      '<div>'+esc(m.texto).replace(/\n/g,'<br>')+'</div><s>'+hora(m.enviadaEm)+(meu&&m.de==='cliente'&&!modoAdm?(m.lida?' · lida':''):'')+'</s></div>';
  });
  return h;
}
function rodape(ph){
  return '<div class="fc-rod"><textarea id="fcTexto" rows="1" maxlength="4000" placeholder="'+ph+'" aria-label="Mensagem" onkeydown="FaleConosco.tecla(event)" oninput="FaleConosco.altura(this)"></textarea>'+
    '<button type="button" class="fc-env" id="fcEnv" onclick="FaleConosco.enviar()" aria-label="Enviar"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><path d="M4 12l16-8-6 16-2.5-6.5L4 12z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg></button></div>'+
    '<div class="fc-err" id="fcErr" role="status"></div>';
}
function desenhar(atualizacao){
  var p=$('falePainel');if(!p)return;
  var rascunho=$('fcTexto')?$('fcTexto').value:'',foco=document.activeElement&&document.activeElement.id==='fcTexto';
  var corpo=$('fcCorpo'),noFim=!corpo||corpo.scrollHeight-corpo.scrollTop-corpo.clientHeight<40;
  if(ERRO){p.innerHTML=topo('Fale conosco','',false)+'<div class="fc-corpo"><div class="fc-aviso">'+(ERRO.code==='permission-denied'?'O bate-papo ainda não está liberado. '+(modoAdm?'Publique a regra de “mensagens” do firestore.rules no console do Firebase.':'Avise a Audicon.'):'Não foi possível carregar as mensagens: '+esc(ERRO.message||ERRO))+'</div></div>';return;}
  if(modoAdm&&!ABERTA){
    // lista de conversas
    var conv={};MSGS.forEach(function(m){var c=conv[m.conversa]=conv[m.conversa]||{c:m.conversa,nome:'',empresa:'',ult:null,n:0};
      if(m.de==='cliente'){if(m.nome)c.nome=m.nome;if(m.empresa)c.empresa=m.empresa;if(!m.lida)c.n++;}c.ult=m;});
    var L=Object.keys(conv).map(function(k){return conv[k];}).sort(function(a,b){return (b.n?1:0)-(a.n?1:0)||String(b.ult.enviadaEm).localeCompare(String(a.ult.enviadaEm));});
    p.innerHTML=topo('Conversas',L.length?L.length+' conversa(s) · '+naoLidas().length+' não lida(s)':'',false)+
      '<div class="fc-corpo fc-lista" id="fcCorpo">'+(L.length?L.map(function(c){
        return '<button type="button" class="fc-conv'+(c.n?' nova':'')+'" onclick="FaleConosco.abrirConversa(this.getAttribute(\'data-c\'))" data-c="'+esc(c.c)+'">'+
          '<span class="fc-av" aria-hidden="true">'+esc((c.nome||c.c).charAt(0).toUpperCase())+'</span><span class="fc-ci"><b>'+esc(c.nome||c.c)+'</b><span>'+esc(c.empresa?c.empresa+' · ':'')+esc(c.c)+'</span>'+
          '<em>'+(c.ult.de==='audicon'?'Você: ':'')+esc(c.ult.texto.slice(0,70))+'</em></span><span class="fc-cr"><s>'+hora(c.ult.enviadaEm)+'</s>'+(c.n?'<span class="fc-n">'+c.n+'</span>':'')+'</span></button>';}).join('')
        :'<div class="fc-aviso">Nenhuma conversa ainda. Quando um cliente escrever pelo “?”, a conversa aparece aqui.</div>')+'</div>';
    return;
  }
  var lista=modoAdm?MSGS.filter(function(m){return m.conversa===ABERTA;}):MSGS;
  var titulo,sub,extra='';
  if(modoAdm){var cl=lista.filter(function(m){return m.de==='cliente';}).pop()||{};titulo=cl.nome||ABERTA;sub=(cl.empresa?cl.empresa+' · ':'')+ABERTA;
    extra='<button type="button" class="fc-ic" onclick="FaleConosco.apagar()" title="Apagar esta conversa" aria-label="Apagar esta conversa"><svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';}
  else{titulo='Fale conosco';sub='Equipe Audicon · respondemos por aqui';}
  var boas=modoAdm?'':'<div class="fc-b ele"><i>Audicon</i><div>Olá! Mande aqui a sua dúvida, sugestão ou algo que não está certo no Hub. A equipe da Audicon responde nesta conversa.</div></div>';
  p.innerHTML=topo(titulo,sub,modoAdm,extra)+'<div class="fc-corpo" id="fcCorpo">'+boas+bolhas(lista,modoAdm?'audicon':'cliente')+'</div>'+rodape(modoAdm?'Responder…':'Escreva sua mensagem…');
  var t=$('fcTexto');if(t){t.value=rascunho;altura(t);if(foco||!atualizacao)t.focus();}
  var c=$('fcCorpo');if(c&&(noFim||!atualizacao))c.scrollTop=c.scrollHeight;
  // marca como lidas as mensagens do outro lado que estão na tela
  var ids=naoLidas(modoAdm?ABERTA:null).map(function(m){return m.id;});
  if(ids.length)HubAuth.marcarLidas(ids).catch(function(){});
}
function altura(t){t.style.height='auto';t.style.height=Math.min(t.scrollHeight,120)+'px';}
function tecla(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();enviar();}}
async function enviar(){
  var t=$('fcTexto'),er=$('fcErr');if(!t||enviando)return;
  var txt=t.value.trim();if(!txt)return;
  // limpa antes: a lista ao vivo redesenha o chat assim que a mensagem é gravada
  enviando=true;$('fcEnv').disabled=true;er.textContent='';t.value='';altura(t);
  try{
    await HubAuth.enviarMensagem({texto:txt,comoAdmin:modoAdm,conversa:ABERTA,empresa:empresaAtual(),pagina:telaAtual()});
  }catch(e){
    var t3=$('fcTexto');if(t3&&!t3.value){t3.value=txt;altura(t3);}
    var er2=$('fcErr');if(er2)er2.textContent='Não foi possível enviar: '+(e.code==='permission-denied'?'o bate-papo ainda não está liberado.':(e.message||e));
  }
  enviando=false;var b=$('fcEnv');if(b)b.disabled=false;var t2=$('fcTexto');if(t2)t2.focus();
}
function abrirConversa(c){ABERTA=c;desenhar(false);}
function voltar(){ABERTA=null;desenhar(false);}
async function apagar(){
  if(!ABERTA||!confirm('Apagar toda a conversa com '+ABERTA+'? Não dá para desfazer.'))return;
  try{await HubAuth.apagarConversa(ABERTA);ABERTA=null;desenhar(false);}catch(e){alert('Não foi possível apagar: '+(e.message||e));}
}
window.FaleConosco={init:init,abrir:abrir,fechar:fechar,enviar:enviar,tecla:tecla,altura:altura,abrirConversa:abrirConversa,voltar:voltar,apagar:apagar};
})();

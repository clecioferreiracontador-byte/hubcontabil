/* Fale conosco em forma de bate-papo: botão "?" fixo no canto inferior direito para quem está logado.
   Cliente: abre a conversa dele com a Audicon (balões; as respostas chegam ao vivo).
   Admin: o mesmo botão abre a lista de conversas (não lidas primeiro); clicando numa, responde ali mesmo.
   Os dados vêm de HubAuth.ouvirMensagens (Firestore, coleção "mensagens", ao vivo), enviarMensagem,
   marcarLidas e apagarConversa. No modo "Ver como cliente" o admin vê o chat como cliente.
   Anexos: clipe (escolher arquivos), Ctrl+V de um print na caixa de texto ou arrastar arquivos para o chat; até 6 por
   mensagem, 8 MB cada. Imagem grande é reduzida (lado maior 1920 px) antes de enviar e leva uma miniatura; clicar no
   anexo abre (imagem/PDF) ou baixa (outros). O arquivo fica no Firestore, coleção "anexos" (HubAuth.lerAnexo). */
(function(){
var $=function(id){return document.getElementById(id);};
var esc=function(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var MSGS=[],ERRO=null,parar=null,modoAdm=null,ABERTA=null,criado=false,enviando=false,PEND=[],CHAMADO=false,VER='';
/* Chamados: mensagem marcada como chamado nasce "pendente"; o admin muda para "em andamento" ou "resolvido". */
var ST_CH={pendente:'Pendente',andamento:'Em andamento',resolvido:'Resolvido'};
var TICKET='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5V10a2 2 0 0 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5V14a2 2 0 0 0 0-4z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 10h6M9 14h4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
function chamados(conv){return MSGS.filter(function(m){return m.chamado&&(!conv||m.conversa===conv);});}
function abertos(conv){return chamados(conv).filter(function(m){return m.chamado!=='resolvido';});}
var ANX_MAX=8*1024*1024,ANX_QTD=6;
var CLIPE='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><path d="M20 11.5l-7.8 7.8a5 5 0 0 1-7.1-7.1l8.1-8.1a3.4 3.4 0 0 1 4.8 4.8l-8.1 8.1a1.7 1.7 0 0 1-2.4-2.4l7.4-7.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
var DOC='<svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true"><path d="M4 1.8h5.2L12.5 5v9.2H4z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M9 1.8V5.2h3.4" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>';
function tamTxt(n){n=+n||0;return n>=1048576?(n/1048576).toFixed(1).replace('.',',')+' MB':Math.max(1,Math.round(n/1024))+' KB';}
// quem escreveu: nome do cadastro de acessos (sem nome, o começo do e-mail); "Você" quando é quem está logado
function eu(m){return !!(m&&m.email&&window.HubAuth&&String(HubAuth.email||'').toLowerCase()===String(m.email).toLowerCase());}
function nomeDe(m){var n=String(m.nome||'').replace(/\s*\(.*\)\s*$/,'').trim()||String(m.email||'').split('@')[0];var p=n.split(/\s+/);return p.length>2?p[0]+' '+p[p.length-1]:n;}
function quem(m){return eu(m)?'Você':nomeDe(m);}
function ehImg(t){return /^image\/(png|jpe?g|gif|webp|bmp)$/i.test(t||'');}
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
    // arrastar arquivos para dentro do chat (só quando há caixa de texto, isto é, numa conversa)
    p.addEventListener('dragover',function(e){if(!$('fcTexto')||!e.dataTransfer||[].indexOf.call(e.dataTransfer.types||[],'Files')<0)return;e.preventDefault();p.classList.add('arrasta');});
    p.addEventListener('dragleave',function(e){if(!p.contains(e.relatedTarget))p.classList.remove('arrasta');});
    p.addEventListener('drop',function(e){p.classList.remove('arrasta');if(!$('fcTexto')||!e.dataTransfer||!e.dataTransfer.files.length)return;e.preventDefault();adicionar(e.dataTransfer.files);});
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
  var h='',dia='',ant='';
  lista.forEach(function(m){
    var d=m.enviadaEm?new Date(m.enviadaEm).toLocaleDateString('pt-BR'):'';
    if(d&&d!==dia){dia=d;ant='';h+='<div class="fc-dia">'+(d===new Date().toLocaleDateString('pt-BR')?'Hoje':d)+'</div>';}
    var meu=m.de===ladoMeu;
    // rótulo: respostas da Audicon sempre com o nome de quem respondeu (para o admin, "Você" quando foi ele);
    // para o admin, também o nome do cliente; a própria mensagem do cliente fica sem rótulo
    var k=m.de+'|'+String(m.email||'').toLowerCase(),rot='';
    if(k!==ant||m.chamado){rot=m.de==='audicon'?(eu(m)?'Você · '+esc(nomeDe(m)):esc(nomeDe(m)))+(/audicon/i.test(nomeDe(m))?'':' <em>Audicon</em>'):(modoAdm?esc(nomeDe(m)):'');}
    ant=k;
    h+='<div class="fc-b '+(meu?'eu':'ele')+(m.chamado?' ch':'')+'" data-id="'+esc(m.id)+'">'+(rot?'<i class="fc-quem">'+rot+'</i>':'')+
      chamadoHtml(m)+anexosHtml(m)+(m.texto?'<div>'+esc(m.texto).replace(/\n/g,'<br>')+'</div>':'')+'<s>'+hora(m.enviadaEm)+(meu&&m.de==='cliente'&&!modoAdm?(m.lida?' · lida':''):'')+'</s></div>';
  });
  return h;
}
// faixa do chamado no balão (o admin muda o status ali mesmo)
function chamadoHtml(m){
  if(!m.chamado)return '';
  var st=ST_CH[m.chamado]?m.chamado:'pendente';
  var bts=modoAdm?'<span class="fc-chb">'+Object.keys(ST_CH).filter(function(k){return k!==st;}).map(function(k){
    return '<button type="button" class="b-'+k+(k==='resolvido'?' ok':'')+'" onclick="FaleConosco.status(\''+esc(m.id)+'\',\''+k+'\')">'+(k==='resolvido'?'Marcar resolvido':k==='andamento'?'Em andamento':(st==='resolvido'?'Reabrir':'Voltar a pendente'))+'</button>';}).join('')+'</span>':'';
  return '<div class="fc-ch"><span class="fc-st st-'+st+'">'+TICKET+'Chamado · '+ST_CH[st]+'</span>'+(m.chamadoEm&&st!=='pendente'?'<s>'+(m.chamadoPor?'por '+esc(eu({email:m.chamadoPorEmail})?'você':m.chamadoPor.split(/\s+/)[0])+' · ':'')+hora(m.chamadoEm)+'</s>':'')+bts+'</div>';
}
function botaoChamados(conv){
  var n=abertos(conv).length;
  return '<button type="button" class="fc-ic fc-chs'+(VER==='chamados'?' on':'')+'" onclick="FaleConosco.verChamados()" title="Chamados'+(n?' · '+n+' em aberto':'')+'" aria-label="Chamados">'+TICKET+(n?'<span class="fc-n">'+n+'</span>':'')+'</button>';
}
// lista de chamados (cliente: os dele; admin: de todas as conversas), em aberto primeiro
function listaChamados(){
  var L=chamados().sort(function(a,b){return (a.chamado==='resolvido'?1:0)-(b.chamado==='resolvido'?1:0)||String(b.enviadaEm).localeCompare(String(a.enviadaEm));});
  if(!L.length)return '<div class="fc-aviso">Nenhum chamado ainda. '+(modoAdm?'Quando um cliente abrir um chamado pelo “?”, ele aparece aqui.':'Para abrir um, toque no ícone de chamado ao lado do clipe, descreva a demanda (ex.: atualizar uma tela) e envie.')+'</div>';
  return L.map(function(m){
    var st=ST_CH[m.chamado]?m.chamado:'pendente',txt=m.texto||(m.anexos&&m.anexos.length?'Anexo: '+m.anexos.map(function(a){return a.nome;}).join(', '):'');
    return '<div class="fc-chi"><button type="button" class="fc-chl" onclick="FaleConosco.irChamado(\''+esc(m.id)+'\')">'+
      '<span class="fc-st st-'+st+'">'+ST_CH[st]+'</span><b>'+esc(txt.slice(0,110))+'</b>'+
      '<span>'+(modoAdm?esc((m.nome||m.conversa)+(m.empresa?' · '+m.empresa:''))+' · ':'')+'aberto '+hora(m.enviadaEm)+(m.chamadoEm&&st!=='pendente'?' · '+ST_CH[st].toLowerCase()+(m.chamadoPor?' por '+esc(eu({email:m.chamadoPorEmail})?'você':m.chamadoPor.split(/\s+/)[0]):'')+' '+hora(m.chamadoEm):'')+'</span></button>'+
      (modoAdm?chamadoHtml(m).replace('<div class="fc-ch">','<div class="fc-ch so-bt">'):'')+'</div>';
  }).join('');
}
// anexos dentro do balão: imagem com miniatura; outros arquivos como cartão (nome e tamanho)
function anexosHtml(m){
  if(!m.anexos||!m.anexos.length)return '';
  return '<div class="fc-anx">'+m.anexos.map(function(a,i){
    var t=esc(a.nome)+' · '+tamTxt(a.tam)+' · clique para '+(ehImg(a.tipo)||/pdf/i.test(a.tipo)?'abrir':'baixar');
    var on=' onclick="FaleConosco.abrirAnexo(\''+esc(m.id)+'\','+i+',this)" title="'+t+'"';
    return ehImg(a.tipo)&&a.mini?'<button type="button" class="fc-img"'+on+'><img src="'+esc(a.mini)+'" alt="'+esc(a.nome)+'"></button>'
      :'<button type="button" class="fc-arq"'+on+'>'+DOC+'<span><b>'+esc(a.nome)+'</b><em>'+tamTxt(a.tam)+'</em></span></button>';
  }).join('')+'</div>';
}
function pendHtml(){
  return PEND.map(function(a,i){
    return '<span class="fc-pend" title="'+esc(a.nome)+' · '+tamTxt(a.tam)+'">'+(a.mini?'<img src="'+esc(a.mini)+'" alt="">':DOC)+'<span>'+esc(a.nome)+'</span>'+
      '<button type="button" onclick="FaleConosco.tirar('+i+')" aria-label="Tirar '+esc(a.nome)+'">✕</button></span>';
  }).join('');
}
function rodape(ph){
  return '<div class="fc-pends" id="fcPend">'+pendHtml()+'</div>'+
    '<div class="fc-chinfo" id="fcChInfo"'+(CHAMADO?'':' hidden')+'>Esta mensagem abre um <b>chamado</b>: fica <b>pendente</b> até a Audicon resolver. Descreva a demanda (ex.: “atualizar a tela X”).</div>'+
    '<div class="fc-rod"><button type="button" class="fc-clip fc-tg'+(CHAMADO?' on':'')+'" id="fcCh" onclick="FaleConosco.alternarChamado()" aria-pressed="'+CHAMADO+'" title="Abrir como chamado (fica pendente até ser resolvido)" aria-label="Abrir como chamado">'+TICKET+'</button>'+
    '<button type="button" class="fc-clip" onclick="document.getElementById(\'fcArq\').click()" title="Anexar print, imagem ou arquivo (ou cole um print com Ctrl+V)" aria-label="Anexar arquivo">'+CLIPE+'</button>'+
    '<input type="file" id="fcArq" multiple hidden onchange="FaleConosco.adicionar(this.files);this.value=\'\'">'+
    '<textarea id="fcTexto" rows="1" maxlength="4000" placeholder="'+ph+'" aria-label="Mensagem" onkeydown="FaleConosco.tecla(event)" oninput="FaleConosco.altura(this)" onpaste="FaleConosco.colar(event)"></textarea>'+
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
    if(VER==='chamados'){p.innerHTML=topo('Chamados',abertos().length+' em aberto · '+chamados().length+' no total',false,botaoChamados())+'<div class="fc-corpo fc-lista" id="fcCorpo">'+listaChamados()+'</div>';return;}
    p.innerHTML=topo('Conversas',L.length?L.length+' conversa(s) · '+naoLidas().length+' não lida(s)':'',false,botaoChamados())+
      '<div class="fc-corpo fc-lista" id="fcCorpo">'+(L.length?L.map(function(c){
        return '<button type="button" class="fc-conv'+(c.n?' nova':'')+'" onclick="FaleConosco.abrirConversa(this.getAttribute(\'data-c\'))" data-c="'+esc(c.c)+'">'+
          '<span class="fc-av" aria-hidden="true">'+esc((c.nome||c.c).charAt(0).toUpperCase())+'</span><span class="fc-ci"><b>'+esc(c.nome||c.c)+'</b><span>'+esc(c.empresa?c.empresa+' · ':'')+esc(c.c)+'</span>'+
          '<em>'+(c.ult.de==='audicon'?esc(quem(c.ult))+': ':'')+esc((c.ult.texto||(c.ult.anexos&&c.ult.anexos.length?'Anexo: '+c.ult.anexos.map(function(a){return a.nome;}).join(', '):'')).slice(0,70))+'</em></span><span class="fc-cr"><s>'+hora(c.ult.enviadaEm)+'</s>'+(c.n?'<span class="fc-n">'+c.n+'</span>':'')+(abertos(c.c).length?'<span class="fc-st st-pendente" title="Chamados em aberto">'+abertos(c.c).length+' chamado'+(abertos(c.c).length>1?'s':'')+'</span>':'')+'</span></button>';}).join('')
        :'<div class="fc-aviso">Nenhuma conversa ainda. Quando um cliente escrever pelo “?”, a conversa aparece aqui.</div>')+'</div>';
    return;
  }
  var lista=modoAdm?MSGS.filter(function(m){return m.conversa===ABERTA;}):MSGS;
  var titulo,sub,extra='';
  var resp=[];lista.filter(function(m){return m.de==='audicon';}).reverse().forEach(function(m){var n=quem(m);if(resp.indexOf(n)<0)resp.push(n);});
  if(modoAdm){var cl=lista.filter(function(m){return m.de==='cliente';}).pop()||{};titulo=cl.nome||ABERTA;sub=(cl.empresa?cl.empresa+' · ':'')+ABERTA+(resp.length?' · atendido por '+resp.slice(0,3).join(', '):'');
    extra=botaoChamados(ABERTA)+'<button type="button" class="fc-ic" onclick="FaleConosco.apagar()" title="Apagar esta conversa" aria-label="Apagar esta conversa"><svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';}
  else{titulo='Fale conosco';sub=resp.length?'Atendimento: '+resp.slice(0,3).join(', ')+' · Audicon':'Equipe Audicon · respondemos por aqui';extra=botaoChamados();
    if(VER==='chamados'){p.innerHTML=topo('Meus chamados',abertos().length+' em aberto · '+chamados().length+' no total',false,extra)+'<div class="fc-corpo fc-lista" id="fcCorpo">'+listaChamados()+'</div>';return;}}
  var boas=modoAdm?'':'<div class="fc-b ele"><i>Audicon</i><div>Olá! Mande aqui a sua dúvida, sugestão ou algo que não está certo no Hub. A equipe da Audicon responde nesta conversa. Para uma demanda (ex.: atualizar uma tela), toque no ícone de chamado ao lado do clipe: ela fica pendente até ser resolvida.</div></div>';
  p.innerHTML=topo(titulo,sub,modoAdm,extra)+'<div class="fc-corpo" id="fcCorpo">'+boas+bolhas(lista,modoAdm?'audicon':'cliente')+'</div>'+rodape(modoAdm?'Responder como '+(nomeDe({nome:HubAuth.nome,email:HubAuth.email}))+'…':(CHAMADO?'Descreva a demanda…':'Escreva sua mensagem…'));
  var t=$('fcTexto');if(t){t.value=rascunho;altura(t);if(foco||!atualizacao)t.focus();}
  var c=$('fcCorpo');if(c&&(noFim||!atualizacao))c.scrollTop=c.scrollHeight;
  // marca como lidas as mensagens do outro lado que estão na tela
  var ids=naoLidas(modoAdm?ABERTA:null).map(function(m){return m.id;});
  if(ids.length)HubAuth.marcarLidas(ids).catch(function(){});
}
function altura(t){t.style.height='auto';t.style.height=Math.min(t.scrollHeight,120)+'px';}
function tecla(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();enviar();}}
async function enviar(){
  var t=$('fcTexto'),er=$('fcErr'),ch=false;if(!t||enviando)return;
  var txt=t.value.trim(),anx=PEND.slice();if(!txt&&!anx.length)return;
  if(PEND.some(function(a){return a.lendo;})){er.textContent='Aguarde: preparando o anexo…';return;}
  // limpa antes: a lista ao vivo redesenha o chat assim que a mensagem é gravada
  enviando=true;$('fcEnv').disabled=true;er.textContent=anx.length?'Enviando…':'';t.value='';altura(t);PEND=[];desenharPend();
  try{
    var ch=CHAMADO;CHAMADO=false;atualizarToggle();
    await HubAuth.enviarMensagem({texto:txt,anexos:anx,chamado:ch,comoAdmin:modoAdm,conversa:ABERTA,empresa:empresaAtual(),pagina:telaAtual(),
      progresso:function(i,n,nome){var e=$('fcErr');if(e)e.textContent='Enviando anexo '+i+' de '+n+' ('+nome+')…';}});
    var e0=$('fcErr');if(e0)e0.textContent='';
  }catch(e){
    var t3=$('fcTexto');if(t3&&!t3.value){t3.value=txt;altura(t3);}
    if(!PEND.length){PEND=anx;desenharPend();}
    if(ch){CHAMADO=true;atualizarToggle();}
    var er2=$('fcErr');if(er2)er2.textContent='Não foi possível enviar: '+(e.code==='permission-denied'?(anx.length?'os anexos ainda não estão liberados'+(modoAdm?' (publique a regra de “anexos” do firestore.rules no console do Firebase).':' — avise a Audicon.'):'o bate-papo ainda não está liberado.'):(e.message||e));
  }
  enviando=false;var b=$('fcEnv');if(b)b.disabled=false;var t2=$('fcTexto');if(t2)t2.focus();
}
/* ---------- chamados ---------- */
function atualizarToggle(){var b=$('fcCh'),i=$('fcChInfo'),t=$('fcTexto');if(b){b.classList.toggle('on',CHAMADO);b.setAttribute('aria-pressed',String(CHAMADO));}
  if(i)i.hidden=!CHAMADO;if(t)t.placeholder=CHAMADO?'Descreva a demanda…':(modoAdm?'Responder como '+nomeDe({nome:HubAuth.nome,email:HubAuth.email})+'…':'Escreva sua mensagem…');}
function alternarChamado(){CHAMADO=!CHAMADO;atualizarToggle();var t=$('fcTexto');if(t)t.focus();}
function verChamados(){VER=VER==='chamados'?'':'chamados';if(VER)ABERTA=modoAdm?null:ABERTA;desenhar(false);}
function irChamado(id){var m=MSGS.filter(function(x){return x.id===id;})[0];if(!m)return;VER='';if(modoAdm)ABERTA=m.conversa;desenhar(false);
  var b=document.querySelector('#fcCorpo .fc-b[data-id="'+id+'"]');if(b){b.scrollIntoView({block:'center'});b.classList.add('pisca');setTimeout(function(){b.classList.remove('pisca');},1600);}}
async function status(id,st){
  try{await HubAuth.statusChamado(id,st);}catch(e){aviso('Não foi possível mudar o status: '+(e.message||e));
    if(VER==='chamados'){var c=$('fcCorpo');if(c)c.insertAdjacentHTML('afterbegin','<div class="fc-aviso">Não foi possível mudar o status: '+esc(e.message||e)+'</div>');}}
}
/* ---------- anexos ---------- */
function desenharPend(){var d=$('fcPend');if(d)d.innerHTML=pendHtml();}
function aviso(t){var e=$('fcErr');if(e)e.textContent=t;}
function lerURL(f){return new Promise(function(ok,erro){var r=new FileReader();r.onload=function(){ok(r.result);};r.onerror=function(){erro(r.error);};r.readAsDataURL(f);});}
function carregarImg(url){return new Promise(function(ok,erro){var i=new Image();i.onload=function(){ok(i);};i.onerror=erro;i.src=url;});}
function reduzir(img,lado,tipo,q){
  var w=img.naturalWidth,h=img.naturalHeight,k=Math.min(1,lado/Math.max(w,h)),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));var x=c.getContext('2d');
  if(tipo==='image/jpeg'){x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);}
  x.drawImage(img,0,0,c.width,c.height);return c.toDataURL(tipo,q);
}
async function preparar(f,a){
  var url=await lerURL(f);
  if(ehImg(f.type)&&!/gif/i.test(f.type)){
    try{
      var img=await carregarImg(url);
      a.mini=reduzir(img,320,'image/jpeg',.72);
      // print grande: reduz o lado maior para 1920 px; fica com o menor entre PNG e JPEG
      if(Math.max(img.naturalWidth,img.naturalHeight)>1920||f.size>900*1024){
        var png=reduzir(img,1920,'image/png'),jpg=reduzir(img,1920,'image/jpeg',.88);
        var m=png.length<=jpg.length*1.6?png:jpg;
        if(m.length<url.length){url=m;a.tipo=m===png?'image/png':'image/jpeg';if(!/\.(png|jpe?g)$/i.test(a.nome)||a.tipo==='image/jpeg')a.nome=a.nome.replace(/\.[a-z0-9]+$/i,'')+(a.tipo==='image/png'?'.png':'.jpg');}
      }
    }catch(e){}
  }
  a.dados=url;a.tam=Math.round((url.length-url.indexOf(',')-1)*3/4);
}
async function adicionar(files){
  var L=[].slice.call(files||[]);if(!L.length)return;aviso('');
  for(var j=0;j<L.length;j++){
    var f=L[j];
    if(PEND.length>=ANX_QTD){aviso('Até '+ANX_QTD+' anexos por mensagem.');break;}
    if(f.size>ANX_MAX&&!ehImg(f.type)){aviso('“'+f.name+'” tem '+tamTxt(f.size)+': o limite é 8 MB por arquivo.');continue;}
    var nome=f.name&&f.name!=='image.png'?f.name:'print-'+new Date().toLocaleString('pt-BR').replace(/[\/:]/g,'-').replace(/,?\s+/g,'_')+'.png';
    var a={nome:nome,tipo:f.type||'application/octet-stream',tam:f.size,lendo:true};PEND.push(a);desenharPend();
    try{await preparar(f,a);delete a.lendo;
      if(a.tam>ANX_MAX){PEND.splice(PEND.indexOf(a),1);aviso('“'+a.nome+'” ficou com '+tamTxt(a.tam)+': o limite é 8 MB por arquivo.');}
    }catch(e){PEND.splice(PEND.indexOf(a),1);aviso('Não foi possível ler “'+a.nome+'”.');}
    desenharPend();
  }
  var t=$('fcTexto');if(t)t.focus();
}
// Ctrl+V de um print (ou arquivo copiado) na caixa de texto
function colar(e){var cd=e.clipboardData;if(!cd)return;var fs=[].slice.call(cd.files||[]);
  if(!fs.length&&cd.items)[].forEach.call(cd.items,function(it){if(it.kind==='file'){var f=it.getAsFile();if(f)fs.push(f);}});
  if(fs.length){e.preventDefault();adicionar(fs);}}
function tirar(i){PEND.splice(i,1);desenharPend();aviso('');}
async function abrirAnexo(msgId,i,bt){
  var m=MSGS.filter(function(x){return x.id===msgId;})[0],a=m&&m.anexos&&m.anexos[i];if(!a)return;
  // abre a janela já no clique (o navegador bloqueia janela aberta depois de esperar o download)
  var abre=ehImg(a.tipo)||/pdf/i.test(a.tipo),w=abre?window.open('','_blank'):null;
  if(bt)bt.classList.add('carregando');
  try{
    var url=await HubAuth.lerAnexo(a.id,a.partes),b=await (await fetch(url)).blob(),u=URL.createObjectURL(b);
    if(w){w.location.href=u;}else{var l=document.createElement('a');l.href=u;l.download=a.nome||'anexo';document.body.appendChild(l);l.click();l.remove();}
    setTimeout(function(){URL.revokeObjectURL(u);},60000);
  }catch(e){if(w)w.close();aviso('Não foi possível abrir o anexo: '+(e.code==='permission-denied'?'os anexos ainda não estão liberados.':(e.message||e)));}
  if(bt)bt.classList.remove('carregando');
}
function abrirConversa(c){ABERTA=c;PEND=[];VER='';desenhar(false);}
function voltar(){ABERTA=null;PEND=[];VER='';desenhar(false);}
async function apagar(){
  if(!ABERTA||!confirm('Apagar toda a conversa com '+ABERTA+'? Não dá para desfazer.'))return;
  try{await HubAuth.apagarConversa(ABERTA);ABERTA=null;desenhar(false);}catch(e){alert('Não foi possível apagar: '+(e.message||e));}
}
window.FaleConosco={init:init,abrir:abrir,fechar:fechar,enviar:enviar,tecla:tecla,altura:altura,abrirConversa:abrirConversa,voltar:voltar,apagar:apagar,
  adicionar:adicionar,colar:colar,tirar:tirar,abrirAnexo:abrirAnexo,alternarChamado:alternarChamado,verChamados:verChamados,irChamado:irChamado,status:status};
})();

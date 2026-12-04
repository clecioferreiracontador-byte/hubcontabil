/* ICV dos gestores (índice de custo sobre vendas) em tela própria, para empresas com CFG.icv (Centerfrio).
   ICV = soma das naturezas de saída marcadas / receita bruta.
   - Naturezas: todas as contas de despesa com movimento (compNatAll, nível CFG.naturezaNivel). O admin marca o padrão
     da empresa (ICV_CONTAS, vai na base publicada); o cliente pode marcar outras só no navegador dele (icvContasUsr).
     Sem escolha nenhuma vale a lista de CFG.icv.contas.
   - Centro de resultado e projeto: vêm do razão importado em Importações (colunas de centro de custo/resultado e de
     projeto, lidas por conciliacao/razao-leitor.js). Cada importação resume o razão em ICV_DIM['aaaa-mm'] =
     {cc:{nome:{r:receita bruta, g:{conta:valor}}}, pj:{...}}, publicado à parte no documento "icvdim".
   - Período e visão com/sem ajuste usam as mesmas regras do Comparativo (COMP.de, COMP.aj). */
(function(){
var S={modo:'all',de:0,ate:null,cc:'',pj:'',ver:'marc',busca:''};
var $=function(id){return document.getElementById(id);};
var SEM='(sem centro de resultado)',SEMPJ='(sem projeto)';

/* ---------- escolha das naturezas ---------- */
function usr(){try{var v=JSON.parse(localStorage.getItem('icvContasUsr')||'null');return Array.isArray(v)?v:null;}catch(e){return null;}}
window.icvContas=function(){
  if(!window.CFG||!CFG.icv)return [];
  if(!IS_ADMIN){var u=usr();if(u)return u;}
  return Array.isArray(ICV_CONTAS)?ICV_CONTAS:(CFG.icv.contas||[]);
};
function gravarSel(arr){
  if(IS_ADMIN){ICV_CONTAS=arr;if(typeof compSalvarBase==='function')compSalvarBase();mostrarPublicar();}
  else{try{localStorage.setItem('icvContasUsr',JSON.stringify(arr));}catch(e){}}
}
function mostrarPublicar(){var a=$('impSaveBtn'),b=$('impPubBtn');if(a)a.style.display='inline-block';if(b)b.style.display='inline-block';}
function marcar(c,on){var l=icvContas().slice(),i=l.indexOf(c);if(on&&i<0)l.push(c);if(!on&&i>=0)l.splice(i,1);gravarSel(l);render();}
function marcarVisiveis(on){
  var l=icvContas().slice();
  document.querySelectorAll('#icvNat input[data-c]').forEach(function(x){var c=x.getAttribute('data-c'),i=l.indexOf(c);if(on&&i<0)l.push(c);if(!on&&i>=0)l.splice(i,1);});
  gravarSel(l);render();
}
function padrao(){
  if(IS_ADMIN){if(!confirm('Voltar para a lista padrão de naturezas do ICV ('+(CFG.icv.contas||[]).length+' contas)?'))return;ICV_CONTAS=null;if(typeof compSalvarBase==='function')compSalvarBase();mostrarPublicar();}
  else{try{localStorage.removeItem('icvContasUsr');}catch(e){}}
  render();
}

/* ---------- razão → resumo por centro de resultado e projeto ---------- */
// termos da receita bruta (linha 6 da DRE), com sinal, para achar a receita de cada centro
function termosRB(){
  var out=[],vis={};
  (function walk(r,s){if(vis[r+'|'+s]>3)return;vis[r+'|'+s]=(vis[r+'|'+s]||0)+1;var x=DRE_RECIPE[r];if(!x)return;
    x.x.forEach(function(t){if(x.t==='L')out.push([String(t[0]),t[1]*s,t[2]||'DC']);else walk(t[0],t[1]*s);});})(6,1);
  return out;
}
function agregarRazao(linhas){
  var tem=linhas.some(function(l){return l.cc||l.pj;});
  if(!tem)return null;
  var NIV=(CFG&&CFG.naturezaNivel)||0,TR=termosRB(),novo={},ccs={},pjs={};
  linhas.forEach(function(l){
    if(!/^3/.test(l.conta))return;
    var M_=novo[l.mes]=novo[l.mes]||{cc:{},pj:{}};
    var rb=0;TR.forEach(function(t){if(l.conta.indexOf(t[0])===0)rb+=t[1]*(t[2]==='CD'?l.cred-l.deb:l.deb-l.cred);});
    var c=NIV&&l.conta.split('.').length>NIV?l.conta.split('.').slice(0,NIV).join('.'):l.conta,v=l.deb-l.cred;
    [['cc',l.cc||SEM,ccs],['pj',l.pj||SEMPJ,pjs]].forEach(function(d){
      var o=M_[d[0]][d[1]]=M_[d[0]][d[1]]||{r:0,g:{}};d[2][d[1]]=1;
      if(rb)o.r+=rb;else o.g[c]=(o.g[c]||0)+v;
    });
  });
  Object.keys(novo).forEach(function(m){['cc','pj'].forEach(function(k){Object.keys(novo[m][k]).forEach(function(n){var o=novo[m][k][n];o.r=Math.round(o.r*100)/100;
    Object.keys(o.g).forEach(function(c){o.g[c]=Math.round(o.g[c]*100)/100;if(!o.g[c])delete o.g[c];});});});ICV_DIM[m]=novo[m];});
  return {meses:Object.keys(novo).sort(),cc:Object.keys(ccs).filter(function(n){return n!==SEM;}).length,pj:Object.keys(pjs).filter(function(n){return n!==SEMPJ;}).length};
}

/* ---------- cálculo ---------- */
function noPeriodo(de,fn){var o=COMP.de;COMP.de=de;try{return fn();}finally{COMP.de=o;}}
function chave(ano,i){return ano+'-'+String(i+1).padStart(2,'0');}
// gastos por natureza e receita de um centro/projeto no período (ano atual = a, anterior = b)
function dimPeriodo(tipo,nome,de,ate){
  var g={},ra=0,rb=0,tem={a:false,b:false};
  [[DRE_ANO,'a'],[String(+DRE_ANO-1),'b']].forEach(function(p){
    for(var i=de;i<=ate;i++){var D_=ICV_DIM[chave(p[0],i)];if(!D_)continue;tem[p[1]]=true;var o=D_[tipo]&&D_[tipo][nome];if(!o)continue;
      if(p[1]==='a')ra+=o.r;else rb+=o.r;
      Object.keys(o.g).forEach(function(c){(g[c]=g[c]||{a:0,b:0})[p[1]]+=o.g[c];});}
  });
  return {g:g,ra:ra,rb:rb,tem:tem};
}
function nomesDim(tipo){
  var s={};Object.keys(ICV_DIM).forEach(function(m){Object.keys(ICV_DIM[m][tipo]||{}).forEach(function(n){s[n]=1;});});
  return Object.keys(s).sort(function(a,b){return (a.charAt(0)==='('?1:0)-(b.charAt(0)==='('?1:0)||a.localeCompare(b,'pt-BR',{numeric:true});});
}
function mesesBase(){return Object.keys(BALHIST).map(Number).filter(function(i){return BALHIST[i];}).sort(function(a,b){return a-b;});}

/* ---------- tela ---------- */
var N=function(v){return v===null||v===undefined||!isFinite(v)?'–':relN(v/1000,1);};
var P=function(v){return v===null||!isFinite(v)?'–':(v>=0?'+':'')+(v*100).toFixed(1).replace('.',',')+'%';};
var pc=function(v,b){return v===null||v===undefined||!b?'–':(v/b*100).toFixed(2).replace('.',',')+'%';};
var esc=function(t){return relEsc(t==null?'':String(t));};
function montar(){
  if(!window.CFG||!CFG.icv||$('page-icv'))return;
  var ref=document.querySelector('.nav-item[onclick*="setPage(\'comp\'"]')||document.querySelector('.nav-item[onclick*="setPage(\'dre\'"]');if(!ref)return;
  var nav=document.createElement('div');nav.className='nav-item';nav.setAttribute('onclick',"setPage('icv',this)");
  nav.innerHTML='<svg class="niv" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="5.8" stroke="currentColor" stroke-width="1.4"/><path d="M8 8V2.2M8 8l4.6 3.4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>ICV dos gestores';
  ref.parentNode.insertBefore(nav,ref.nextSibling);
  var sec=document.createElement('section');sec.id='page-icv';sec.className='page';
  sec.innerHTML='<div class="fbar"><span class="fl">Período:</span><select class="fs" id="icvPer" onchange="ICV.per(this.value)"></select>'+
    '<span id="icvRange" style="display:none;align-items:center;gap:6px"><span class="fl">de:</span><select class="fs" id="icvDe" onchange="ICV.de(+this.value)"></select><span class="fl">até:</span><select class="fs" id="icvAte" onchange="ICV.ate(+this.value)"></select></span>'+
    '<span class="fl">Centro de resultado:</span><select class="fs" id="icvCC" onchange="ICV.cc(this.value)"></select>'+
    '<span class="fl">Projeto:</span><select class="fs" id="icvPJ" onchange="ICV.pj(this.value)"></select>'+
    '<span class="fl">Visão:</span><select class="fs" id="icvVisao" onchange="COMP.aj=this.value===\'com\';ICV.render()"><option value="sem">Sem ajuste</option><option value="com">Com ajuste</option></select></div>'+
    '<div style="margin:18px 0 12px"><div class="ptitle">ICV dos gestores</div><div class="psub" id="icvSub"></div></div><div id="icvBox"></div>';
  var pg=$('page-comp')||$('page-dre');pg.parentNode.insertBefore(sec,pg.nextSibling);
}
function render(){
  var box=$('icvBox');if(!box)return;
  var meses=mesesBase();
  if(!meses.length){box.innerHTML='<p class="muted" style="padding:16px">Importe os balancetes do ano em Área técnica › Importações.</p>';return;}
  var ult=meses[meses.length-1];
  if(S.modo==='all'){S.de=0;S.ate=ult;}
  if(S.ate===null||meses.indexOf(S.ate)<0)S.ate=ult;
  if(!(S.de>=0&&S.de<=S.ate))S.de=0;
  var de=S.de,ate=S.ate,ano=DRE_ANO,anoA=String(+DRE_ANO-1);
  // filtros
  var sp=$('icvPer');sp.innerHTML='<option value="all">Acumulado (Jan–'+M[ult]+')</option><option value="range">Escolher período…</option>'+meses.map(function(i){return '<option value="'+i+'">'+MF[i]+'</option>';}).join('');
  sp.value=S.modo==='m'?String(ate):S.modo;
  $('icvRange').style.display=S.modo==='range'?'inline-flex':'none';
  $('icvDe').innerHTML=meses.filter(function(i){return i<=ate;}).map(function(i){return '<option value="'+i+'"'+(i===de?' selected':'')+'>'+M[i]+'</option>';}).join('');
  $('icvAte').innerHTML=meses.filter(function(i){return i>=de;}).map(function(i){return '<option value="'+i+'"'+(i===ate?' selected':'')+'>'+M[i]+'</option>';}).join('');
  var CCs=nomesDim('cc'),PJs=nomesDim('pj');
  if(S.cc&&CCs.indexOf(S.cc)<0)S.cc='';if(S.pj&&PJs.indexOf(S.pj)<0)S.pj='';
  var opt=function(l,v,t){return '<option value="">'+t+'</option>'+l.map(function(n){return '<option value="'+esc(n)+'"'+(n===v?' selected':'')+'>'+esc(n)+'</option>';}).join('');};
  $('icvCC').innerHTML=opt(CCs,S.cc,CCs.length?'Todos':'— importe o razão —');$('icvCC').disabled=!CCs.length;
  $('icvPJ').innerHTML=opt(PJs,S.pj,PJs.length?'Todos':'— importe o razão —');$('icvPJ').disabled=!PJs.length;
  $('icvVisao').value=COMP.aj?'com':'sem';
  var per=noPeriodo(de,function(){return compPer(ate);});
  // dados do período: total da empresa ou de um centro/projeto
  var natT=noPeriodo(de,function(){return compNatAll(ate);}),rbT=noPeriodo(de,function(){return compAtual(6,ate);}),rbTA=noPeriodo(de,function(){return compAnt(6,ate);});
  var filtro=S.cc?['cc',S.cc]:S.pj?['pj',S.pj]:null,nat=natT,rb=rbT,rbA=rbTA,baseLbl='receita bruta',temB=!!ANT;
  if(filtro){
    var d=dimPeriodo(filtro[0],filtro[1],de,ate);nat=d.g;temB=d.tem.b;
    if(d.ra>0.5){rb=d.ra;rbA=d.rb>0.5?d.rb:null;baseLbl='receita bruta do '+(filtro[0]==='cc'?'centro':'projeto');}
    else{baseLbl='receita bruta da empresa';rbA=temB?rbTA:null;}
  }
  var sel=icvContas(),selSet={};sel.forEach(function(c){selSet[c]=1;});
  var ta=0,tb=0;sel.forEach(function(c){var x=nat[c];if(x){ta+=x.a;tb+=x.b;}});
  var icvA=rb?ta/rb:null,icvB=rbA&&temB?tb/rbA:null,meta=ICV_META!==null?ICV_META:icvB;
  var cls=icvA===null||meta===null?'':icvA<=meta?'ok':icvA<=meta*1.05?'at':'rs';
  $('icvSub').textContent=(de?'Período ':'Acumulado ')+per+' · '+ano+' × '+anoA+(filtro?' · '+(filtro[0]==='cc'?'centro de resultado ':'projeto ')+filtro[1]:' · empresa toda')+' · '+sel.length+' natureza(s) no cálculo · ICV = saídas marcadas ÷ '+baseLbl;
  var h='<div class="comp-ind" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">'+
    '<div class="comp-k '+cls+'"><div class="t">ICV (saídas dos gestores / '+baseLbl+')</div><div class="v"><span class="a">'+anoA+'<b>'+(temB?pc(tb,rbA):'–')+'</b></span><span>'+ano+'<b>'+pc(ta,rb)+'</b></span></div><div class="f">'+(meta===null?'':'Meta: '+(meta*100).toFixed(2).replace('.',',')+'% '+(ICV_META===null?'(ICV de '+anoA+')':''))+'</div></div>'+
    '<div class="comp-k"><div class="t">Saídas dos gestores</div><div class="v"><span class="a">'+anoA+'<b>'+(temB?N(tb):'–')+'</b></span><span>'+ano+'<b>'+N(ta)+'</b></span></div><div class="f">R$ mil · '+(temB?P(tb?ta/tb-1:null):'–')+' contra a receita '+(rbA?P(rb/rbA-1):'–')+'</div></div>'+
    '<div class="comp-k"><div class="t">'+(baseLbl.charAt(0).toUpperCase()+baseLbl.slice(1))+'</div><div class="v"><span class="a">'+anoA+'<b>'+N(rbA)+'</b></span><span>'+ano+'<b>'+N(rb)+'</b></span></div><div class="f">R$ mil</div></div>'+
    '<div class="comp-k adm-only"><div class="t">Meta do ICV</div><div class="f" style="margin-top:6px"><input class="fs" id="icvMetaIn2" style="width:90px" placeholder="'+(icvB!==null?(icvB*100).toFixed(2).replace('.',','):'')+'" value="'+(ICV_META!==null?(ICV_META*100).toFixed(2).replace('.',','):'')+'"> % <button class="fs" onclick="ICV.meta()">Salvar meta</button></div><div class="f">Em branco: usa o ICV de '+anoA+'.</div></div></div>';
  // por centro de resultado e por projeto
  var tabDim=function(tipo,tit,lista,sem){
    if(!lista.length)return '<div class="comp-sec">'+tit+'</div><div class="comp-nota">Sem dados: importe o razão com a coluna de '+(tipo==='cc'?'centro de custo/resultado':'projeto')+' em Área técnica › Importações › Importação do Razão. O ICV usa as mesmas naturezas marcadas abaixo.</div>';
    var L=lista.map(function(n){var d=dimPeriodo(tipo,n,de,ate),a=0,b=0;sel.forEach(function(c){var x=d.g[c];if(x){a+=x.a;b+=x.b;}});return {n:n,a:a,b:b,ra:d.ra,rb:d.rb,tb:d.tem.b};})
      .filter(function(x){return Math.abs(x.a)>0.5||Math.abs(x.b)>0.5||x.ra>0.5;}).sort(function(x,y){return y.a-x.a;});
    var sa=L.reduce(function(s,x){return s+x.a;},0),sb=L.reduce(function(s,x){return s+x.b;},0),tB=L.some(function(x){return x.tb;});
    return '<div class="comp-sec">'+tit+'</div><div class="tw"><table class="dt comp-t comp-rk"><thead><tr><th style="text-align:left">'+(tipo==='cc'?'Centro de resultado':'Projeto')+'</th>'+(tB?'<th>Saídas '+anoA+'</th>':'')+'<th>Saídas '+ano+'</th><th>% das saídas</th><th>Receita bruta '+ano+'</th><th>ICV próprio</th>'+(tB?'<th>ICV próprio '+anoA+'</th>':'')+'<th>Peso no ICV da empresa</th></tr></thead><tbody>'+
      L.map(function(x){return '<tr class="icv-lk" onclick="ICV.'+tipo+'(this.getAttribute(\'data-n\'))" data-n="'+esc(x.n)+'"><td style="text-align:left">'+esc(x.n)+'</td>'+(tB?'<td>'+N(x.b)+'</td>':'')+'<td>'+N(x.a)+'</td><td>'+(sa?(x.a/sa*100).toFixed(1).replace('.',',')+'%':'–')+'</td><td>'+(x.ra>0.5?N(x.ra):'–')+'</td><td>'+(x.ra>0.5?pc(x.a,x.ra):'–')+'</td>'+(tB?'<td>'+(x.rb>0.5?pc(x.b,x.rb):'–')+'</td>':'')+'<td>'+pc(x.a,rbT)+'</td></tr>';}).join('')+
      '<tr class="rt"><td style="text-align:left">Total</td>'+(tB?'<td>'+N(sb)+'</td>':'')+'<td>'+N(sa)+'</td><td>100%</td><td></td><td></td>'+(tB?'<td></td>':'')+'<td>'+pc(sa,rbT)+'</td></tr></tbody></table></div>'+
      '<div class="comp-nota" style="margin-top:4px">Clique numa linha para ver o ICV só daquele '+(tipo==='cc'?'centro':'projeto')+'. ICV próprio = saídas ÷ receita bruta lançada no próprio '+(tipo==='cc'?'centro':'projeto')+'. Peso = saídas ÷ receita bruta da empresa. Valores do razão (sem os ajustes gerenciais).</div>';
  };
  if(!S.cc&&!S.pj){
    h+='<div class="comp-sec">ICV por centro de resultado e por projeto — '+per+'</div><div class="icv-g"><div class="comp-ch" style="height:'+Math.max(220,Math.min(CCs.length,12)*30+60)+'px"><canvas id="icvChCC"></canvas></div><div class="comp-ch" style="height:'+Math.max(220,Math.min(PJs.length,12)*30+60)+'px"><canvas id="icvChPJ"></canvas></div></div>';
    h+=tabDim('cc','ICV por centro de resultado',CCs)+tabDim('pj','ICV por projeto',PJs);
  }else{
    h+='<div class="comp-nota" style="margin:2px 0 6px"><a href="#" onclick="ICV.cc(\'\');ICV.pj(\'\');return false">← Voltar ao ICV da empresa toda</a></div>';
  }
  // naturezas (marcar quais entram)
  var lista=Object.keys(nat).filter(function(c){var x=nat[c];return Math.abs(x.a)>0.5||Math.abs(x.b)>0.5||selSet[c];}).concat(sel.filter(function(c){return !nat[c];}));
  var bs=S.busca.trim().toLowerCase();
  var vis=lista.filter(function(c){return (S.ver==='todas'||selSet[c])&&(!bs||(c+' '+(CONTA_NOMES[c]||'')+' '+compGrupoNat(c)).toLowerCase().indexOf(bs)>=0);})
    .map(function(c){var x=nat[c]||{a:0,b:0};return {c:c,a:x.a,b:x.b,on:!!selSet[c]};}).sort(function(x,y){return (y.on-x.on)||(y.a-x.a);});
  var nSel=lista.filter(function(c){return selSet[c];}).length;
  h+='<div class="comp-sec">Naturezas de saída do cálculo — '+nSel+' de '+lista.length+' marcadas</div>'+
    '<div class="comp-nota" style="margin:-4px 0 8px">Todas as contas de despesa com movimento no período. Marque as que entram no ICV. '+(IS_ADMIN?'A sua escolha vira o padrão da empresa: publique a base em Área técnica › Importações para os clientes verem.':'A sua escolha fica só neste navegador.')+'</div>'+
    '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><input class="fs" id="icvBusca" placeholder="Buscar natureza, conta ou grupo" style="min-width:240px" value="'+esc(S.busca)+'" oninput="ICV.busca(this.value)">'+
    '<select class="fs" onchange="ICV.ver(this.value)"><option value="marc"'+(S.ver==='marc'?' selected':'')+'>Mostrar só as marcadas</option><option value="todas"'+(S.ver==='todas'?' selected':'')+'>Mostrar todas</option></select>'+
    '<button class="fs" onclick="ICV.marcarVisiveis(true)">Marcar as visíveis</button><button class="fs" onclick="ICV.marcarVisiveis(false)">Desmarcar as visíveis</button><button class="fs" onclick="ICV.padrao()">Voltar ao padrão</button></div>'+
    '<div class="tw"><table class="dt comp-t comp-rk" id="icvNat"><thead><tr><th>No ICV</th><th style="text-align:left">Natureza</th><th style="text-align:left">Conta</th><th style="text-align:left">Grupo</th><th>'+anoA+'</th><th>'+ano+'</th><th>Var. R$</th><th>Var. %</th><th>% '+anoA+'</th><th>% '+ano+'</th><th>Var. p.p.</th></tr></thead><tbody>'+
    vis.map(function(x){var vp=x.b>0.5?x.a/x.b-1:null,pp=rb&&rbA&&temB?(x.a/rb-x.b/rbA)*100:null;
      return '<tr'+(x.on?'':' class="icv-off"')+'><td><input type="checkbox" data-c="'+x.c+'"'+(x.on?' checked':'')+' onchange="ICV.marcar(this.getAttribute(\'data-c\'),this.checked)" aria-label="Incluir '+esc(CONTA_NOMES[x.c]||x.c)+' no ICV"></td><td style="text-align:left">'+esc(CONTA_NOMES[x.c]||'')+'</td><td style="text-align:left">'+x.c+'</td><td style="text-align:left">'+esc(compGrupoNat(x.c))+'</td><td>'+(temB?N(x.b):'–')+'</td><td>'+N(x.a)+'</td><td>'+(temB?N(x.a-x.b):'–')+'</td><td'+(temB&&vp!==null&&rbA&&vp>rb/rbA-1?' class="comp-up"':'')+'>'+(temB?P(vp):'–')+'</td><td>'+(temB?pc(x.b,rbA):'–')+'</td><td>'+pc(x.a,rb)+'</td><td>'+(pp!==null?(pp>=0?'+':'')+pp.toFixed(2).replace('.',','):'–')+'</td></tr>';}).join('')+
    (vis.length?'':'<tr><td colspan="11" class="muted" style="text-align:center;padding:14px">Nenhuma natureza'+(S.ver==='marc'?' marcada':'')+(bs?' com “'+esc(S.busca)+'”':'')+'.</td></tr>')+
    '<tr class="rt"><td></td><td style="text-align:left">Total das naturezas marcadas</td><td></td><td></td><td>'+(temB?N(tb):'–')+'</td><td>'+N(ta)+'</td><td>'+(temB?N(ta-tb):'–')+'</td><td>'+(temB?P(tb?ta/tb-1:null):'–')+'</td><td>'+(temB?pc(tb,rbA):'–')+'</td><td>'+pc(ta,rb)+'</td><td>'+(icvA!==null&&icvB!==null?((icvA-icvB)*100>=0?'+':'')+((icvA-icvB)*100).toFixed(2).replace('.',','):'–')+'</td></tr></tbody></table></div>';
  var foco=document.activeElement&&document.activeElement.id==='icvBusca',pos=foco?document.activeElement.selectionStart:0;
  box.innerHTML=h;
  if(foco){var bi=$('icvBusca');bi.focus();try{bi.setSelectionRange(pos,pos);}catch(e){}}
  // gráficos: ICV próprio (ou peso) por centro e por projeto
  if(!S.cc&&!S.pj&&window.Chart&&typeof mkC==='function'){
    [['cc','icvChCC',CCs,'ICV por centro de resultado'],['pj','icvChPJ',PJs,'ICV por projeto']].forEach(function(z){
      if(!z[2].length||!$(z[1]))return;
      var L=z[2].map(function(n){var d=dimPeriodo(z[0],n,de,ate),a=0;sel.forEach(function(c){var x=d.g[c];if(x)a+=x.a;});return {n:n,a:a,v:d.ra>0.5?a/d.ra*100:(rbT?a/rbT*100:0)};})
        .filter(function(x){return Math.abs(x.a)>0.5;}).sort(function(x,y){return y.v-x.v;}).slice(0,12);
      var o=bopt('pct',false);o.indexAxis='y';o.scales.x.ticks.callback=function(v){return v+'%';};o.scales.y.ticks.callback=function(i){var t=L[i]?L[i].n:'';return t.length>34?t.slice(0,33)+'…':t;};
      o.plugins.title={display:true,text:z[3]+' (% da receita bruta)',color:'#A0B0BE',font:{size:12}};
      mkC(z[1],'bar',L.map(function(x){return x.n;}),[{label:'ICV',data:L.map(function(x){return +x.v.toFixed(2);}),backgroundColor:'#C9A84C',borderRadius:3}],o);
    });
  }
}
function salvarMeta(){var v=($('icvMetaIn2').value||'').trim();ICV_META=v?parseBR(v)/100:null;if(typeof compSalvarBase==='function')compSalvarBase();mostrarPublicar();render();}
window.ICV={montar:montar,render:render,agregarRazao:agregarRazao,marcar:marcar,marcarVisiveis:marcarVisiveis,padrao:padrao,meta:salvarMeta,
  per:function(v){if(v==='all'){S.modo='all';}else if(v==='range'){S.modo='range';}else{S.modo='m';S.de=+v;S.ate=+v;}render();},
  de:function(v){S.de=v;render();},ate:function(v){S.ate=v;render();},
  cc:function(v){S.cc=v||'';if(v)S.pj='';render();},pj:function(v){S.pj=v||'';if(v)S.cc='';render();},
  ver:function(v){S.ver=v;render();},busca:function(v){S.busca=v;render();}};
montar();
})();

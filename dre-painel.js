/* Painel lateral da DRE: clique num valor (ou no nome da linha) para ver, ao lado da tabela,
   - as contas/linhas que compõem o valor (clicáveis, com "voltar"),
   - o histórico mensal do ano (clicar no mês ou no acumulado troca o período),
   - os lançamentos do razão que formam o valor, com filtro por conta, texto (histórico/lote/valor), data e valor,
     e ordem por data ou por maiores valores.
   Usa os dados que já estão na página (DTREE, D, DRE_RECIPE, BALHIST, CFG.dreLayout) e o razão do HubDB
   (importado em Área técnica › Importações ou no Book; o cliente pode carregar o razão publicado pela Audicon). */
(function(){
var P=null,M12=[0,1,2,3,4,5,6,7,8,9,10,11];
var $=function(id){return document.getElementById(id);};
var esc=function(t){return String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');};
var f2=function(v){return (v||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});};
var rd=function(v){return Math.round((v||0)*100)/100;};
var mesKey=function(i){return DRE_ANO+'-'+String(i+1).padStart(2,'0');};
var temV=function(v,i){return !!v&&v[i]!==undefined&&v[i]!==null&&(typeof numMeses==='undefined'||i<numMeses||(CFG&&CFG.dreLayout));};
var efeito=function(cods,conta,d,c){var v=0,hit=false;cods.forEach(function(k){if(conta.indexOf(k.code)===0){hit=true;v+=((k.op==='CD')?(c-d):(d-c))*k.sign;}});return hit?v:null;};

/* ---------- itens (o que o painel mostra) ---------- */
function itemArvore(r){
  var no=acharNo(DTREE,r);if(!no)return null;
  var bk=typeof dreBkNo==='function'?dreBkNo(r):'rl';
  var kids=(no.c||[]).map(function(k){return {l:k.l,v:k.v,abrir:function(){return itemArvore(k.r);}};});
  // linha de total sem linhas-filhas na tabela (ex.: receita líquida = receita bruta − deduções): as linhas da fórmula
  var rc=DRE_RECIPE[r];
  if(!kids.length&&rc&&rc.t==='C'){
    var termos=rc.x.map(function(t){return {no:acharNo(DTREE,t[0]),s:t[1]};});
    if(termos.every(function(t){return t.no;}))kids=termos.map(function(t){return {l:t.no.l,v:t.no.v.map(function(x){return x===undefined?x:x*t.s;}),abrir:function(){return itemArvore(t.no.r);}};});
  }
  return {chave:'t:'+r,titulo:no.l,cod:'',v:no.v,cods:dreCodigos(r),base:D[bk],baseNome:bk==='rb'?'receita bruta':'receita líquida',kids:kids};
}
function layoutRows(){var R=dreLayoutCalc();return R;}
function itemLayoutGrupo(code){
  var R=layoutRows(),r=R.rows.filter(function(x){return x.tipo==='g'&&x.code===code;})[0];if(!r)return null;
  var solo=r.kids.length===1&&r.kids[0].code===r.code;
  return {chave:'g:'+code,titulo:r.l,cod:r.code,v:r.v,cods:[{code:r.code,sign:1,op:'CD'}],base:R.base,baseNome:'faturamento líquido',
    kids:solo?[]:r.kids.map(function(k){return {l:k.code+' · '+k.l,v:k.v,abrir:function(){return itemLayoutConta(k.code);}};})};
}
function itemLayoutConta(code){
  var R=layoutRows(),k=null;R.rows.forEach(function(r){(r.kids||[]).forEach(function(x){if(x.code===code)k=x;});});if(!k)return null;
  return {chave:'k:'+code,titulo:k.l,cod:k.code,v:k.v,cods:[{code:k.code,sign:1,op:'CD'}],base:R.base,baseNome:'faturamento líquido',kids:[]};
}
function itemLayoutTotal(ix){
  var R=layoutRows(),r=R.rows[ix];if(!r||r.tipo!=='t')return null;
  var porChave=function(key){for(var j=0;j<R.rows.length;j++){var x=R.rows[j];if((x.tipo==='g'&&x.code===key)||(x.tipo==='t'&&x.key===key))return {x:x,j:j};}return null;};
  var kids=[],cods=[];
  (r.f||[]).forEach(function(key){var a=porChave(key);if(!a)return;
    kids.push({l:(a.x.tipo==='g'?a.x.code+' · ':'')+a.x.l,v:a.x.v,abrir:a.x.tipo==='g'?function(){return itemLayoutGrupo(a.x.code);}:function(){return itemLayoutTotal(a.j);}});
    var it=a.x.tipo==='g'?itemLayoutGrupo(a.x.code):itemLayoutTotal(a.j);if(it)cods=cods.concat(it.cods);});
  return {chave:'x:'+ix,titulo:r.l,cod:r.code||'',v:r.v,cods:cods,base:R.base,baseNome:'faturamento líquido',kids:kids};
}
function criarItem(tipo,id){
  if(tipo==='t')return itemArvore(+id);
  if(tipo==='g')return itemLayoutGrupo(String(id));
  if(tipo==='k')return itemLayoutConta(String(id));
  if(tipo==='x')return itemLayoutTotal(+id);
  return null;
}

/* ---------- abrir / fechar ---------- */
function abrir(tipo,id,per){
  var it=criarItem(tipo,id);if(!it)return;
  if(per===undefined||per===null)per=(window.DRE_CI&&DRE_CI.length===1)?DRE_CI[0]:'all';
  if(per!=='all'&&!temV(it.v,per))per='all';
  P={it:it,per:per,pilha:[],lin:null,fil:{conta:'',txt:'',de:'',ate:'',vmin:'',vmax:'',ord:'data'}};
  var d=$('drePainel');d.classList.add('on');d.setAttribute('aria-hidden','false');
  document.body.classList.add('dp-aberto');
  render();
}
function fechar(){var d=$('drePainel');if(!d)return;d.classList.remove('on');d.setAttribute('aria-hidden','true');document.body.classList.remove('dp-aberto');P=null;}
function filho(k){var it=P.it.kids[k];if(!it)return;var nx=it.abrir();if(!nx)return;P.pilha.push({it:P.it,per:P.per});P.it=nx;P.lin=null;P.fil.conta='';if(P.per!=='all'&&!temV(nx.v,P.per))P.per='all';render();}
function voltar(){var a=P.pilha.pop();if(!a)return;P.it=a.it;P.per=a.per;P.lin=null;P.fil.conta='';render();}
function periodo(per){P.per=per;P.lin=null;render();}

/* ---------- valores ---------- */
function mesesDo(it,per){return per==='all'?M12.filter(function(i){return temV(it.v,i);}):[per];}
function soma(v,meses){return meses.reduce(function(s,i){return s+(temV(v,i)?v[i]:0);},0);}
// contas analíticas e o valor de cada uma no período, na mesma base da DRE: movimento do balancete guardado no mês
// (BALHIST._mov); sem ele, o balancete do mesmo mês no Book (HubDB 'balancete:aaaa-mm', só contas analíticas); por
// último o razão. Mês sem nenhuma das três fontes fica em it._semFonte (a soma das contas não fecha com a linha).
function contasDoItem(it,meses,info,bals){
  var out={},desc={},sem=[];
  meses.forEach(function(i){
    var mv=BALHIST[i]&&BALHIST[i]._mov,bk=bals&&bals[i],ag=info&&info.agg&&info.agg[mesKey(i)],src=[];
    if(mv)src=Object.keys(mv).map(function(c){return [c,mv[c][0],mv[c][1]];});
    else if(bk){var ks=Object.keys(bk);src=ks.filter(function(c){return !ks.some(function(o){return o!==c&&o.indexOf(c+'.')===0;});}).map(function(c){if(bk[c].desc&&!desc[c])desc[c]=bk[c].desc;return [c,+bk[c].d||0,+bk[c].c||0];});}
    else if(ag)src=Object.keys(ag).map(function(c){return [c,ag[c].d,ag[c].c];});
    else sem.push(i);
    src.forEach(function(x){var v=efeito(it.cods,x[0],x[1],x[2]);if(v!==null)out[x[0]]=(out[x[0]]||0)+v;});
  });
  it._semFonte=sem;
  return Object.keys(out).filter(function(c){return Math.abs(out[c])>=0.005;}).sort(function(a,b){return a.localeCompare(b,'pt',{numeric:true});})
    .map(function(c){return {c:c,v:rd(out[c]),n:CONTA_NOMES[c]||(info&&info.desc&&info.desc[c])||desc[c]||''};});
}

/* ---------- desenho ---------- */
function render(){
  var it=P.it,per=P.per,meses=mesesDo(it,per),val=soma(it.v,meses);
  var perLbl=per==='all'?(meses.length?'Acumulado '+M[meses[0]]+'–'+M[meses[meses.length-1]]+'/'+DRE_ANO:'Acumulado '+DRE_ANO):MF[per]+'/'+DRE_ANO;
  var h='<div class="dp-top"><div class="dp-tit">'+esc(it.titulo)+'</div><button type="button" class="dp-x" onclick="DrePainel.fechar()" title="Fechar (Esc)" aria-label="Fechar">×</button></div><div class="dp-corpo">';
  if(P.pilha.length)h+='<a href="#" class="dp-volta" onclick="DrePainel.voltar();return false">‹ Voltar para '+esc(P.pilha[P.pilha.length-1].it.titulo)+'</a>';
  h+='<div class="dp-per">'+esc(perLbl)+(it.cod?' · '+esc(it.cod):'')+'</div><div class="dp-val'+(val<0?' neg':'')+'">R$ '+f2(val)+'</div>';
  // composição
  h+='<div class="dp-sec">Contas que compõem o valor</div><div id="dpComp">';
  if(it.kids.length){
    var tot=0;
    h+=it.kids.map(function(k,ix){var v=soma(k.v,meses);tot+=v;return '<div class="dp-lin"><a href="#" onclick="DrePainel.filho('+ix+');return false">'+esc(k.l)+'</a><b class="'+(v<0?'neg':'')+'">'+f2(v)+'</b></div>';}).join('');
    h+='<div class="dp-lin dp-tot"><span>Total das contas</span><b class="'+(tot<0?'neg':'')+'">'+f2(tot)+'</b></div>';
    h+=Math.abs(tot-val)<0.5?'<div class="dp-ok">✓ A soma fecha com o valor da linha. Clique numa conta para abrir o detalhe.</div>':'<div class="dp-av">Diferença de '+f2(val-tot)+' entre a soma e o valor da linha.</div>';
    h+='</div>';
  }else h+='<div class="dp-nota">Carregando as contas…</div></div>';
  // histórico
  var vs=M12.filter(function(i){return temV(it.v,i);}),mx=vs.reduce(function(m,i){return Math.max(m,Math.abs(it.v[i]));},0)||1;
  h+='<div class="dp-sec">Histórico mensal · '+DRE_ANO+'</div>';
  h+=vs.map(function(i){var v=it.v[i];return '<div class="dp-lin dp-h'+(per===i?' sel':'')+'"><a href="#" onclick="DrePainel.periodo('+i+');return false">'+M[i]+'/'+DRE_ANO+'</a><span class="dp-bar"><i class="'+(v<0?'neg':'')+'" style="width:'+(Math.abs(v)/mx*100).toFixed(1)+'%"></i></span><b class="'+(v<0?'neg':'')+'">'+f2(v)+'</b></div>';}).join('');
  var ac=soma(it.v,vs);
  h+='<div class="dp-lin dp-h dp-tot'+(per==='all'?' sel':'')+'"><a href="#" onclick="DrePainel.periodo(\'all\');return false">Acumulado</a><span class="dp-bar"></span><b class="'+(ac<0?'neg':'')+'">'+f2(ac)+'</b></div>';
  h+='<div class="dp-nota">Clique no mês (ou no acumulado) para ver os lançamentos do período.</div>';
  if(it.base){var b=soma(it.base,meses);if(b)h+='<div class="dp-nota">Análise vertical: '+(val/b*100).toFixed(2).replace('.',',')+'% da '+it.baseNome+'.</div>';}
  // razão
  h+='<div class="dp-sec">Lançamentos do razão que compõem o valor</div><div id="dpRaz"><div class="dp-nota">Carregando…</div></div>';
  h+='</div>';
  $('drePainel').innerHTML='<div class="dp-fundo" onclick="DrePainel.fechar()"></div><aside class="dp-box" role="dialog" aria-label="Detalhe da linha da DRE">'+h+'</aside>';
  carregar(meses);
}
async function carregar(meses){
  var it=P.it,eu=P;
  var info=null;try{info=window.HubDB?await HubDB.getMeta('razao'):null;}catch(e){}
  // balancete de cada mês no Book: base das contas quando o mês não guarda o movimento por conta (NHD)
  var bals={};
  if(window.HubDB)for(var bi=0;bi<meses.length;bi++){var mi=meses[bi];if(BALHIST[mi]&&BALHIST[mi]._mov)continue;
    try{var bb=await HubDB.getMeta('balancete:'+mesKey(mi));if(bb&&bb.contas)bals[mi]=bb.contas;}catch(e){}}
  if(P!==eu)return;
  // composição sem linhas-filhas: as contas analíticas
  if(!it.kids.length){
    var cs=contasDoItem(it,meses,info,bals),val=soma(it.v,meses),tot=cs.reduce(function(s,x){return s+x.v;},0),h='';
    if(cs.length){
      h=cs.map(function(x){return '<div class="dp-lin"><a href="#" onclick="DrePainel.conta(\''+x.c+'\');return false" title="Filtrar os lançamentos desta conta">'+esc(x.c+(x.n?' · '+x.n:''))+'</a><b class="'+(x.v<0?'neg':'')+'">'+f2(x.v)+'</b></div>';}).join('');
      h+='<div class="dp-lin dp-tot"><span>Total das contas</span><b class="'+(tot<0?'neg':'')+'">'+f2(tot)+'</b></div>';
      h+=Math.abs(tot-val)<0.5?'<div class="dp-ok">✓ A soma das contas fecha com o valor da linha.</div>':'<div class="dp-av">As contas somam '+f2(tot)+'; a linha mostra '+f2(val)+' (diferença de '+f2(val-tot)+').'+
        (it._semFonte&&it._semFonte.length?' Sem o balancete no Book nem o razão de '+it._semFonte.map(function(i){return M[i]+'/'+DRE_ANO;}).join(', ')+': importe o balancete desses meses em Importações.':' Confira se o balancete do Book é o mesmo que gerou a DRE (reimporte o balancete do mês).')+'</div>';
      // lançamentos: só os meses com razão neste navegador abrem ao clicar na conta
      var semRaz=meses.filter(function(i){return !(info&&info.agg&&info.agg[mesKey(i)]);});
      if(semRaz.length)h+='<div class="dp-av">Razão não importado neste navegador para '+semRaz.map(function(i){return M[i]+'/'+DRE_ANO;}).join(', ')+
        ': os valores acima vêm do balancete, mas os lançamentos desses meses não abrem. Importe o razão deles em Área técnica › Importações › Razão.</div>';
    }else h='<div class="dp-nota">'+(it.cods.length?'Contas da linha: '+it.cods.map(function(c){return esc(c.code)+'*';}).join(', ')+'. Sem o movimento por conta deste período (importe o razão para ver conta a conta).':'Linha calculada a partir de outras linhas.')+'</div>';
    $('dpComp').innerHTML=h;
  }
  if(!it.cods.length){$('dpRaz').innerHTML='<div class="dp-nota">Linha sem contas próprias.</div>';return;}
  var mk=meses.map(mesKey),com=mk.filter(function(m){return info&&info.agg&&info.agg[m];}),falta=mk.filter(function(m){return com.indexOf(m)<0;});
  var lin=[];
  if(com.length){
    var contas={};com.forEach(function(m){Object.keys(info.agg[m]).forEach(function(c){if(efeito(it.cods,c,0,0)!==null)contas[c]=1;});});
    for(var c of Object.keys(contas)){var L=[];try{L=await HubDB.lancamentosConta(c,com);}catch(e){}lin=lin.concat(L);}
    if(P!==eu)return;
    lin.forEach(function(l){l.v=rd(efeito(it.cods,l.conta,l.deb||0,l.cred||0));});
  }
  P.lin=lin;P.falta=falta;P.desc=(info&&info.desc)||{};
  renderRaz(true);
}
function conta(c){if(!P)return;P.fil.conta=c;var s=$('dpFConta');if(s)s.value=c;renderTab();var t=$('dpRaz');if(t)t.scrollIntoView({behavior:'smooth',block:'start'});}
function renderRaz(){
  var box=$('dpRaz');if(!box||!P)return;
  var nomeMes=function(m){return M[+m.slice(5)-1]+'/'+m.slice(0,4);};
  var aviso='';
  if(P.falta.length){
    var podeCarregar=!window.IS_ADMIN&&window.HubAuth&&HubAuth.lerRazaoMes;
    aviso='<div class="dp-av">Razão não carregado para '+P.falta.map(nomeMes).join(', ')+'. '+(podeCarregar?'<button type="button" class="dp-bt" onclick="DrePainel.carregarPublicado()">Carregar o razão publicado</button>':'Importe em Área técnica › Importações.')+'</div>';
  }
  if(!P.lin.length){box.innerHTML=aviso||'<div class="dp-nota">Nenhum lançamento.</div>';return;}
  var porC={};P.lin.forEach(function(l){porC[l.conta]=(porC[l.conta]||0)+1;});
  var cs=Object.keys(porC).sort(function(a,b){return a.localeCompare(b,'pt',{numeric:true});}),F=P.fil;
  box.innerHTML=aviso+
    '<div class="dp-fil">'+
      '<select id="dpFConta" onchange="DrePainel.f(\'conta\',this.value)"><option value="">Todas as contas ('+cs.length+')</option>'+cs.map(function(c){return '<option value="'+c+'"'+(F.conta===c?' selected':'')+'>'+esc(c+' '+(P.desc[c]||CONTA_NOMES[c]||''))+' ('+porC[c]+')</option>';}).join('')+'</select>'+
      '<input type="search" placeholder="Filtrar histórico, lote, conta ou valor" value="'+esc(F.txt)+'" oninput="DrePainel.f(\'txt\',this.value)">'+
    '</div><div class="dp-fil dp-fil2"><span class="dp-seg"><button type="button" class="'+(F.ord==='data'?'on':'')+'" onclick="DrePainel.f(\'ord\',\'data\')">Por data</button><button type="button" class="'+(F.ord==='valor'?'on':'')+'" onclick="DrePainel.f(\'ord\',\'valor\')">Maiores valores</button></span>'+
      '<button type="button" class="dp-bt" onclick="DrePainel.limpar()">Limpar filtros</button><button type="button" class="dp-bt" onclick="DrePainel.excel()">Excel</button></div>'+
    '<div id="dpResumo"></div><div class="dp-tab" id="dpTab"></div>';
  renderTab();
}
function num(t){t=String(t||'').replace(/R\$|\s/g,'');if(!t)return NaN;if(t.indexOf(',')>=0)t=t.replace(/\./g,'').replace(',','.');return parseFloat(t);}
function filtrados(){
  var F=P.fil,tx=F.txt.trim().toLowerCase(),vmin=num(F.vmin),vmax=num(F.vmax);
  var tnum=num(tx);
  var L=P.lin.filter(function(l){
    if(F.conta&&l.conta!==F.conta)return false;
    if(F.de&&l.data<F.de)return false;
    if(F.ate&&l.data>F.ate)return false;
    var a=Math.abs(l.v);
    if(!isNaN(vmin)&&a<vmin-0.004)return false;
    if(!isNaN(vmax)&&a>vmax+0.004)return false;
    if(tx){
      var s=(l.hist+' '+l.doc+' '+l.cp+' '+l.conta+' '+l.fil).toLowerCase();
      var hitN=!isNaN(tnum)&&[l.deb,l.cred,Math.abs(l.v)].some(function(x){return Math.abs((x||0)-tnum)<0.005;});
      if(s.indexOf(tx)<0&&f2(l.deb).indexOf(tx)<0&&f2(l.cred).indexOf(tx)<0&&!hitN)return false;
    }
    return true;
  });
  return F.ord==='valor'?L.slice().sort(function(a,b){return Math.abs(b.v)-Math.abs(a.v);}):L.slice().sort(function(a,b){return a.data.localeCompare(b.data)||a.conta.localeCompare(b.conta);});
}
function renderTab(){
  if(!P||!P.lin)return;
  var L=filtrados(),tot=rd(L.reduce(function(s,l){return s+l.v;},0)),F=P.fil;
  var semFiltro=!F.conta&&!F.txt.trim()&&!F.de&&!F.ate&&!F.vmin&&!F.vmax;
  var val=rd(soma(P.it.v,mesesDo(P.it,P.per)));
  var res=$('dpResumo');
  if(res)res.innerHTML=semFiltro?(P.falta.length?'<div class="dp-nota">'+L.length.toLocaleString('pt-BR')+' lançamento(s) somando R$ '+f2(tot)+' (só dos meses com razão).</div>'
      :Math.abs(tot-val)<0.5?'<div class="dp-ok">✓ '+L.length.toLocaleString('pt-BR')+' lançamento(s) somando R$ '+f2(tot)+' — fecha com o valor da DRE.</div>'
      :'<div class="dp-av">'+L.length.toLocaleString('pt-BR')+' lançamento(s) somando R$ '+f2(tot)+' · diferença de '+f2(val-tot)+' para o valor da DRE.</div>')
    :'<div class="dp-nota">'+L.length.toLocaleString('pt-BR')+' de '+P.lin.length.toLocaleString('pt-BR')+' lançamento(s) · R$ '+f2(tot)+'</div>';
  var LIM=1500;
  $('dpTab').innerHTML='<table><thead><tr><th>Data</th><th>Conta</th><th>Lote/lanç.</th><th>Histórico</th><th class="n">Débito</th><th class="n">Crédito</th></tr></thead><tbody>'+
    L.slice(0,LIM).map(function(l){return '<tr><td>'+l.data.slice(8,10)+'/'+l.data.slice(5,7)+'</td><td title="'+esc(P.desc[l.conta]||CONTA_NOMES[l.conta]||'')+'">'+esc(l.conta)+'</td><td>'+esc(l.doc)+'</td><td class="h">'+esc(l.hist)+'</td><td class="n">'+(l.deb?f2(l.deb):'')+'</td><td class="n">'+(l.cred?f2(l.cred):'')+'</td></tr>';}).join('')+
    '</tbody></table>'+(L.length>LIM?'<div class="dp-nota">Mostrando os '+LIM.toLocaleString('pt-BR')+' primeiros. Use os filtros ou o Excel para ver todos.</div>':'');
}
var tmr=null;
function f(k,v){if(!P)return;P.fil[k]=v;if(k==='ord'){renderRaz();return;}clearTimeout(tmr);tmr=setTimeout(renderTab,k==='txt'||k==='vmin'||k==='vmax'?180:0);}
function limpar(){if(!P)return;P.fil={conta:'',txt:'',de:'',ate:'',vmin:'',vmax:'',ord:P.fil.ord};renderRaz();}
function excel(){
  if(!P||!P.lin||!window.XLSX)return;
  var L=filtrados(),aoa=[['Data','Conta','Descrição','Lote/lanç.','Histórico','C/partida','Filial','Débito','Crédito','Efeito na DRE']].concat(L.map(function(l){return [l.data.split('-').reverse().join('/'),l.conta,P.desc[l.conta]||CONTA_NOMES[l.conta]||'',l.doc,l.hist,l.cp,l.fil,l.deb,l.cred,l.v];}));
  var wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(aoa),'Lançamentos');
  var per=P.per==='all'?'acumulado-'+DRE_ANO:mesKey(P.per);
  XLSX.writeFile(wb,'DRE-'+String(P.it.titulo).replace(/[^A-Za-z0-9À-ú ]/g,'').trim().replace(/\s+/g,'-')+'-'+per+'.xlsx');
}
// cliente: traz do portal o razão publicado pela Audicon para os meses que faltam (fica neste navegador)
async function carregarPublicado(){
  if(!P)return;var eu=P,box=$('dpRaz');
  box.innerHTML='<div class="dp-nota">Carregando o razão publicado… um mês inteiro pode levar alguns segundos.</div>';
  var ok=[],erro='';
  for(var m of P.falta){
    try{var r=await HubAuth.lerRazaoMes(m);if(!r||!r.linhas)continue;
      var linhas=r.linhas.map(function(x){return {conta:x[0],mes:m,data:x[1],hist:x[2],doc:x[3],cp:x[4],fil:x[5],deb:x[6]||0,cred:x[7]||0};});
      var o={};o[m]=(r.cab&&r.cab.saldoAnt)||{};
      await HubDB.gravarRazao(linhas,o,(r.cab&&r.cab.desc)||{},'Razão '+m+' (publicado pela Audicon)');ok.push(m);
    }catch(e){erro=(e&&e.message)||String(e);}
  }
  if(P!==eu)return;
  if(!ok.length){box.innerHTML='<div class="dp-av">'+(erro?'Não foi possível carregar o razão: '+esc(erro):'A Audicon ainda não publicou o razão deste período.')+'</div>';return;}
  carregar(mesesDo(P.it,P.per));
}
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&P)fechar();});
window.DrePainel={abrir:abrir,fechar:fechar,filho:filho,voltar:voltar,periodo:periodo,conta:conta,f:f,limpar:limpar,excel:excel,carregarPublicado:carregarPublicado};
window.dreAbrir=abrir;
})();

/* Comparativo (de anos): indicadores principais de vários exercícios lado a lado.
   Os anos anteriores vêm de balancetes importados em Área técnica › Importações › "Anos anteriores" (mensais,
   uma aba por mês "MM.AAAA", acumulados ou o balancete do ano inteiro); o ano atual vem da própria base (D e BALHIST).
   Cada período importado vira um resumo pequeno (ANOS_HIST[ano].meses[m]) que vai junto com a base publicada.
   Modos: "Mesmo período (jan–mês)" corta todos os anos no mesmo mês; "Ano fechado" usa todos os meses importados. */
(function(){
var CA={modo:'periodo',mes:null};
var $=function(id){return document.getElementById(id);};
var esc=function(t){return String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');};
var r2=function(v){return Math.round((+v||0)*100)/100;};
var KD=['rb','rl','mb','eb','ll'],KB=['at','pl','caixa','est','cred','forn','ac','pc','pnc'];

/* ---------- resumo de um balancete ---------- */
function resumo(codeMap,acum){
  // sem incluirContasNovas: conta antiga não deve criar linha na DRE do ano atual; os totais vêm dos grupos
  var rv=computeDREFromBalancete(codeMap),b=computeBALFromBalancete(codeMap),o={acum:!!acum};
  Object.keys(ROW2DKEY).forEach(function(row){var k=ROW2DKEY[row];if(KD.indexOf(k)>=0)o[k]=r2(rv[row]);});
  KB.forEach(function(k){o[k]=r2(b[k]);});
  return o;
}
// período pelo nome (arquivo ou aba): "03.2024", "03-2024", "2024-03" → mês; só "2024" → ano inteiro
function periodoDoNome(nome){
  var s=String(nome||''),m=/(?:^|[^0-9])(0[1-9]|1[0-2])[.\-_ \/](20\d{2})(?![0-9])/.exec(s);
  if(m)return {ano:m[2],mes:+m[1]-1};
  m=/(?:^|[^0-9])(20\d{2})[.\-_ \/](0[1-9]|1[0-2])(?![0-9])/.exec(s);
  if(m)return {ano:m[1],mes:+m[2]-1};
  m=/(?:^|[^0-9])(20\d{2})(?![0-9])/.exec(s);
  if(m)return {ano:m[1],mes:null};
  return null;
}
function guardar(ano,mes,cm,acum,origem){
  var A=ANOS_HIST[ano]=ANOS_HIST[ano]||{meses:{},arquivos:[]};
  var o=resumo(cm,acum);o.origem=origem;
  A.meses[mes]=o;
  if(A.arquivos.indexOf(origem)<0)A.arquivos.push(origem);
}
/* ---------- importação (Importações › Anos anteriores) ---------- */
async function importar(files){
  var st=$('anosStatus');if(!files||!files.length||!st)return;
  var anoSel=$('anosAno')?$('anosAno').value:'auto',perSel=$('anosPer')?$('anosPer').value:'auto',feitos=[],falhas=[];
  st.textContent='Lendo '+files.length+' arquivo(s)...';st.style.color='var(--gray)';
  for(var q=0;q<files.length;q++){
    var f=files[q];
    try{
      var wb=XLSX.read(new Uint8Array(await f.arrayBuffer()),{type:'array',cellDates:false});
      // uma aba por mês ("01.2024", "Acumulado 03.2024"...)
      var abas=wb.SheetNames.map(function(n){var p=periodoDoNome(n);return p&&p.mes!==null?{aba:n,p:p,acum:/acumulad/i.test(n)}:null;}).filter(Boolean);
      var itens=[];
      if(abas.length>=2&&perSel==='auto'){
        abas.forEach(function(a){itens.push({aba:a.aba,ano:anoSel!=='auto'?anoSel:a.p.ano,mes:a.p.mes,acum:a.acum});});
      }else{
        var p=periodoDoNome(f.name)||{};
        var ano=anoSel!=='auto'?anoSel:p.ano,mes=perSel==='auto'?p.mes:(perSel==='ano'?null:+perSel);
        if(!ano)throw new Error('não achei o ano no nome do arquivo: escolha o ano antes de importar');
        if(perSel==='auto'&&p.mes===undefined)throw new Error('não achei o período no nome do arquivo: escolha o período antes de importar');
        // ano inteiro: balancete com o movimento de janeiro a dezembro (acumulado até dezembro)
        itens.push({aba:null,ano:ano,mes:mes===null?11:mes,acum:mes===null||/acumulad/i.test(f.name)});
      }
      itens.forEach(function(it){
        if(String(it.ano)===String(DRE_ANO)){falhas.push(f.name+(it.aba?' › '+it.aba:'')+': '+DRE_ANO+' é o ano atual (importe no bloco do balancete)');return;}
        var found=findBalanceteSheet(wb,it.aba||undefined);
        var cm=buildCodeMap(found.rows.slice(found.headerRow+1),balCols(found.rows[found.headerRow]));
        if(Object.keys(cm).length<10){falhas.push(f.name+(it.aba?' › '+it.aba:'')+': não reconheci as contas');return;}
        conferirSaldos(cm);
        guardar(String(it.ano),it.mes,cm,it.acum,f.name+(it.aba?' › '+it.aba:''));
        feitos.push(M[it.mes]+'/'+it.ano+(it.acum?' (acumulado)':''));
      });
    }catch(e){falhas.push(f.name+': '+(e.message||e));}
  }
  st.innerHTML=(feitos.length?'✓ Importado: '+feitos.join(', ')+'.':'')+(falhas.length?'<br>⚠︎ '+falhas.map(esc).join('<br>⚠︎ '):'');
  st.style.color=feitos.length?'var(--green2)':'var(--red2)';
  if(feitos.length&&typeof basePosImport==='function')basePosImport(st);
  listar();
  if($('page-anos')&&$('page-anos').classList.contains('active'))render();
}
function listar(){
  var el=$('anosLista');if(!el)return;
  var sa=$('anosAno');if(sa&&sa.options.length<2){for(var y=+DRE_ANO-1;y>=+DRE_ANO-10;y--){var op=document.createElement('option');op.value=op.textContent=String(y);sa.appendChild(op);}}
  var sp=$('anosPer');if(sp&&sp.options.length<3){MF.forEach(function(n,i){var op=document.createElement('option');op.value=String(i);op.textContent=n+' (só o mês)';sp.appendChild(op);});}
  var anos=Object.keys(ANOS_HIST).sort();
  el.innerHTML=anos.length?anos.map(function(a){var ms=Object.keys(ANOS_HIST[a].meses).map(Number).sort(function(x,y){return x-y;});
    return '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:3px 0"><b style="color:var(--white)">'+a+'</b><span>'+ms.map(function(m){return M[m]+(ANOS_HIST[a].meses[m].acum?'*':'');}).join(', ')+'</span>'+
      '<button class="fs" style="cursor:pointer;padding:2px 8px;font-size:12px" onclick="CompAnos.remover(\''+a+'\')">Remover</button></div>';}).join('')+'<div style="font-size:12px;margin-top:4px">* acumulado (janeiro até o mês)</div>'
    :'Nenhum ano anterior importado ainda.';
}
function remover(a){
  if(!confirm('Remover os balancetes de '+a+' do Comparativo?'))return;
  delete ANOS_HIST[a];listar();if($('page-anos')&&$('page-anos').classList.contains('active'))render();
  try{localStorage.setItem('nhdDashBase',JSON.stringify(buildBaseState()));}catch(e){}
  var st=$('anosStatus');if(st&&typeof basePosImport==='function'){st.textContent=a+' removido.';st.style.color='var(--gray)';basePosImport(st);}
}

/* ---------- séries por ano ---------- */
// ano atual: D (movimento do mês) e BALHIST (saldos do mês)
function anoAtual(){
  var A={meses:{}},n=typeof numMeses==='number'?numMeses:12;
  for(var i=0;i<n;i++){
    var o={acum:false},tem=false;
    KD.forEach(function(k){var v=D[k]&&D[k][i];o[k]=+v||0;if(v)tem=true;});
    var b=BALHIST[i];if(b)KB.forEach(function(k){o[k]=+b[k]||0;});
    if(tem||b)A.meses[i]=o;
  }
  return A;
}
// ano anterior da tela "Comparativo" (DRE importada lá), quando não há balancetes daquele ano aqui
function anoDoComparativo(){
  if(typeof ANT==='undefined'||!ANT||!ANT.rv)return null;
  var A={meses:{}};
  Object.keys(ANT.rv).forEach(function(m){var rv=ANT.rv[m],o={acum:false};Object.keys(ROW2DKEY).forEach(function(row){var k=ROW2DKEY[row];if(KD.indexOf(k)>=0)o[k]=r2(rv[row]);});A.meses[m]=o;});
  return {ano:String(ANT.ano),A:A};
}
function anos(){
  var L={};
  Object.keys(ANOS_HIST).forEach(function(a){L[a]=ANOS_HIST[a];});
  var c=anoDoComparativo();if(c&&!L[c.ano])L[c.ano]=c.A;
  L[String(DRE_ANO)]=anoAtual();
  return L;
}
// soma de janeiro até "ate" (fluxo da DRE): mês acumulado vale por si; meses soltos somam; falta mês = null
function fluxo(A,ate,k){
  var t=0;
  for(var i=ate;i>=0;i--){var e=A.meses[i];if(!e)return null;if(e.acum)return t+(+e[k]||0);t+=+e[k]||0;}
  return t;
}
function ultimoMes(A){var u=-1;for(var i=0;i<12;i++){if(fluxo(A,i,'rl')!==null)u=i;}return u;}
function colunas(){
  var L=anos(),lista=Object.keys(L).sort(),atual=String(DRE_ANO),A0=L[atual],mx=ultimoMes(A0);
  if(CA.mes===null||CA.mes>11)CA.mes=mx>=0?mx:11;
  return lista.map(function(a){
    var A=L[a],ate=CA.modo==='periodo'?CA.mes:ultimoMes(A);
    if(ate<0)return {ano:a,falta:true,lbl:a};
    var x={ano:a,ate:ate,atual:a===atual};
    var tem=fluxo(A,ate,'rl')!==null;
    if(!tem)return {ano:a,falta:true,lbl:a};
    KD.forEach(function(k){x[k]=fluxo(A,ate,k);});
    var b=A.meses[ate];KB.forEach(function(k){x[k]=b&&b[k]!==undefined?b[k]:null;});
    x.lbl=a+(CA.modo==='ano'&&ate<11?' ('+M[ate].toUpperCase()+')':'');
    return x;
  });
}
/* ---------- tela ---------- */
var nf0=function(v){return v===null||v===undefined||!isFinite(v)?'—':Math.round(v).toLocaleString('pt-BR');};
var pct=function(v){return v===null||v===undefined||!isFinite(v)?'—':v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+' %';};
var dec=function(v){return v===null||v===undefined||!isFinite(v)?'—':v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});};
var div=function(a,b){return a===null||b===null||a===undefined||b===undefined||!b?null:a/b;};
var IND=[
  ['Receita bruta',function(x){return x.rb;},nf0],
  ['Receita líquida',function(x){return x.rl;},nf0],
  ['Resultado bruto (margem bruta)',function(x){return x.mb;},nf0],
  ['Margem bruta %',function(x){var v=div(x.mb,x.rl);return v===null?null:v*100;},pct],
  ['EBITDA',function(x){return x.eb;},nf0],
  ['Margem EBITDA %',function(x){var v=div(x.eb,x.rl);return v===null?null:v*100;},pct],
  ['Resultado líquido',function(x){return x.ll;},nf0,'forte'],
  ['Margem líquida %',function(x){var v=div(x.ll,x.rl);return v===null?null:v*100;},pct],
  ['Ativo total (fim do período)',function(x){return x.at;},nf0],
  ['Patrimônio líquido',function(x){return x.pl;},nf0],
  ['Disponibilidades',function(x){return x.caixa;},nf0],
  ['Estoques',function(x){return x.est;},nf0],
  ['Contas a receber',function(x){return x.cred;},nf0],
  ['Fornecedores',function(x){return x.forn;},nf0],
  ['Liquidez corrente',function(x){return div(x.ac,x.pc);},dec],
  ['Grau de endividamento %',function(x){var v=x.pc===null||x.pnc===null?null:div(x.pc+x.pnc,x.at);return v===null?null:v*100;},pct],
  ['NCG',function(x){return x.cred===null||x.est===null||x.forn===null?null:x.cred+x.est-x.forn;},nf0]
];
var DICA={'NCG':'Necessidade de capital de giro: contas a receber + estoques − fornecedores.','Grau de endividamento %':'Passivo circulante + não circulante sobre o ativo total.','Liquidez corrente':'Ativo circulante ÷ passivo circulante.','EBITDA':'Resultado antes de juros, impostos, depreciação e amortização.'};
function montar(){
  var dre=document.querySelector('.nav-item[onclick*="setPage(\'dre\'"]');
  if(!dre||$('page-anos'))return;
  var nav=document.createElement('div');nav.className='nav-item';nav.setAttribute('onclick',"setPage('anos',this)");
  nav.innerHTML='<svg class="niv" viewBox="0 0 16 16" fill="none"><path d="M2 13.5h12" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M3.5 13V8M6.5 13V5M9.5 13V7M12.5 13V3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>Comparativo';
  dre.parentNode.insertBefore(nav,dre.nextSibling);
  var sec=document.createElement('section');sec.id='page-anos';sec.className='page';
  sec.innerHTML='<div class="fbar"><span class="fl">Mês:</span><select class="fs" id="anosMes" onchange="CompAnos.mes(+this.value)"></select>'+
    '<span class="ca-seg"><button type="button" data-m="periodo" onclick="CompAnos.modo(\'periodo\')">Mesmo período (jan–mês)</button><button type="button" data-m="ano" onclick="CompAnos.modo(\'ano\')">Ano fechado</button></span></div>'+
    '<div style="margin:18px 0 12px"><div class="ptitle">Comparativo</div><div class="psub" id="anosSub"></div></div><div id="anosBox"></div>';
  var ref=$('page-dre');ref.parentNode.insertBefore(sec,ref.nextSibling);
}
function render(){
  var box=$('anosBox');if(!box)return;
  var C=colunas(),ok=C.filter(function(c){return !c.falta;});
  var sel=$('anosMes');if(sel){sel.innerHTML=M.map(function(m,i){return '<option value="'+i+'"'+(i===CA.mes?' selected':'')+'>'+MF[i]+'</option>';}).join('');sel.disabled=CA.modo==='ano';}
  document.querySelectorAll('#page-anos .ca-seg button').forEach(function(b){b.classList.toggle('on',b.getAttribute('data-m')===CA.modo);});
  $('anosSub').textContent=CA.modo==='periodo'?'Mesmo período: todos os anos de janeiro a '+MF[CA.mes].toLowerCase()+', para uma comparação justa. Saldos do balanço no fim de '+MF[CA.mes].toLowerCase()+'.':'Ano fechado: todos os meses importados de cada ano; o ano em andamento vai até o último mês importado.';
  if(ok.length<2){
    box.innerHTML='<div class="cc"><div class="cdesc" style="font-size:14px">Para comparar, importe os balancetes dos anos anteriores em <b>Área técnica › Importações</b>: um arquivo por mês (com o mês no nome), uma aba por mês ou o balancete do ano inteiro (só o ano no nome).'+
      (C.some(function(c){return c.falta;})?' Sem dados para o período escolhido em: '+C.filter(function(c){return c.falta;}).map(function(c){return c.ano;}).join(', ')+'.':'')+'</div></div>';
    return;
  }
  var h='<div class="ca-wrap"><table class="ca-t"><thead><tr><th>Indicador</th>'+C.map(function(c){return '<th class="'+(c.atual?'at':'')+'">'+esc(c.lbl)+'</th>';}).join('')+'</tr></thead><tbody>';
  IND.forEach(function(d){
    h+='<tr class="'+(d[3]||'')+'"><td>'+(DICA[d[0]]?'<span class="dlbl" data-tip="'+DICA[d[0]]+'">'+d[0]+'</span>':d[0])+'</td>'+C.map(function(c){
      if(c.falta)return '<td class="'+(c.atual?'at':'')+'">—</td>';
      var v=d[1](c);return '<td class="'+(c.atual?'at ':'')+(typeof v==='number'&&v<0?'neg':'')+'">'+d[2](v)+'</td>';}).join('')+'</tr>';
  });
  h+='</tbody></table></div>';
  var faltam=C.filter(function(c){return c.falta;}).map(function(c){return c.ano;});
  if(faltam.length&&CA.modo==='periodo')h+='<div class="cdesc" style="margin:-10px 0 16px;font-size:12.5px">— '+faltam.join(', ')+': não há os balancetes de janeiro a '+MF[CA.mes].toLowerCase()+' (só o do ano inteiro ou meses faltando). Importe os meses ou use “Ano fechado”.</div>';
  // variação ano a ano
  var vr=function(k){return C.map(function(c,i){if(c.falta||!i||C[i-1].falta)return '<td class="'+(c.atual?'at':'')+'">–</td>';var a=c[k],b=C[i-1][k];if(a===null||b===null||!b)return '<td>–</td>';var v=(a-b)/Math.abs(b)*100;
    return '<td class="'+(c.atual?'at ':'')+(v<0?'neg':'pos')+'">'+(v>0?'+':'')+v.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+' %</td>';}).join('');};
  h+='<div class="ca-h">Variação ano a ano <small>sobre o módulo do ano anterior</small></div><div class="ca-wrap"><table class="ca-t"><thead><tr><th>Variação sobre o ano anterior</th>'+C.map(function(c){return '<th class="'+(c.atual?'at':'')+'">'+esc(c.ano)+'</th>';}).join('')+'</tr></thead><tbody>'+
    '<tr><td>Receita líquida</td>'+vr('rl')+'</tr><tr><td>Resultado líquido</td>'+vr('ll')+'</tr><tr><td>EBITDA</td>'+vr('eb')+'</tr></tbody></table></div>';
  h+='<div class="ca-graf"><div class="cc"><div class="ctitle">Receita líquida e resultado líquido <small>(R$ mil)</small></div><div style="position:relative;height:260px"><canvas id="caBar"></canvas></div></div>'+
    '<div class="cc"><div class="ctitle">Margens por ano</div><div style="position:relative;height:260px"><canvas id="caLin"></canvas></div></div></div>';
  box.innerHTML=h;
  if(typeof ensureTip==='function')ensureTip();
  if(window.Chart&&typeof mkC==='function'){
    var lb=ok.map(function(c){return c.lbl;}),mil=function(v){return v===null?null:Math.round(v/10)/100;};
    var o1=bopt('',false);o1.plugins.legend={display:true,position:'bottom',labels:{color:'#A0B0BE',boxWidth:12}};
    o1.plugins.tooltip.callbacks={label:function(ctx){return ' '+ctx.dataset.label+': R$ '+(ctx.raw||0).toLocaleString('pt-BR',{maximumFractionDigits:0})+' mil';}};
    o1.scales.y.ticks.callback=function(v){return v.toLocaleString('pt-BR');};
    mkC('caBar','bar',lb,[{label:'Receita líquida',data:ok.map(function(c){return mil(c.rl);}),backgroundColor:'#C9A84C',borderRadius:3},{label:'Resultado líquido',data:ok.map(function(c){return mil(c.ll);}),backgroundColor:'#2ECC71',borderRadius:3}],o1);
    var o2=bopt('pct',false);o2.plugins.legend={display:true,position:'bottom',labels:{color:'#A0B0BE',boxWidth:12}};
    var mg=function(k){return ok.map(function(c){var v=div(c[k],c.rl);return v===null?null:+(v*100).toFixed(2);});};
    mkC('caLin','line',lb,[{label:'Margem bruta %',data:mg('mb'),borderColor:'#C9A84C',backgroundColor:'#C9A84C',borderWidth:2,pointRadius:4,tension:.25},{label:'Margem líquida %',data:mg('ll'),borderColor:'#2ECC71',backgroundColor:'#2ECC71',borderWidth:2,pointRadius:4,tension:.25}],o2);
  }
}
function modo(m){CA.modo=m;render();}
function mes(m){CA.mes=m;render();}
montar();
window.CompAnos={periodoDoNome:periodoDoNome,importar:importar,listar:listar,remover:remover,render:render,modo:modo,mes:mes};
})();

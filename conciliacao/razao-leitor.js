/* Leitor do razão contábil (Excel), usado pelo Book de conciliação e por Área técnica › Importações.
   Formatos: Protheus "Lançamentos Contábeis" (coluna Conta) e Sankhya Relatorio_RAZAO_PRINC (blocos "Conta Contábil:").
   HubRazaoLeitor.ler(wb) -> { linhas:[{conta, mes, data, hist, doc, cp, fil, deb, cred}], desc:{conta:descr}, saTot:{conta:saldoAnt} } */
(function(){
const r2 = v => Math.round(v * 100) / 100;
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
function fmtConta(c){ const d = String(c ?? '').replace(/\D/g, ''); if (d.length === 8 && /^\d+$/.test(String(c).trim())) return d[0] + '.' + d[1] + '.' + d.slice(2, 4) + '.' + d.slice(4); return String(c ?? '').trim(); }
function num(v){
  if (v === null || v === undefined || v === '') return NaN;
  if (typeof v === 'number') return v;
  let s = String(v).trim(); const dc = s.match(/([CD])\s*$/i);
  s = s.replace(/[CD]\s*$/i, '').replace(/\s|R\$/g, '');
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  let n = parseFloat(s); if (isNaN(n)) return NaN;
  if (dc) n = dc[1].toUpperCase() === 'C' ? -Math.abs(n) : Math.abs(n);
  return n;
}
function isoData(v){
  if (v instanceof Date && !isNaN(v)) return v.getFullYear() + '-' + String(v.getMonth() + 1).padStart(2, '0') + '-' + String(v.getDate()).padStart(2, '0');
  if (typeof v === 'number' && v > 20000 && v < 80000){ const d = new Date(Math.round((v - 25569) * 864e5)); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); }
  const m = String(v ?? '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0') : '';
}

// Razão do Sankhya (Relatorio_RAZAO_PRINC): um bloco por conta ("Conta Contábil: <código> <descrição> ... Saldo Ant.: <valor> D/C")
// e, abaixo, os lançamentos (Dt. Movto | Lote | Lanç. | Histórico | C. Result. | Débito | Crédito | Saldo Acum. | D/C).
// As colunas de valor mudam de posição no relatório: em cada lançamento, débito, crédito e saldo são os três últimos números
// antes da letra D/C do saldo.
function lerRazaoSankhya(rows){
  const linhas = [], desc = {}, saTot = {};
  const vazio = x => x === null || x === undefined || String(x).trim() === '';
  const ehNum = x => typeof x === 'number' || (typeof x === 'string' && /^-?[\d.]*,?\d+$/.test(x.trim()) && !/^\d{2}\.\d{2}\.\d{2}/.test(x.trim()));
  let conta = '';
  for (const r of rows){
    if (!r) continue;
    const iC = r.findIndex(x => /^CONTA CONTABIL:?$/.test(norm(x)));
    if (iC >= 0){
      const resto = r.slice(iC + 1).map((x, k) => [x, iC + 1 + k]).filter(([x]) => !vazio(x));
      const cod = resto.find(([x]) => /^\d(\.\d+)+$/.test(String(x).trim()));
      conta = cod ? fmtConta(String(cod[0]).trim()) : '';
      if (!conta) continue;
      const d = resto.find(([x, k]) => k > cod[1] && typeof x === 'string' && !/:$/.test(x.trim()) && !ehNum(x));
      if (d) desc[conta] = String(d[0]).trim();
      const iS = r.findIndex(x => /^SALDO ANT/.test(norm(x)));
      if (iS >= 0){
        const v = r.slice(iS + 1).find(x => !vazio(x)), dc = r.slice(iS + 1).find(x => /^[CD]$/.test(String(x ?? '').trim()));
        // o cabeçalho da conta se repete a cada quebra de página com o saldo acumulado até ali: vale só o primeiro (início do mês)
        if (v !== undefined && !(conta in saTot)) saTot[conta] = r2((num(v) || 0) * (String(dc || 'D').trim() === 'C' ? -1 : 1));
      }
      continue;
    }
    if (!conta || r.some(x => /^TOTAL/.test(norm(x)))) continue;
    const iD = r.findIndex(x => x instanceof Date || (typeof x === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(x.trim())));
    if (iD < 0) continue;
    const data = isoData(r[iD]); if (!data) continue;
    const dep = r.slice(iD + 1).map((x, k) => [x, iD + 1 + k]).filter(([x]) => !vazio(x));
    const iH = dep.findIndex(([x]) => typeof x === 'string' && !ehNum(x) && !/^[CD]$/.test(x.trim()));
    const ids = dep.slice(0, iH < 0 ? 2 : iH).map(([x]) => String(x).trim());
    const depois = iH < 0 ? dep : dep.slice(iH + 1);
    const nums = depois.filter(([x]) => ehNum(x)).map(([x]) => num(x));
    const cr = depois.find(([x]) => typeof x === 'string' && /^\d{2}\.\d{2}\.\d{2}/.test(x.trim()));
    if (nums.length < 3) continue;
    const [deb, cred] = nums.slice(-3);
    linhas.push({ conta, mes: data.slice(0, 7), data, hist: iH >= 0 ? String(dep[iH][0]).trim() : '', doc: ids.length ? 'Lote ' + ids[0] + (ids[1] ? ' · lanç. ' + ids[1] : '') : '',
      cp: '', fil: cr ? String(cr[0]).trim() : '', deb: r2(num(deb) || 0), cred: r2(num(cred) || 0) });
  }
  return { linhas, desc, saTot };
}
function ler(wb){
  const linhas = [], desc = {}, saTot = {};
  wb.SheetNames.forEach(sn => {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: null });
    rows.forEach(r => r.forEach(c => { const m = typeof c === 'string' && c.match(/CONTA\s*-\s*([\d.]+)\s*-\s*(.+)$/i);
      if (m){ const conta = fmtConta(m[1]); desc[conta] = m[2].trim(); const sa = r.map(x => typeof x === 'string' ? x.match(/SALDO ANTERIOR:\s*([\d.,]+\s*[CD]?)/i) : null).find(Boolean); if (sa) saTot[conta] = num(sa[1]); } }));
    const hi = rows.findIndex(r => r && r.some(c => norm(c) === 'CONTA') && r.some(c => norm(c) === 'DEBITO') && r.some(c => norm(c) === 'CREDITO'));
    if (hi < 0){
      // razão do Sankhya: blocos "Conta Contábil:" em vez de uma coluna Conta
      if (rows.some(r => r && r.some(c => /^CONTA CONTABIL:?$/.test(norm(c))))){
        const sk = lerRazaoSankhya(rows);
        sk.linhas.forEach(l => linhas.push(l)); Object.assign(desc, sk.desc); Object.assign(saTot, sk.saTot);
      }
      return;
    }
    const H = rows[hi].map(norm), col = n => H.findIndex(h => h === n || h.indexOf(n) === 0);
    const cC = col('CONTA'), cD = col('DATA'), cL = col('LOTE'), cH = col('HISTORICO'), cP = col('C/PARTIDA'), cF = col('FILIAL'), cDb = col('DEBITO'), cCr = col('CREDITO');
    // centro de custo/resultado e projeto (qualquer sistema): código e, se houver, a coluna de descrição ao lado
    const acha = (re, nao) => H.findIndex(h => re.test(h) && !(nao && nao.test(h)));
    const DESC = /DESC|NOME|TITULO/;
    const cCC = acha(/CENTRO ?(DE )?(CUSTO|RESULTADO)|^C\.? ?(CUSTO|RESULT)|^CCUSTO|^C\.?C\.?$|^C\.?R\.?$/, DESC);
    const cCCd = acha(/(DESC|NOME|TITULO).*(CUSTO|RESULT)|(CUSTO|RESULT).*(DESC|NOME|TITULO)/);
    const cPJ = acha(/PROJETO|ITEM CONT|^ITEM$/, DESC);
    const cPJd = acha(/(DESC|NOME|TITULO).*(PROJETO|ITEM)|(PROJETO|ITEM).*(DESC|NOME|TITULO)/);
    const dim = (c, d, r) => { const v = c >= 0 ? String(r[c] ?? '').trim() : '', t = d >= 0 ? String(r[d] ?? '').trim() : ''; return v && t && t !== v ? v + ' - ' + t : (v || t); };
    for (let i = hi + 1; i < rows.length; i++){
      const r = rows[i]; if (!r || r[cC] === null) continue;
      const conta = fmtConta(r[cC]); if (!/^\d(\.\d+)+$/.test(conta)) continue;
      const data = isoData(r[cD]); if (!data) continue;
      const deb = num(r[cDb]) || 0, cred = num(r[cCr]) || 0;
      linhas.push({ conta, mes: data.slice(0, 7), data, hist: String(r[cH] ?? '').trim(), doc: cL >= 0 ? String(r[cL] ?? '') : '', cp: cP >= 0 ? String(r[cP] ?? '').trim() : '', fil: cF >= 0 ? String(r[cF] ?? '') : '', cc: dim(cCC, cCCd, r), pj: dim(cPJ, cPJd, r), deb: r2(deb), cred: r2(cred) });
    }
  });
  return { linhas, desc, saTot };
}
window.HubRazaoLeitor = { ler, fmtConta, num, isoData };
})();

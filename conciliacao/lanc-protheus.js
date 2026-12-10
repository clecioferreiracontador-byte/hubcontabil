/* Lançamentos para importar no Protheus, no layout do importador Audicon (o mesmo do ARQUIVO-BASE-LANC-AUDICON da NHD):
   Data;Conta Crédito;Conta Débito;Valor;Histórico;C Custo Deb;C Custo Cred;Item Deb;Item Cred
   separador ";", ANSI (windows-1252), contas só com dígitos, valor com vírgula, histórico em caixa alta.
   Conta de resultado (começa com 3 a 9) leva centro de custo no seu lado (na NHD, 11011006; cada painel pode passar outro).
   Linhas sem as duas contas (ex.: "Banco" ou "Verificar" a definir) ficam de fora e são contadas no retorno. */
(function(){
  var CC_NHD = '11011006';
  var dig = function(c){ return String(c == null ? '' : c).replace(/\D/g, ''); };
  var nf = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var br = function(d){ var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(d || ''); };
  function ehNhd(){ var e = window.HubEmpresa; return !e || !e.id || e.id === 'nhd'; }
  function baixar(blob, nome){ var u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(u); a.remove(); }, 500); }
  /* lancs: [{deb, cred, valor, hist, data?}] · op: {data (aaaa-mm-dd ou dd/mm/aaaa, padrão de cada linha), arquivo, cc (centro de custo das contas de resultado; '' para nenhum)} */
  function csv(lancs, op){
    op = op || {};
    var cc = op.cc !== undefined ? op.cc : (ehNhd() ? CC_NHD : '');
    var ccDe = function(c){ return cc && /^[3-9]/.test(c) ? cc : ''; };
    var L = ['Data;Conta Crédito;Conta Débito;Valor;Histórico;C Custo Deb;C Custo Cred;Item Deb;Item Cred'], fora = 0;
    (lancs || []).forEach(function(o){
      var d = dig(o.deb), c = dig(o.cred), v = Math.abs(Number(o.valor) || 0);
      if (d.length < 4 || c.length < 4 || v < 0.005){ fora++; return; }
      var h = String(o.hist || '').replace(/<[^>]*>/g, '').replace(/[;\r\n]+/g, ' ').replace(/[–—]/g, '-').replace(/\s+/g, ' ').toUpperCase().trim();
      L.push([br(o.data || op.data), c, d, nf.format(v).replace(/\./g, ''), h, ccDe(d), ccDe(c), '', ''].join(';'));
    });
    if (L.length === 1) return { linhas: 0, fora: fora };
    var t = (L.join('\r\n') + '\r\n').normalize('NFC'), a = new Uint8Array(t.length);
    for (var i = 0; i < t.length; i++){ var k = t.charCodeAt(i); a[i] = k < 256 ? k : 63; }
    baixar(new Blob([a], { type: 'text/csv;charset=windows-1252' }), op.arquivo || 'lancamentos.csv');
    return { linhas: L.length - 1, fora: fora };
  }
  window.LancProtheus = { csv: csv, CC_NHD: CC_NHD, ehNhd: ehNhd };
})();

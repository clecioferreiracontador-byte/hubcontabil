# Histórico

## 2026-11-30 — Clécio Ferreira — Book: importar o razão do Sankhya
- Mudou: o "Importar razão" do Book passa a aceitar também o razão do Sankhya (Relatorio_RAZAO_PRINC: blocos "Conta Contábil:" com Saldo Ant., lançamentos com Dt. Movto, Lote, Lanç., Histórico, C. Result., Débito, Crédito, Saldo Acum.). O do Protheus continua igual.
- Arquivos/blocos: conciliacao/book.html `lerRazaoSankhya` (novo) e `importarRazao` (desvio quando a aba não tem a coluna Conta); textos de ajuda da importação.
- Validado: razão de nov/2026 — 1.945 lançamentos em 243 contas, débito = crédito = 3.193.468,92 (Total Geral do relatório); 363/363 contas analíticas do balancete de nov batem débito e crédito; saldo anterior de todas as contas igual ao balancete (o cabeçalho repetido a cada página traz o saldo acumulado e é ignorado).
- Não verificado: dentro do Hub logado; DRE do Hub abrindo os lançamentos da Landix pelo razão.

## 2026-11-30 — Clécio Ferreira — PDD concilia pelo Vlr. Desdob. (Relatórios Sankhya)
- Mudou: a PCLD (1.1.2.03.00001) passa a conciliar com a soma do "Vlr. Desdob." (coluna G) do 2607, com status Conciliada/Diferença, e vai ao Book como suporte (saldo credor). O valor líquido fica só informativo.
- Arquivos/blocos: conciliacao/sankhya.html #SEC:CALCULO (`calcular`, bloco pdd), #SEC:TELA (`render`), #SEC:SUPORTES (`publicarSuportes`).
- Validado: nov/2026 — 26 títulos, 92.290,63 × PCLD 96.067,22 (diferença 3.776,59); suporte −92.290,63 com data 2026-11-30.

## 2026-11-30 — Clécio Ferreira — Relatórios Sankhya: sem botão extra de importação
- Mudou: retirado o botão "Importar relatórios (vários de uma vez)" da barra; os vários arquivos entram pelo importador normal da tela ("Importar relatórios e balancete"), que já aceita seleção múltipla.
- Arquivos/blocos: conciliacao/sankhya.html #SEC:IMPORTACAO.
- Validado: barra só com "Exportar Excel"; 10 arquivos pelo importador normal importados juntos.

## 2026-11-30 — Clécio Ferreira — importar vários relatórios de uma vez (Relatórios Sankhya)
- Mudou: selecionar vários arquivos no seletor só importava o primeiro (o campo era limpo e a FileList esvaziava durante a leitura); `importar` agora copia a lista. Botão "Importar relatórios (vários de uma vez)" fixo na barra, área de importação abre sozinha no mês sem relatórios, aceita .xlsm.
- Arquivos/blocos: conciliacao/sankhya.html #SEC:IMPORTACAO, #SEC:LEITURA (`importar`), #SEC:TELA (`atualizar`).
- Validado: 10 arquivos pelo próprio campo de arquivo (9 relatórios + balancete) importados juntos, totais iguais ao teste anterior.
- Não verificado: dentro do Hub logado.

## 2026-11-30 — Clécio Ferreira — conciliador com os relatórios do Sankhya (Landix)
- Mudou: novo painel "Relatórios Sankhya" na Conciliação, só para a Landix. Importa Saldos Contas (+ Viagem), 960, 2607, 1108, 2627, 2500, 2311, 2115 e o balancete do Sankhya; compara com o balancete do mês e manda os suportes ao Book; exporta Excel.
- Arquivos/blocos: conciliacao/sankhya.html (novo, todos os #SEC); index.html (`CONC_PAINEIS`, botão em `#concTabs`, painéis exclusivos em `aplicarCfgEmpresa`, `?v=25` dos empresas/*.js); empresas/landix.js (`paineis`).
- Validado: com os relatórios de nov/2026 e o balancete de 01–30/11/2026 — saldos financeiros 10/10 contas sem diferença; viagem confere; clientes diferença de R$ 0,50 (1 conta); receita e retenções com a diferença toda explicada por 1 faturamento sem número de nota no 2311; aba aparece para a Landix e não para a NHD; suportes gravados com a data 2026-11-30.
- Não verificado: dentro do Hub logado (iframe da Conciliação) e o Book da Landix mostrando os suportes; critério da PDD.

## Resumo até 2026-11
- Hub criado para a NHD (DRE, balanço, LALUR, mercado, mapa, agenda, relatório, conciliações), login Firebase, multiempresa (Landix, Centerfrio), modo claro, demo comercial. Detalhe no `git log`.

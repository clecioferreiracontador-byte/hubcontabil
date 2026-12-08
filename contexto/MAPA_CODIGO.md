# Mapa do código

Busque pelo nome da função ou pelo marcador; não use número de linha.


Menu lateral recolhido (index.html): `sbMini(forcar)` alterna `body.sb-mini` (CSS só acima de 860px) e põe o nome da tela no `title` dos itens que não têm um (`data-sbt`). Lido no início, logo depois de `initSbSecoes()`, pela chave `hubSbMini`.

Empresas (`section#page-emp`, nav `#cadNav` → `setPage('emp')`): `empTab('emp'|'usu'|'msg')` em empresas/cadastro.js desenha em `#empBox`; `abrirCadastro(id)` e `abrirAcessos()` desenham na página quando `#empBox` existe; abas `emp` e `usu` (o modal `#cadModal`/`#admModal` fica de reserva); `fecharCadastro()` volta para a lista. `#adminBtn` tem a classe `adm-oculto` no modo admin. Fale conosco (`fale.js`, `window.FaleConosco`): bate-papo; `init()` (em `adminInit` e ao abrir) liga `HubAuth.ouvirMensagens(comoAdmin, cb)` e troca de modo quando o admin entra/sai do Ver como cliente; admin: lista de conversas → `abrirConversa(email)`; `HubAuth.enviarMensagem({texto, comoAdmin, conversa, empresa, pagina})`, `marcarLidas(ids)`, `apagarConversa(email)`. Na demo, as mensagens ficam em `demoHub:msgs` e os ouvintes em `DEMO_OUV`.
Cadastro de empresa (empresas/cadastro.js v5): config salva com `fantasia`, `cnpj`, `regime`, `cidade` além de `titulo` (razão social), `curto`, `sub` (= "CNPJ x · cidade"); `cnpjValido()` confere os DVs (alfanumérico pelo código do caractere − 48); `REGIMES` lista os regimes; `HubAuth.cadastrarEmpresa` grava fantasia/cnpj/regime também na lista `_cadastro`.
Dados cadastrais (cadastro.js v6): `dadosDe(id, e, cad, salvo)` junta o doc `cadastro` (`HubAuth.lerCadastroEmp/gravarCadastroEmp`), o cadastro do Hub e o subtítulo "CNPJ: x · cidade"; `abrirDados(id)`/`salvarDados(id)` editam as personalizadas; `camposDados(d)` desenha os campos (também no cadastro completo); `carregarDadosEmp()` roda depois do `updSkpi()` no início e põe o CNPJ/cidade em `CFG.sub` e `#tbSub`. Demo: `demoHub:cad:<id>`.
Visão Geral no celular: `#ovAno` (KPIs do ano, preenchido em `updSkpi()` junto com `#skpiList`) e `.ov-dica` só aparecem em telas até 860px; os cards de `#ovKPIs` mostram a % grande e o valor pequeno embaixo (4 por linha). No celular `.sidebar .ssec` some (sem os títulos das seções na barra).
Ícone da aba: no login `abaNeutra()` troca para `FAV_NEUTRO` (= `auth/audicon-a.svg`) e, ao entrar, devolve o ícone da página; `hubFavicon()` (emblema do cliente, CFG.favicon) roda em `aplicarCfgEmpresa`; a NHD fica com o PNG fixo do `<link rel="icon">`. Bate-papo: topo com `img.fc-logo`. `rebuildMonthSelectors()`: no celular (≤860px) o `#ovMes` recebe rótulos curtos.
Análise de Resultado (`buildARes`, Landix): a tabela não tem mais a coluna da conta; a 1ª coluna é o título (`td.ares-t`, dica com conta · título), fixa por `.dt tbody td:first-child`; recuo por nível em `.ares tr.ares-nN td:first-child`; o Excel (`aresExcel`) continua com conta e título.

Importações (index.html): `importarUniversal(files)` classifica cada arquivo (`impTipoPlanilha` lê só as primeiras 80 linhas) e chama `handleBalanceteFile(s)` (ano atual; mês pelo nome ou `#impMesUni` → `#impMes` oculto), `CompAnos.importar` (outros anos), `importarRazaoHub` (razão) ou `Mapa.importar(files,'impSpedStatus')` (SPED). `impCarga()` mostra o que está carregado; `publicarTudo()` = `publishBaseToGitHub()` + `Mapa.publicar` se `Mapa.pendente()`.

ICV (`icv.js`, `window.ICV`, `window.icvContas()`): `ICV.montar()` cria nav/`section#page-icv` (chamado no load e depois de `montarPaginaComp`); `setPage('icv')` → `ICV.render()`. `ICV.agregarRazao(linhas)` é chamado em `importarRazaoHub` quando as linhas têm `cc`/`pj`; receita bruta pelos termos de `DRE_RECIPE[6]` (prefixo). Base: `icvContas`, `icvDim` em `buildBaseState`; `publishBaseToGitHub` tira `icvDim` do documento `base` e grava `icvdim`; `loadRemoteBase` lê `icvdim` quando `CFG.icv`. O Comparativo e o relatório à diretoria usam `icvContas()` no lugar de `CFG.icv.contas`.

Comparativo de anos (`comparar-anos.js`, `window.CompAnos`): cria o item de menu e a `section#page-anos` ao carregar; `setPage('anos')` chama `CompAnos.render()` e `setPage('imp')` chama `CompAnos.listar()`. Dados: `ANOS_HIST[ano].meses[m] = {rb, rl, mb, eb, ll, at, pl, caixa, est, cred, forn, ac, pc, pnc, acum, origem}` (resumo de cada balancete via `computeDREFromBalancete`/`computeBALFromBalancete`), salvo em `buildBaseState().anos` e restaurado nos dois pontos onde `state.ant` é lido. O ano atual vem de `D`/`BALHIST`; o ano de `ANT` (Comparativo) entra se não houver balancetes dele. Fluxo de jan até o mês = soma dos meses, parando num mês `acum` (balancete acumulado/anual guardado em dezembro). Importação: `CompAnos.importar(files)` lê o período do nome do arquivo/aba ("MM.AAAA", "AAAA-MM" ou só "AAAA" = ano inteiro) ou dos selects `#anosAno`/`#anosPer`. CSS com prefixo `.ca-`.

Painel lateral da DRE (`dre-painel.js`): `dreAbrir(tipo, id, per)`. Tipos: 't' = nó do DTREE (r); 'g' = grupo do layout (código); 'k' = conta do layout; 'x' = total do layout (índice em `dreLayoutCalc().rows`, que agora guarda `f` e `key`). `per` é o índice do mês ou 'all'. Composição: filhos do nó, ou os termos de `DRE_RECIPE` quando a linha é de total; nas folhas, as contas de `BALHIST[i]._mov` ou do razão. Lançamentos: `HubDB.lancamentosConta` só das contas da linha. As células da DRE têm a classe `.dp-cel`. Importações: `importarRazaoHub(files)` e `listarRazaoHub()` (index.html), com o leitor em `conciliacao/razao-leitor.js` (`HubRazaoLeitor.ler(wb)`), o mesmo do Book.
## index.html (painel)
| Onde | O que faz | Funções / IDs |
|---|---|---|
| `<section id="page-*">` | telas: ov, dre, av, ind, bal, lalur, mercado, mapa, agenda, conc, bookv, imp (fluxo/comp/ares são montadas por JS) | `setPage(n, el)` |
| configuração da empresa | aplica `EMP_CFG` (DRE, balanço, rótulos, telas ocultas, painéis) | `aplicarCfgEmpresa()`, `CFG`, `EMP_ID` |
| importação do balancete | lê o balancete, calcula DRE e balanço do mês | `buildCodeMap`, `conferirSaldos`, `doImport`, `computeBALFromBalancete` |
| base publicada | lê/grava `dados/base` no Firebase | `loadRemoteBase`, `publishBaseToGitHub`, `buildBaseState`, `applyBaseState` |
| Conciliação (admin) | iframes dos painéis | `CONC_PAINEIS`, `concTab(p)`, `#concTabs`, `precarregarBook`, `precarregarPaineis` |
| usuários | lista de acessos; coluna Telas | `abrirAcessos`, `admListar`, `admLiberar`; `admTelasAbrir`, `admTelasMudou`, `telasDoForm` (empresas/cadastro.js) |
| telas por cliente | esconde do menu (`.nav-item.tela-bloq`) e trava `setPage`/`openRelatorio` | `HUB_TELAS`, `aplicarTelas`, `protegerNavegacao` (empresas/cadastro.js); `HubAuth.telas` |
| empresa nova (admin) | assistente: logo, plano/balancete, classificação, cadastro; importa o balancete ao abrir | `abrirCadastro`, `cadPlano`, `cadSugerir`, `renderClass`, `cadSalvar`, `importarPendente` (empresas/cadastro.js) |

### Para mudar...
- Novo painel de conciliação: arquivo em `conciliacao/`, entrada em `CONC_PAINEIS`, botão em `#concTabs`; se for só de uma empresa, incluir no array de `aplicarCfgEmpresa` (painéis exclusivos) e em `paineis` do `empresas/<id>.js`.
- Telas ocultas por empresa: `ocultarPaginas` no `EMP_CFG`.

Balancete para a Conciliação: `doImport` põe na fila `BOOK_FILA` a `balanceteParaBook(mIdx, codeMap, soMovimento)`, que grava `balancete:aaaa-mm` no HubDB (`{mes, contas:{conta:{desc,sa,d,c,sf}}, book, red, origem:'Importações do Hub'}`), mantendo `book`/`red` do Book já importado; conta de 8 dígitos vira 1.1.01.1001 (`contaDoBook`); balancete só de movimento parte do `sf` do mês anterior no Book.

Empresas cadastradas pelo Hub: `empresa.js` lê a lista global `hubEmpresasCad` e marca `dinamica:true` (sem `empresas/<id>.js`); `empresas/generica.js` monta o `EMP_CFG` com `HubEmpresaGenerica.montar(cfg)` a partir de `hubEmpCfg` (chave da empresa; `sugerir(contas, nivel)` dá a classificação inicial; categorias em `CATS`, grupos em `GRUPOS`, linhas do balanço em `LINHAS`). `hub-auth.js`: `cadastrarEmpresa`, `listarEmpresasCad`, `lerConfigEmpresa`, `sincronizarEmpresas` (depois do login; recarrega a página se a configuração mudou, no máximo 2 vezes por `hubSyncRecarga`), `salvarAcesso(..., telas)` (array grava, null apaga, ausente mantém).

## conciliacao/sankhya.html (Relatórios Sankhya — Landix)
| Marcador | O que faz | Funções / IDs principais |
|---|---|---|
| #SEC:CONFIG | chaves, mapa conta → "Fin." padrão, contas fixas | `LS`, `FIN_PADRAO`, `CONTA_VIAGEM`, `CONTA_PCLD`, `FORA_DOS_TITULOS`, `PREF`, `RETENCOES` |
| #SEC:LEITURA | reconhece o relatório pelo título e lê as colunas | `TIPOS`, `lerRelatorio`, `lerBalancete`, `importar`, `limparMes` |
| #SEC:BALANCETE | balancete do mês (Book do Hub ou importado aqui) e observações do Book | `carregarBal`, `sf`, `analiticas` |
| #SEC:CALCULO | regras de cada conciliação | `mapaFin`, `calcular` |
| #SEC:SUPORTES | envia saldos ao Book | `publicarSuportes` |
| #SEC:TELA | resumo e abas | `render`, `abrir`, `verTitulos`, `atualizar`, `trocarMes` |
| #SEC:EXPORTACAO | Excel | `exportar` |
| #SEC:INICIO | abas, arrastar arquivos, mês do Book | (IIFE) |

## conciliacao/controles.html (Controles do Book — Landix)
No Hub são quatro abas (`ctl-diferido`, `ctl-patrimonial`, `ctl-provisoes`, `ctl-antecipadas`), todas esta página com `?sec=...`: mostra só aquele controle e publica os suportes com a fonte dele (`SECOES`). O Book importado (`aud-controles-book-v1`) é o mesmo para as quatro e chega às outras pelo evento `storage`.
| Marcador | O que faz | Funções / IDs principais |
|---|---|---|
| #SEC:CONFIG | contas de cada controle e sinal (fórmulas do Book); seção da aba do Hub e fontes | `DIFERIDO`, `PATRIM`, `PREF_ANTEC`, `TOL`, `SECOES`, `SEC`, `FONTES` |
| #SEC:LEITURA | lê as abas Controle Diferido, Controle Patrimonial, Provisão Despesas-Contingências, Despesas Antecipadas e Balancete do Book (.xlsm) | `lerDiferido`, `lerPatrimonial`, `lerSecoes`, `lerBalanceteBook`, `importar`, `limpar` |
| #SEC:BALANCETE | balancete do mês (Book do Hub ou aba Balancete do arquivo) e razão do mês (HubDB) | `carregarBal`, `sf`, `razaoConta` |
| #SEC:CALCULO | saldo esperado na data e casamento dos lançamentos do mês com o razão | `calcular`, `linhaConta`, `casar` |
| #SEC:SUPORTES | envia saldos ao Book (fonte de cada controle: "Controle diferido", "Controle patrimonial", "Provisões e contingências", "Despesas antecipadas") | `publicarSuportes` |
| #SEC:TELA | resumo e abas | `render`, `tabela`, `detalhe`, `atualizar`, `trocarMes` |
| #SEC:EXPORTACAO | Excel | `exportar` |

## conciliacao/imobilizado.html (Patrimonial — NHD e Datacom)
Controle patrimonial mantido no painel (`dados[aaaa-mm].bens`, `cfg.classes`), por empresa (chaves `aud-imob-*` com o prefixo da empresa; Firebase doc `patrimonial`). O Book é importado uma vez (`importarImob`): `lerControle` lê a aba "Controle Patrimonial" (NHD) ou "Patrimonial" (Datacom); na Datacom o bem cuja depreciação acumulada não é a fórmula (pela coluna Tempo de Uso) fica com `daFixa` (constante, como a planilha). Reduzidos: aba Book (NHD), aba Balancete (Datacom: Conta Contábil | Red.) ou `reduzidosDoHub()`. Classes com a mesma conta de custo ganham `junto` na importação (conciliadas juntas). Meses seguintes: `criarMesesAuto` com os balancetes do Book do Hub; bens novos em 3 · Bens (`novoBem`/`gravarBem`). `deprEm`: antes da data da planilha, bem já totalmente depreciado usa a fórmula desde a aquisição. `ehContaImob`: máscara 1.2.05/1.2.10 da NHD ou analíticas dos grupos das contas das classes. `ajustarPadroes` e crédito de PIS/COFINS só na NHD.

## conciliacao/reinf.html (EFD-Reinf × distribuição de lucros, por trimestre)
Painel `reinf` (só para empresas que o listam em `CFG.paineis`; Datacom). `opcoesTri` (trimestres `aaaa-Tn` dos balancetes do HubDB e dos salvos), `carregarBals` (3 balancetes do trimestre), `socios(C)` (filhas analíticas do grupo "Distribuição de lucros"; % pelo capital social subscrito, `casarSocio`), `calcular` (contábil por mês = d − c, total, proporcional, diferença com a Reinf), `setReinf` (valor digitado, aceita soma), `setObs`, `renderDiv`, `baixarXlsx`. Dados `aud-reinf-v1` = {tri:{'aaaa-Tn':{valores:{conta:{txt,v}},obs,em}}}; Firebase doc `reinf`. Não publica suporte (a conta do Book é conciliada pela regra de distribuição do `book.html`).

## book.html — distribuição de lucros
`calcDistr(bal)` / `distr()` (cache por balancete): grupo de capital (CAPITAL SOCIAL SUBSCRITO/INTEGRALIZADO) e de distribuição (DISTRIBUIÇÃO DE LUCROS); saldo esperado de cada sócio = total distribuído × % do capital (centavos no maior sócio); `excede` quando o grupo de 3 níveis acima (2.3.3) fica devedor. Em `linhaConta`, vale depois do suporte manual e do suporte de painel; `l.nota` mostra o aviso em vermelho.

## conciliacao/dctfweb.html (DCTFWeb — NHD e Datacom)
NHD: 2.1.15.1011 + contas de origem (`GR` cp/irrf/csrf, `FONTES`) com reclassificações (`LANC`). Outras empresas: `configurarEmpresa()` (1ª chamada de `render`) acha a conta pelo balancete mais recente (descrição com DCTF), põe `UNICA=true`, `GR={dctf}`, `KG=['dctf']`, `FONTES=[]`, `PUBLICA=[C_DCTF]`; `salGrupo/debGrupo('dctf')` somam `KG3`; `pagamentos` vira uma linha só; `trocarConta()` troca o texto 2.1.15.1011 pela conta da empresa; `#notaUnica` na etapa 1 explica o modo. Recibo pelo PDF ou digitado (`setTrib`); dados `aud-dctfweb-v1` (prefixo da empresa), Firebase doc `dctfweb`; suporte ao Book com fonte "DCTFWeb".

## conciliacao/datacom.html (Relatórios do Sankhya — Nuvem Datacom)
Folha (PDF do Pessoal W): `linhasPdf(f)` (pdf.js, itens agrupados por altura), `lerPdfPessoal` decide entre `lerProvisaoPdf` (RE_PROV; `linhas` = Resumo por Empresas, `extra.func` = linhas por funcionário) e `lerFolhaPdf` (eventos do Resumo Geral com `lado` P/D separados pelo x do cabeçalho "Descontos"; `extra` = bruto, desc, liq, bases 19xx, fgts, fgts13, gps). Tipos `prov13`, `provfer`, `folmes`, `foladto`, `fol13`, `folfer`, gravados no mês da competência. `PROV` (reduzido → conta, reserva se o balancete não tiver Red.), `FOL` (contas da folha). `calcProv(sec)` + `calcProvisoes()` (as duas na seção `provisoes`), `renderProvisoes` (modelo NHD: grade mês a mês com `BALS` de `carregarBalsProv`, movimento, funcionários, variações; `PROV_G` define os itens por reduzido), `calcFolha`/`renderFolha` (linhas de saldo: anterior + débitos − créditos; linhas de movimento com `lado`). `EXT_SEC` troca o rótulo .xls/PDF da importação.
No Hub são seis abas (`dtc-bancos`, `dtc-receber`, `dtc-pagar`, `dtc-consorcios`, `dtc-emprestimos`, `dtc-faturamento`), todas esta página com `?sec=...` (só "1 · Processo mensal" e "2 · Conferência" daquele assunto). Liberadas em `empresas/generica.js` `PAINEIS_EMP(sv)` (id ou título com "datacom") e removidas das outras empresas em `aplicarCfgEmpresa`. Dados: `meses` (`{aaaa-mm:{tipo:{arq,emissao,linhas}}}`) e `bal` (`{aaaa-mm:{contas,red,arq}}`) no HubDB, meta `datacom-rel` (`carregarD`, `salvar` com limite de espera `comLimite`); no localStorage `aud-datacom-rel-v1` só `{cfg:{bancos,ajCons}, ver}` (a versão antiga com `meses` no localStorage é migrada em `carregarD`). Toda aba calcula e publica os suportes de todos os assuntos, mas importa só os relatórios dela (`RELS_SEC`, `secDoRel`; textos da área em `#impTit`, `#impTxt`, `#impBt`, `#btLimpar`); `limpar` apaga só os da aba.
Composição de Clientes (aba receber): `compClientes(cliAtu)` (em `calcReceber`, devolve `R.receber.comp`): `relMes(mesAnterior(mes),'receber')` × deste mês pela chave `nufin` (coluna Nro. Financeiro; sem ela, nota|parceiro|vencimento|data), `difAbert` = saldo anterior − 1361 anterior, `difMov` = (d − c) − (novos − baixados ± alterados); com `relMes(mes,'razcli')` agrupa por nota (`notas`: emit, baixa, deb, cred, dif, sit, tit, lanc). Tela em `compH` e `detNotaH`. Razão: tipo `razcli` em `RELS`/`SECOES.receber.rels`; `lerLancamentos` (Lançamentos Contábeis) ou `HubRazaoLeitor.ler` (Relatorio_RAZAO_PRINC, `razao-leitor.js` incluído na página), só a conta `REC.clientes`, gravado por mês em `guardarRazCli`. Em `importarVarios`, relatório com `mesDaEmissao` anterior ao mês escolhido pergunta (confirm) se vai para o mês da posição.
Códigos reduzidos (`RED`, `RED_ORIGEM`) em `carregarBal`: `red` do balancete do HubDB; sem ele, o `red` de `D.bal` (mesmo mês ou o mais recente), filtrado às contas do balancete; por último `aud-book-red` (aviso em `renderPagar`). `importarVarios` aceita o balancete do Sankhya de uma aba só (cabeçalho Conta Contábil | Red. | ... | Saldo Atual), lido por `lerBalanceteBook`. No Book (`book.html`), `lerBalanceteProtheus` passou a devolver `red` quando há coluna Red.
Empréstimos (sem o 1368): `lerPriceBook(rows, nomePad)` lê tabelas Price (cabeçalho Vencto | Parc; nome do contrato na coluna J ou o nome do arquivo) da aba Empréstimos do Book ou de uma planilha avulsa (qualquer aba, em `importarVarios` antes das planilhas de controle) → `guardarPrice` junta em `D.price = {contratos:[{nome,valor,taxa,prazo,linhas:[{venc,parc,juros,amort,prest,saldo}]}],arq,em}` (HubDB `datacom-rel`; mesmo valor+prazo substitui), `tirarContrato(i)`. `calcPrice(m)`: em aberto = venc > m, CP = até m+12, juros do mês = venc == m; `lancPrice` gera os lançamentos sugeridos; `calcEmprestimos` só com as linhas da Price (`EMP.cp`, `lp`, `jurCp`, `jurLp`, `desp` com `lado:-1`); `priceH` desenha a tabela por contrato, os lançamentos e os avisos de total; textos de importação próprios da aba em `SEC === 'emprestimos'`. A tabela também vai ao Firebase (doc `datacom-price`, `priceNuvem(gravar)` via `HubAuth` do Hub pai: ao carregar fica a versão com `savedAt`/`em` mais recente; grava após importar ou tirar contrato, só admin). `MESES_HUB` (chaves `balancete:` do HubDB) entra em `montarMeses`, para escolher meses sem relatório importado; o cálculo de cada mês é sempre `calcPrice(mes)` sobre a tabela guardada.
Faturamento: `FAT.servicos` é o prefixo do grupo (3.1.1.01.01.); `calcFaturamento` agrupa o 1363 por nota (`notas`: bruto somado, `vnota` e impostos `IMP_NF` pelo maior valor da nota; linhas `dup` — idênticas, marcadas em `lerRelatorio` — ficam fora) e confere ISS (`FAT.iss`); tabela em `notasServH`. PDD e adiantamento de viagem (`?sec=pdd`, `?sec=viagem`; tipos `pdd`/`viagem` sem título, reconhecidos por `lerPlanilhaControle` pelo cabeçalho; `PDD.conta`, `VIAGEM.conta`; `calcPdd` com `dataPdd` para os incluídos no mês e `extra.{fora, sa}`; `calcViagem`; telas `renderPdd`, `renderViagem`). Parcelamentos federais: `CONTAS_PARC_EMP` (nhd/datacom) em parcelamentos-federais.html, escolhido pelo id/nome da empresa ativa. `lancParc(linhas)` (chamada no fim de `renderContabil`, desenha em `#contLanc`) gera os lançamentos sugeridos pela diferença de cada conta: 1) reclassificação CP×LP no mesmo grupo, 2) juros incorporados (juros a apropriar D × parcelamento C), 3) apropriação dos juros que sobram (despesa × juros a apropriar), 4) saldo devedor que sobra (despesa, tributo de origem se `movimentacaoMes().tot.nova`, banco se `tot.pag`); `contaDespParc` usa a conta fixa de `DESP_PARC_EMP[EMP_PARC]` (Datacom: 3.2.2.01.02.00011) ou acha a conta de despesa no balancete pela descrição (juros/atualização + parcelamento); `EMP_PARC` = 'datacom' | 'nhd'. Gravação dos extratos: `save` (só quando a assinatura dos dados muda, sem `open`/`rawPaste`) → HubDB meta `parcelamentos-federais` `{cards, em}`, localStorage `STORAGE_KEY` (sem `rawPaste`) + `STORAGE_KEY-em`, Firebase doc `parcelamentos-federais` via `nuvemParc(true)` (`HubAuth` do Hub pai, só admin); `carregarGuardado` (no início, antes de `carregarBalContabil`) escolhe a versão com `em`/`savedAt` mais recente e migra dados antigos do localStorage; `avisoGravacao` mostra erro se nada gravou.
| Marcador | O que faz | Funções / IDs principais |
|---|---|---|
| #SEC:CONFIG | assuntos e fontes; relatórios reconhecidos pelo título; colunas; regras (contas, naturezas, TOP) | `SECOES`, `SEC`, `RELS`, `COLS`, `BANCOS_PAD`, `REC`, `PAG`, `CONS`, `EMP`, `FAT` |
| #SEC:LEITURA | lê os .xls do Sankhya (cabeçalho = linha com mais colunas conhecidas) e a aba Balancete do Book (com o reduzido) | `tituloRel`, `lerRelatorio`, `lerBalanceteBook`, `importarVarios`, `mesDaEmissao`, `limpar` |
| #SEC:BALANCETE | balancete do mês (HubDB com limite de 4 s; senão o Book importado aqui) e códigos reduzidos (`RED` conta → reduzido) | `carregarBal`, `sf`, `temValor` |
| #SEC:CALCULO | uma função por assunto; `linha(o)` dá contábil, diferença e status (`ok`, `bad`, `semconta`, `fora`, `sem`) | `calcBancos`, `calcReceber`, `calcPagar`, `calcConsorcios`, `calcEmprestimos`, `calcFaturamento`, `calcular` |
| #SEC:SUPORTES | envia saldos ao Book (fontes "Saldos bancários", "Contas a receber", "Contas a pagar", "Consórcios pagos", "Empréstimos a pagar"; CP+LP só se o total fechar) | `publicarSuportes` |
| #SEC:TELA | tabela por assunto com títulos em "ver"; vínculo das contas bancárias; ajuste dos consórcios | `render`, `RENDER`, `tabela`, `itensH`, `vincular`, `vincularCampo`, `trocarAjuste`, `atualizar` |
| #SEC:PROCESSO | passos e regras da etapa 1 de cada assunto | `PROC`, `montarProcesso` |
| #SEC:EXPORTACAO | Excel (conferência e títulos) | `exportar` |

## conciliacao/folhaldx.html (Folha e encargos — Landix)
| Marcador | O que faz | Funções / IDs principais |
|---|---|---|
| #SEC:CONFIG | abas do Book lidas, grupos de contas que sem bloco devem estar zerados, IRPJ/CSLL fora, linha de provisão → conta | `ABAS`, `GRUPOS`, `FORA`, `contaProv`, `TOL` |
| #SEC:LEITURA | Book (.xlsm): Obrigações com Pessoal, Adtos Folha, Obrigações Previdenciárias/Tributárias (blocos), Provisões de Férias e 13o (tabela por mês), Balancete; TXT de integração da folha (conta de 10 dígitos, centavos, D/C, competência) | `lerSecoes`, `lerProvisoes`, `lerBalanceteBook`, `lerTxt`, `importarVarios`, `importar`, `tirarTxt`, `limpar` |
| #SEC:BALANCETE | balancete do mês (Book do Hub ou aba Balancete) e razão do mês (HubDB) | `carregarBal`, `sf`, `razaoConta` |
| #SEC:CALCULO | folha × razão (linha, histórico, total) e saldo de cada conta pelo controle | `calcular`, `casarFolha`, `casar`, `linhaConta`, `folhaDoMes` |
| #SEC:SUPORTES | envia saldos ao Book (fonte "Folha e encargos") | `publicarSuportes` |
| #SEC:TELA | resumo, folha × razão e abas de obrigações/provisões | `render`, `tabela`, `tabelaFolha`, `detalhe`, `atualizar` |
| #SEC:EXPORTACAO | Excel | `exportar` |

### Para mudar...
- Nova conta financeira ↔ conta contábil: preferir escrever "Fin. N" na observação do Book; senão `FIN_PADRAO`.
- Novo relatório: entrada em `TIPOS` + ramo em `lerRelatorio` + bloco em `calcular` + aba em `render`.

## conciliacao/icms.html (ICMS — NHD)
Área de importação `#recImport` com `data-recolher` (carrega `recolher.js`): começa recolhida.
Aba ICMS normal: `calcNormal` monta `C.linhas` (guias × relatório do fiscal por filial e UF: `fis` vem da relação de saídas `icms-saidas:aaaa-mm`, `doo` das guias Dootax com período no mês, `somaG` das guias geradas `icms-guias`); `renderNormal` desenha em `#spedBody`. Desde 2026-12-04 o SPED não é mais importado; os `icms-sped:*` já gravados só servem para `carregarIdent` reconhecer a filial das guias.
DAPI (MG): `lerDapi(texto, nome)` lê o “Rascunho da Apuração do DAPI” (quadros “Rótulo..... valor” agrupados por título em `sec`; resumo em `v`: proprio, da, st, total, deb, cred, sdev, scred, stRet, stDev); `importarDapi` grava em `icms-dapi` (`{lista:[{fil, comp, cnpj, ie, sec, v}]}`, um por filial e mês); `calcNormal` monta `C.dapi` (DAPI × guias da competência: próprio × proprio+ttd, dif. alíquota × da, ST × st MG, total, e débitos − créditos = saldo devedor) e `renderNormal` desenha em `#dapiBody`. Filial pelo CNPJ (posições 9–12).

## conciliacao/book.html (Book de conciliação) — trechos já mapeados
- Recolher/expandir: em `renderBook` as linhas levam `data-c` (conta) e as de grupo `data-pre` (prefixo: `g + '.'`, ou o subgrupo NHD sem ponto) com a seta `.tg`. `RECOLHE` (Set em `aud-book-recolhe-v1`), `aplicarRecolhe()` (classe `.oculta`, ignora com busca), `alternarGrupo`, `recolherTudo(bool)`, `abrirAteConta` (usado em `voltarLinha`); clique delegado em `#bkBody`.
- Conta de resultado só vira linha `res` (sem status) quando não tem suporte; com suporte de painel vai como linha normal. `linhaConta` aceita `sup.difConj` (diferença de um grupo conferido em conjunto).
- datacom.html: `SECOES.faturamento.fonte = 'Faturamento Sankhya'`; as linhas de faturamento têm `lado` (+1 créditos, −1 débitos) e `publicarSuportes` manda o saldo final esperado (`sf + lado × dif`); no grupo de serviços cada conta leva `difConj` quando não fecha.
| Onde | O que faz |
|---|---|
| `ehAnalitica(c, contas?)` | `ehMascaraAnalitica`: NHD `1.1.01.1001` ou 4+ níveis com o último de 5 dígitos (Landix, Datacom). Plano sem nenhuma dessas máscaras (empresa nova): `analiticasPlano(contas)` = contas sem filhas (cache `ANAL_CACHE`, WeakMap por objeto `contas`; padrão `bal.contas`). Em `.filter` use `c => ehAnalitica(c)` (o 2º argumento é o plano). `lerBook` filtra as observações depois de ler todas as contas |
| `lerBalanceteProtheus(wb)` | aba “Balancete” primeiro; cabeçalho `Conta`/`Conta Contábil`/`ContaContabil` + Descrição/Título + alguma coluna de saldo/débito/crédito (evita abas de ajustes) |
| `renderBook()` grupos | pelos níveis da conta: `sg.slice(0,2)`, `sg.slice(0,3)` e cada nível intermediário existente (`grpVistos`); na NHD o subgrupo continua `conta.slice(0,8)` |
| `importarRazao(files)` | importa o razão (Protheus "Lançamentos Contábeis" pela coluna Conta; Sankhya pelos blocos "Conta Contábil:") e grava no HubDB (`gravarRazao`) |
| `lerRazaoSankhya(rows)` | leitor do razão do Sankhya: débito, crédito e saldo = três últimos números do lançamento; saldo anterior = 1º cabeçalho da conta |
| `PAINEL_REGRA` / `PAINEL_FONTE` | conta → painel de conciliação que abre ao clicar (Datacom: fontes "Saldos bancários", "Contas a receber", "Contas a pagar", "Consórcios pagos", "Empréstimos a pagar" → `dtc-*`) |

## Dados persistidos
- localStorage (com prefixo `emp:<id>:` fora da NHD): `aud-sankhya-v1` (relatórios por mês), `aud-controles-book-v1` (abas de controle do Book), `aud-folha-landix-v1` (Book e TXT da folha da Landix), `aud-hub-suportes` / `aud-hub-suportes-hist` (suportes para o Book), `aud-hub-mes` (mês do Book), `nhdDashBase` (base local do admin).
- IndexedDB `HubDB`: `balancete:aaaa-mm` → `{contas:{conta:{desc,sa,d,c,sf}}, book:{conta:{obs,...}}, red}`; `razao`.
- `HubDB.completarComRazao(meses, info?)` (hub-db.js): cria no `balancete:aaaa-mm` as contas que só estão no razão do mês (`auto:'razao'`, lista em `contasNovas`), com as contas-mãe somadas. É chamada por `gravarRazao` (que devolve `novas`), `removerRazaoMeses` e `limparRazao` (que desfazem), `importarBalancete` (book.html) e `balanceteParaBook` (index.html). No Book, `msgContasNovas(nv)` avisa e `descConta` mostra a etiqueta `.tag-nova`.
- Aviso de balancete novo (hub-db.js): `setMeta`/`delMeta` de chave `balancete:*` chamam `avisarBal`, que grava `aud-hub-balancete-ver` (`{mes, t}`) no localStorage. O ouvinte "storage" do próprio hub-db.js chama as funções de `HubDB.aoMudarBalancete(fn)`, se houver; senão recarrega a página quando ela está em `/conciliacao/` (atraso de 600 ms para juntar gravações seguidas; trava `recarga-bal:` no sessionStorage, 3 em 20 s). Ao mudar o hub-db.js, subir o `?v=` nas 18 páginas.
- Contas novas por painel: bancos `razaoDoBook` (completa o razão em cache do mesmo mês), tributos `incluirContasNovas` (2.1.15.xxxx; `dados.ignoradas`), folhaldx `calcular` e controles `calcular` (filtro por prefixo aceita movimento com saldo zero).
- Firestore: `acessos/<email>`, `dados/{base,agenda,vendas}` (NHD), `empresas/<id>/dados/*`, `book/*`.

## conciliacao/inventario.html (Inventário — NHD)
`lerConferencia(wb, nome)`: cada aba com cabeçalho Conta / Saldo atual / Relatório P7 vira uma filial; guarda as contas 1.1.10.* e as que têm P7 (`{c, d, sf, p7}`); mês por `mesDe` ("estoques em dd/mm/aaaa" › "(Mês/aaaa)" › nome do arquivo). `dados.meses[aaaa-mm] = {arquivo, em, info, filiais:[{nome, linhas}]}` em `aud-inventario-v1` e no Firebase (`dados/inventario`). `calcular(m)` soma as filiais por conta e compara com `balancete:aaaa-mm` do HubDB; `publicarSuportes()` grava em `aud-hub-suportes` (fonte "Inventário", saldo = soma do P7). No Book: `PAINEL_FONTE['Inventário']`, `PAINEL_REGRA` `/^1\.1\.10\.100[1-6]$/` → `inventario`.
PDF do P7 (etapa 4): `linhasPdf(f)` (pdf.js, agrupa por altura e separa as linhas coladas no "||") › `lerP7(linhas)` lê firma, CNPJ, "estoques existentes em", blocos (`EM ESTOQUE`, `EM PROCESSO`, `EM TERCEIROS`, `DE TERCEIROS`), classes (`CLASSE ===>`) e itens (colunas separadas por "|"); "ESTOQUE INEXISTENTE" = filial sem estoque. Filial = `filNum` (MATRIZ = 1, senão o número; casa com a aba "Filial N" da planilha). `dados.pdf[aaaa-mm]['Filial N'] = {n, arquivo, firma, cnpj, data, totalGeral, blocos}`; itens à parte em HubDB `inv-itens:aaaa-mm` e Firebase `dados/inventario-itens-aaaa-mm` (`[bloco, classe, ncm, cod, desc, un, qtd, unit, valor]`). `CLASSE_CONTA` (classe › 1.1.10.100x) e `BLOCO_CONTA` (em processo › 3001, em terceiros › 3002, de terceiros › 3003). `pdfPorConta(m)` soma o bloco em estoque por conta; em `calcular`, `x.pdf` e `x.ref` (PDF se importado, senão P7 da planilha) — `x.ref` é o saldo do suporte do Book. `okLeit`/`chkLeit`: soma dos itens × total da classe com tolerância de arredondamento por item. `alertaDe`: negativo, valor sem quantidade, quantidade sem valor.

## index.html — faixa de abas da Conciliação
`#concTabs` (`.conc-tabs`) rola na horizontal sem barra; o script logo após `empresas/cadastro.js` envolve a faixa em `.conc-faixa` com dois `.conc-seta` (‹ ›), arrastar com o mouse, roda do mouse para o lado e `fim()` (ResizeObserver/MutationObserver) que esconde ou apaga as setas. O Book fica `position:sticky` à esquerda; `concTab()` traz a aba ativa para a vista.

## conciliacao/recolher.js (v3)
Áreas `[data-recolher]` ganham a barra “▸ título” (recolhe/abre, estado em `aud-recolher:<página>:<id>`). Se o painel tem `section#tab-processo`, um MutationObserver na classe `active` dela põe `body.fora-processo` nas outras etapas, e o CSS esconde a barra, a área e qualquer elemento com a classe `.so-processo` (botões de importar soltos na barra de cima, como em consórcios e parcelamentos): importação só no Processo mensal. Imobilizado: a caixa “Importar a planilha” fica dentro de `#tab-processo`.

## empresas/generica.js — nome da aba
`nomeAba(n)` (fantasia › curto › título; maiúsculas viram iniciais maiúsculas, sem LTDA/ME/EPP) vira `CFG.aba`; em `index.html` `document.title=(CFG.aba||CFG.titulo)+' · Hub Contábil'`.

## index.html — logo do topo
`.tb-logo.logo-selo` (classe posta por `CFG.logoSeloClaro`) tem `padding:5px 10px` e `border-radius` nos dois temas (no celular 3px 7px, altura 28px); `html[data-theme=light]` só acrescenta o fundo `#0F2035`. Assim a logo não muda de tamanho ao trocar o tema.

## index.html — barras de rolagem
`::-webkit-scrollbar` 10px; puxador `rgba(201,168,76,.32)` (claro: `rgba(26,58,107,.28)`), borda transparente de 2px com `background-clip:padding-box`, mínimo 40px, mais forte no `:hover`. `.conc-tabs::-webkit-scrollbar{display:none}` continua valendo.

## index.html — CFG nulo na NHD
`var CFG=(window.EMP_CFG&&EMP_CFG.id===EMP_ID)?EMP_CFG:null` › na NHD `CFG` é `null`. Toda leitura de opção da empresa fora de bloco `if(CFG)` usa `(CFG&&CFG.x)`; `loadRemoteBase` em especial: um erro ali impede o redesenho e os clientes ficam com os dados do código.

## index.html — hubFavicon (auto)
`CFG.favicon.auto` (empresas genéricas com logo): procura nas colunas da logo o 1º bloco com conteúdo seguido de um vão ≥ 4% da largura; se o bloco tem < 60% da largura e proporção entre 0,4 e 2,5, o ícone da aba usa só esse bloco (o símbolo). Senão, a logo inteira.

## index.html — competência na importação
`importarUniversal`: `impPeriodoConteudo(wb)` primeiro (o nome do Sankhya traz a data de emissão) › `impPeriodo(nome)` (CompAnos) › `impPeriodoTexto(nome)` (mmaaaa, aaaamm, nome do mês); `impPeriodoConteudo(wb)` (15 primeiras linhas das 3 primeiras abas; linhas com período/competência/referência/data-base, sem emissão) › `impMesPorSaldos(f)` (compara `cm.a` e `cm.f` com `BALHIST[m]._sf`, ≥ 90% das contas). A origem aparece em `#impInfoComp`. `handleBalanceteFiles(files, meses)` recebe os meses já achados.
`impTipoPlanilha(wb)`: linha com saldo anterior + débito(s) + crédito(s) + saldo atual e sem DATA = balancete (antes de testar “Conta Contabil” do razão).

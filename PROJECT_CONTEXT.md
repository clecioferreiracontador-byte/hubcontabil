# Hub Contábil (Audicon)

**Objetivo:** painel do fechamento mensal para clientes da Audicon: DRE, balanço e índices, LALUR, fluxo de caixa, mercado, mapa de vendas, agenda, relatório consolidado e as telas de conciliação (Book e painéis por conta).
**Situação:** em produção para NHD Foods, Landix Sistemas e Centerfrio; demonstração comercial com empresa fictícia em `?demo` (2026-11-30).
**Responsável:** Clécio Ferreira (Audicon Contadores).
**Local oficial:** repositório GitHub `clecioferreiracontador-byte/hubcontabil` (pasta local `Documents\GitHub\nhdfoods-dashboard`). Site: GitHub Pages `.../hubcontabil/`.
**Stack / onde roda:** HTML + JS puro no navegador (sem build), GitHub Pages. Login e dados no Firebase (Auth + Firestore, projeto `hub-contabil-21f89`); dados locais de conciliação no navegador (localStorage + IndexedDB `HubDB`).
**Como abrir/implantar:** commit e push na `main` publicam no Pages em 1–2 min. Teste local: `python -m http.server` na pasta e abrir `http://127.0.0.1:<porta>/` (login real precisa de conta liberada; `?demo` abre sem Firebase). Regras do Firestore: `firestore.rules` é cópia de referência; o que vale é publicado à mão no console do Firebase.

## Arquivos principais
| Arquivo | Papel |
|---|---|
| index.html | painel inteiro (telas, cálculos da DRE/balanço/LALUR, importação do balancete, admin) |
| empresa.js | empresa ativa, prefixo `emp:<id>:` no localStorage, modo `?demo` |
| empresas/<id>.js | configuração de cada empresa (`EMP_CFG`: DRE, balanço, telas, painéis de conciliação) |
| auth/hub-auth.js | login Firebase, leitura/gravação dos dados publicados, modo demo |
| conciliacao/*.html | telas de conciliação (abrem em iframe na área Admin › Conciliação) |
| conciliacao/hub-db.js, mes-hub.js | base local (balancete/razão) e mês do Book + suportes compartilhados |
| agenda/, mercado/, mapa/ | módulos das telas Agenda, Mercado e Mapa de vendas |
| demo/ | entrada e dados fictícios da demonstração comercial |

## Arquivos de contexto
| Arquivo | Ler quando |
|---|---|
| contexto/MAPA_CODIGO.md | qualquer alteração de código |
| contexto/DECISOES.md | mudar comportamento, layout ou arquitetura |
| contexto/HISTORICO.md | entender por que algo está como está |
| contexto/BRIEFING.md | mudar regra de negócio, escopo ou critério de aceite |

## Regras e padrões do projeto
- Identidade Audicon (azul #122A4F, dourado #CD9A56). Ícones sempre monocromáticos em traço (SVG `currentColor`), nunca emoji colorido.
- Nova empresa = entrada em `empresa.js` + `empresas/<id>.js`; dados dela separados (chaves `emp:<id>:`, banco local `audicon-hub-<id>`, Firestore `empresas/<id>/...`).
- Dados de cliente nunca entram no repositório público (arquivos de fechamento ficam fora do repo).
- Painel de conciliação manda o saldo comprovado ao Book em `aud-hub-suportes` (`{saldo, data aaaa-mm-dd, fonte, detalhe}`, sinal do balancete: devedor +, credor −).
- Ao mudar arquivo carregado pelo index, subir o `?v=` da tag `<script>`.

## Problemas conhecidos
- Landix: relatório Sankhya 2500 (empréstimos) traz títulos a receber (mesmo conteúdo do 2607) — conferir o relatório no Sankhya.
- Landix: Fin 176 e Fin 118 aparecem em duas contas na observação do Book (o painel Sankhya não manda suporte dessas contas).

## Pendências / próximos passos
- Landix: demais conciliações adaptadas uma a uma.

## Últimas alterações
- 2026-12-04 — Clécio Ferreira — **Importações com uma caixa só** ("Importar arquivos", também arrastando): reconhece pelo conteúdo o balancete do mês, balancetes de anos anteriores (ano ≠ atual no nome do arquivo ou das abas), o razão (cabeçalho com Data/Débito/Crédito ou o layout do Sankhya) e o SPED Fiscal (.txt com |0000|), e chama o importador de cada um (`importarUniversal`). "Salvar base atual" e "Publicar e atualizar para todos" (`publicarTudo`: base + mapa, se houver rascunho) ficam sempre visíveis. A tela "Comparar anos" passou a se chamar **Comparativo**; o Comparativo antigo da Centerfrio virou "Comparativo do período".
- 2026-12-04 — Clécio Ferreira — **ICV dos gestores em tela própria** (`icv.js`, menu após o Comparativo, só empresas com `CFG.icv`, hoje a Centerfrio), fora do Comparativo. Naturezas de saída marcáveis: todas as contas de despesa com movimento; o admin define o padrão da empresa (`ICV_CONTAS`, vai na base), o cliente pode marcar outras só no navegador dele (`icvContasUsr`); sem escolha vale `CFG.icv.contas`. **ICV por centro de resultado e por projeto**: o leitor do razão (`razao-leitor.js` v2) lê as colunas de centro de custo/resultado e de projeto de qualquer sistema; a importação resume em `ICV_DIM["aaaa-mm"]` (receita bruta e gastos por natureza de cada centro/projeto), publicado no documento próprio `icvdim` (fora da base, por causa do limite de 1 MB). Filtros de período, centro, projeto e visão com/sem ajuste; ICV próprio do centro = saídas ÷ receita bruta lançada nele.
- 2026-12-04 — Clécio Ferreira — Nova tela "Comparar anos" (`comparar-anos.js`, menu logo após a DRE): indicadores de vários exercícios lado a lado (receitas, resultado bruto, EBITDA, resultado líquido, margens, ativo, PL, disponibilidades, estoques, contas a receber, fornecedores, liquidez corrente, endividamento e NCG), variação ano a ano e gráficos de receita/resultado e de margens. Dois modos: "Mesmo período (jan–mês)" e "Ano fechado" (todos os meses importados; o ano em andamento aparece como "2026 (OUT)"). Os anos anteriores entram em Importações › "Anos anteriores": vários balancetes de uma vez, um por mês (mês no nome), uma aba por mês ou o balancete do ano inteiro; ficam em `ANOS_HIST` e vão junto com a base salva/publicada (`anos`). Tela incluída na lista de telas por cliente.
- 2026-12-04 — Clécio Ferreira — **DRE com painel lateral** (`dre-painel.js`, `DrePainel`/`dreAbrir`). Clicar num valor da DRE (mês ou anual) ou no nome da linha abre um painel à direita com: o valor do período; as linhas ou contas que compõem o valor (clicáveis, com "voltar" e conferência da soma); o histórico mensal do ano em barras (clicar troca o período ou mostra o acumulado); a análise vertical; e os lançamentos do razão com filtro por conta e por texto (histórico/lote/conta/valor), ordem por data ou por maiores valores e exportação para Excel. Vale para todos os usuários. O cliente sem razão local pode carregar o razão publicado pela Audicon. Funciona na DRE em árvore e no layout da empresa (`CFG.dreLayout`). O antigo modal de lançamentos não é mais aberto pela DRE. **Importações** ganhou mais dois blocos: *Importação do Razão* (mesmo leitor do Book, agora em `conciliacao/razao-leitor.js`, grava no HubDB e cria as contas novas no balancete do Book) e *Importação do SPED Fiscal* (`Mapa.importar`/`Mapa.publicar` com mensagem na própria tela; `mapa.js` v=2).
- 2026-12-04 — Clécio Ferreira — Menu lateral recolhível: botão no canto de cima da lateral, acima de "Análise" (`.sb-topo` › `#tbSb`, `sbMini()`; antes ficava ao lado da logo), deixa só a coluna de ícones (58px), com o nome de cada tela na dica do ícone. A escolha fica salva no navegador (`hubSbMini`, chave global em `empresa.js`, que passou para v=7). No celular o botão não aparece, porque lá o menu já é a barra horizontal.
- 2026-12-04 — Clécio Ferreira — Book: no grupo 2, o saldo suporte digitado positivo só vira credor (negativo) quando a conta não está com saldo devedor. Contas de PL devedoras (ex.: 2.3.01.3001 Ajuste de exercícios anteriores) agora conciliam digitando o próprio saldo final.
- 2026-12-04 — Clécio Ferreira — **Contas novas entram sozinhas nos painéis.** Ao importar o razão, a conta que está no razão do mês e não existe no balancete guardado (criada depois do fechamento anterior) é criada no balancete do Book (`HubDB.completarComRazao`, em `conciliacao/hub-db.js`). Ela recebe o saldo anterior (saldo final do mês anterior ou o "Saldo anterior" do razão), o débito e o crédito do razão e o saldo final calculado, e as contas-mãe são somadas. Essas contas ficam marcadas (`auto:'razao'`, etiqueta "nova · do razão" no Book), são refeitas a cada importação, saem quando o razão é removido e voltam se um balancete for importado depois. Por painel: Bancos inclui as contas 1.1.01 novas do Book mesmo com o razão já carregado, se for o mesmo mês. Tributos inclui as 2.1.15.xxxx novas do balancete, com o saldo anterior como lançamento de abertura (as removidas à mão ficam em `dados.ignoradas`). Folha Landix e Controles (antecipadas) passam a incluir também as contas novas com movimento e saldo zero. Os painéis de contas fixas por papel (ICMS, PIS/COFINS, DCTFWeb, subvenção, folha NHD, parcelamentos, consórcios, provisões) continuam com a conta ligada à mão. `hub-db.js?v=5`.
- 2026-12-04 — Clécio Ferreira — ICMS (NHD), aba ICMS normal: nova importação do PDF “Rascunho da Apuração do DAPI” (MG), por filial e mês, e quadro “Apuração do DAPI × guias geradas”: ICMS próprio, diferença de alíquota e ST das saídas internas da DAPI × guias da competência; o ST retido também × ST + FCP ST das notas para MG no relatório do fiscal; e a conferência interna débitos − créditos = saldo devedor. Novo indicador “Guias × DAPI (MG)” e aba no Excel do mês.
- 2026-12-04 — Clécio Ferreira — Área técnica › **Nova empresa**: cadastro de empresa pelo próprio Hub (nome, CNPJ/cidade, logo e plano de contas ou balancete .xlsx). O Hub sugere a classificação dos grupos (DRE por categoria; ativo/passivo/PL e linhas do balanço), o admin confere (com a conferência de resultado e de ativo × passivo + PL) e, ao cadastrar, a configuração vai para o Firebase (`empresas/<id>/dados/config` e a lista em `empresas/_cadastro/dados/lista`), a empresa entra no seletor do topo e o balancete do cadastro é importado ao abrir a empresa (DRE, balanço e Book). LALUR, mercado, mapa e conciliações ficam para a personalização. **Telas por usuário**: em Usuários e acessos, coluna "Telas" para escolher as telas que cada cliente vê (vale em todas as empresas dele; campo `telas` em `acessos/<email>`; sem o campo = todas). A restrição é só de interface: os dados da empresa continuam legíveis para quem tem a empresa liberada.
- 2026-12-04 — Clécio Ferreira — O balancete importado em Área técnica › Importações vai sozinho para o Book de conciliação (HubDB `balancete:aaaa-mm`), de onde todos os painéis da Conciliação leem: não é mais preciso importar o balancete de novo no Book. Observações e status do Book do mês são mantidos.
- 2026-12-04 — Clécio Ferreira — ICMS (NHD), aba ICMS normal: o quadro "SPED × guias" virou "Guias × relatório do fiscal" (ST e DIFAL + FCP das notas da relação de saídas, por filial e UF, × guias geradas + guias Dootax); a importação do SPED saiu do painel. O ICMS próprio aparece só com o valor das guias.
- 2026-12-03 — Clécio Ferreira — Landix: "Controles do Book" separado em quatro abas no Hub (Controle diferido, Controle patrimonial, Provisões e contingências, Despesas antecipadas), cada uma com o próprio suporte e a própria ligação no Book.
- 2026-12-03 — Clécio Ferreira — painel "Folha e encargos" (Landix): TXT de integração da folha × razão; obrigações com pessoal, adiantamentos, previdenciárias, tributárias e provisões de férias e 13º do Book × balancete, com suporte para o Book (contas 2.1.1.02/03/04/06 e 1.1.2.05, menos IRPJ/CSLL).
- 2026-12-03 — Clécio Ferreira — painel "Controles do Book" (Landix): controle diferido, patrimonial, provisões/contingências e despesas antecipadas × balancete e razão; extratos BB Rende Fácil, Bradesco e Itaú (lançamentos) e razão MC1 na conciliação bancária.
- 2026-11-30 — Clécio Ferreira — Book: importar razão aceita o razão do Sankhya (Relatorio_RAZAO_PRINC).
- 2026-11-30 — Clécio Ferreira — Relatórios Sankhya: PDD concilia pelo Vlr. Desdob. (coluna G do 2607) e vai ao Book.
- 2026-11-30 — Clécio Ferreira — Relatórios Sankhya: vários arquivos pelo importador normal (botão extra retirado).
- 2026-11-30 — Clécio Ferreira — Relatórios Sankhya: importar vários arquivos de uma vez (correção) e botão fixo na barra.
- 2026-11-30 — Clécio Ferreira — painel "Relatórios Sankhya" (Landix): saldos financeiros, clientes/PDD, fornecedores, parcelamentos/empréstimos, receita e retenções.

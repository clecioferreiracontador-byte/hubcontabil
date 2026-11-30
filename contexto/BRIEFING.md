# Briefing

## 2026-11-30 — Clécio Ferreira — Conciliação com os relatórios do Sankhya (Landix)
- Objetivo / usuário final: a equipe Audicon (admin do Hub) confere no fechamento da Landix os saldos do financeiro do Sankhya contra o balancete, como o Book já faz à mão por aba.
- Dados: relatórios exportados do Sankhya em .xls (Saldos Contas, Saldos Contas Viagem, 960, 2607, 1108, 2627, 2500, 2311, 2115); balancete do Book do Hub ou o "Relatorio_balancetePrincipal" do Sankhya. Guardados no navegador por mês.
- Regras: vínculo conta ↔ "Fin. N" pela observação do Book; clientes e fornecedores por conta analítica (valor desdobrado); parcelamentos curto/longo prazo pela coluna "Prazo CP_ou_LP"; receita = contas 3.1.1.01 (sem as de CPC 47, .00050 em diante) × 2311 bruto + 2115 faturado; retenções = débitos do mês das contas de imposto retido × colunas do 2311 (+ IR do 2115).
- Onde roda / entrega: Hub › Admin › Conciliação › Relatórios Sankhya (só Landix).
- Critérios de aceite:
  - [x] Bate saldo e aponta diferenças por conta, com causa provável (nota sem número, Fin. fora do relatório, conta sem vínculo)
  - [x] Exporta Excel
  - [x] Envia o suporte ao Book
  - [ ] Conferido dentro do Hub logado com o Book de nov/2026 importado
- Fora de escopo: conciliação bancária com extrato (já existe), Controle Diferido.
- Atualização 2026-11-30: PDD entra na conciliação (PCLD × soma do Vlr. Desdob., coluna G do 2607) e vai como suporte ao Book.
- Premissas: os relatórios importados são do mês selecionado (a emissão costuma ser no fim do mês ou no início do seguinte) [ASSUMIDO].

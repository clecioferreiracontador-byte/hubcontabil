# Decisões

## 2026-11-30 — Clécio Ferreira — Relatórios Sankhya num painel único da Landix
- Decisão: um painel (`conciliacao/sankhya.html`) com abas por relatório, em vez de um painel por relatório.
- Porquê: todos os relatórios vêm do mesmo export do Sankhya e são importados juntos; o resumo mostra o mês inteiro.
- Alternativa rejeitada: adaptar os painéis da NHD (contas fixas da NHD).

## 2026-11-30 — Clécio Ferreira — vínculo conta ↔ conta financeira pela observação do Book
- Decisão: o código "Fin. N" escrito nas Observações do Book da Landix é a fonte do vínculo; `FIN_PADRAO` (tirado do Book de out/2026) só cobre quando o Book do mês não tem a observação.
- Porquê: a equipe já mantém esse vínculo no Book; evita configuração duplicada.

## 2026-11-30 — Clécio Ferreira — PDD concilia pelo Vlr. Desdob.
- Decisão: a PCLD (1.1.2.03.00001) concilia com a soma do "Vlr. Desdob." (coluna G) do 2607 e vai ao Book como suporte.
- Porquê: regra do Book da Landix, definida pelo responsável. O Vlr Líquido aparece só como informação.

## 2026-11-30 — Clécio Ferreira — o que vai como suporte ao Book
- Decisão: só saldos (bancos/aplicações/adiantamentos, viagem, clientes, PDD, fornecedores, parcelamentos CP/LP quando há uma conta só em cada prazo). Empréstimos (2500), receita e retenções ficam só na tela.
- Porquê: 2500 vem com conteúdo errado; receita e retenções são movimento do mês, não saldo.

## 2026-11-25 — Clécio Ferreira — demonstração comercial pelo próprio Hub (`?demo`)
- Decisão: modo demo no mesmo código, sem Firebase, com dados de `demo/dados`.
- Porquê: a demo acompanha qualquer mudança de tela sem manter cópia.

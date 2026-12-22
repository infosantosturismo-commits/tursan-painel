# Tursan · Painel das garagens

Sistema de gestão diária das garagens da Tursan (Paciência, Curicica e Resende).

- `lancamento.html`: app dos gerentes. Entram com e-mail e senha e lançam o dia da garagem (viagens por contrato, atrasos, não realizadas, pessoal, frota, diesel, manutenção), os atrasos com motivo, as ocorrências, as multas e a frota.
- `painel.html`: painel da diretoria. Indicadores com metas e o cálculo de cada número, pendências e ações, operação, atendimento, manutenção, multas, reuniões com pauta e ata, metas, importação de planilhas e cadastro de acessos.
- `painel.html?demo` e `lancamento.html?demo`: demonstração com números fictícios. Não grava nada.
- `index.html`: página de entrada com os dois botões.

Os dados ficam no Supabase (tabelas `tursan_perfis`, `tursan_dados` e `tursan_config`). Cada gerente só grava na garagem dele; só a diretoria mexe em metas, contratos e acessos.

## Primeiro acesso
Abra `painel.html`. Enquanto não houver ninguém da diretoria, aparece "Primeiro acesso" para criar a conta da diretoria. Depois, em "Metas e acessos", cadastre os gerentes, os contratos e a frota.

## Pastas
- `fonte/`: arquivos de origem. `montar.py` junta tudo nos dois HTML finais.
- `supabase/migrations/`: estrutura do banco e regras de acesso.
- `supabase/functions/tursan-gerentes/`: função do servidor que cria as contas dos gerentes e troca senhas.

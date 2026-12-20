# Painel FiriDev: back-end (Supabase)

Banco e login do painel interno da FiriDev, usado só pelos sócios (Fabio e Enzo).
Guarda clientes, sites, mensalidades e cobranças, acessos (senhas cifradas),
manutenções, custos e calcula o lucro do mês já dividido por 2.

## O que tem aqui

| Arquivo | O que faz |
|---|---|
| `supabase/migrations/..._base.sql` | Tabelas, RLS (só sócios), normalização de CPF/CNPJ/WhatsApp, auditoria |
| `supabase/migrations/..._cofre.sql` | Cofre de senhas cifradas (pgcrypto + Vault) |
| `supabase/migrations/..._financeiro.sql` | Geração automática de mensalidades e custos, pagamento, manutenção, relatórios de lucro |
| `supabase/migrations/..._cron.sql` | Roda a geração todo dia às 06:00 (Brasília) |
| `supabase/migrations/..._tarefas.sql` | Quadro de tarefas do dia (A fazer, Fazendo, Feito) |
| `supabase/migrations/..._ideias.sql` | Lousa de ideias (notas e ligações) |
| `supabase/migrations/..._agenda.sql` | Agenda (calendário): compromissos com horário ou dia inteiro, repetição e exceções |
| `CONTRATO.md` | Como o front chama cada coisa, com código pronto |
| `testes/` | Testes em Postgres local |

### Tabelas

- **admins**: quem pode entrar no painel (user_id + nome).
- **clientes**: dados completos (PF/PJ, CPF/CNPJ, contato, endereço, origem, status).
- **projetos**: os sites de cada cliente, com domínio, hospedagem, banco, repositório e vencimentos.
- **assinaturas**: mensalidade (ou trimestral, semestral, anual) com valor e dia de vencimento.
- **cobrancas**: uma por mês de cada assinatura (geradas sozinhas) + avulsas (site novo, manutenção).
  Status `pendente`, `pago` ou `cancelado`. "Atrasado" é calculado na view `cobrancas_situacao`.
- **acessos** + **acessos_segredos**: logins de hospedagem, domínio, Supabase, Git etc. A senha fica cifrada em outra tabela que ninguém lê direto.
- **manutencoes**: histórico por site (data, o que foi feito, quem fez, horas, valor).
- **custos_recorrentes** + **custos**: custos fixos lançados sozinhos todo mês e custos avulsos.
- **agenda**: compromissos dos sócios (dia, hora de início/fim ou dia inteiro com `dia_fim`, cor, cliente, quem vai).
  `repetir` = nao/diario/semanal/mensal/anual até `repetir_ate`; `excecoes` guarda os dias apagados ou editados à parte.
- **auditoria**: quem criou, mudou, apagou ou revelou senha, e quando. Ninguém apaga.

### Regras de negócio

- **Lucro do mês** = soma do que foi **recebido** no mês (pela data do pagamento) − custos do mês.
  **Lucro por sócio** = lucro ÷ 2 (função `numero_socios()`; troque o 2 se entrar alguém).
- Mensalidades e custos recorrentes do **mês atual e do próximo** são gerados todo dia, sem duplicar.
  Dia 31 vira o último dia do mês em meses curtos.
- Mudou o valor ou o dia de uma assinatura: as cobranças **pendentes** do mês atual em diante são refeitas.
  As pagas e canceladas não mudam. Desativou: as pendentes do mês atual em diante somem.
- Assinatura criada com início no passado só gera do mês atual em diante (não cria dívida retroativa).
- Se um site (projeto) é informado, o cliente é sempre o dono do site (o banco corrige sozinho).
- CPF/CNPJ, WhatsApp, telefone e CEP são salvos só com dígitos. Pode mandar com máscara.

## Instalação passo a passo

1. **Criar o projeto** em supabase.com, região **South America (São Paulo)**.
2. **Rodar as migrações**, em ordem, no SQL Editor (ou `supabase db push` com a CLI):
   `..._base.sql`, `..._cofre.sql`, `..._financeiro.sql`, `..._cron.sql`.
3. **Criar a chave do cofre** no SQL Editor (gere uma senha longa e aleatória, 32+ caracteres, e guarde num lugar seguro fora do Supabase também):
   ```sql
   select vault.create_secret(encode(extensions.gen_random_bytes(32), 'base64'), 'cofre_firidev');  -- gera a chave lá dentro
   ```
   Se perder essa chave, as senhas salvas no cofre não podem mais ser lidas.
4. **Desligar cadastro público**: Authentication > Sign In / Providers > desmarcar "Allow new users to sign up".
5. **Criar os dois logins**: Authentication > Users > Add user (e-mail e senha) para o Fabio e o Enzo.
6. **Liberar os dois no painel** (SQL Editor):
   ```sql
   insert into public.admins (user_id, nome)
   select id, 'Fabio' from auth.users where email = 'EMAIL-DO-FABIO';
   insert into public.admins (user_id, nome)
   select id, 'Enzo' from auth.users where email = 'EMAIL-DO-ENZO';
   ```
7. Pegar a **Project URL** e a **chave publicável (anon)** em Project Settings > API. Elas vão no `config.js` do front (etapa 2). A chave `service_role` **nunca** vai para o front.

Não há segredos de Edge Function nesta etapa (sem pagamento online nem avisos ainda).

## Testes

```bash
# Postgres 16 local, sem Supabase
PGHOST=... PGPORT=... PGUSER=postgres ./backend/testes/rodar.sh
```

Cobrem: visitante e usuário não-sócio sem acesso, normalização de dados, geração de
mensalidades (mensal, trimestral, anual, dia 31) sem duplicar, mudança de valor,
desativação, pagar duas vezes, cancelar e reabrir, atraso, custos recorrentes,
manutenção com cobrança, lucro ÷ 2, cofre (salvar, revelar, apagar, sem chave),
auditoria e funções internas bloqueadas.

**Não testado:** o Supabase real (Auth, Vault e pg_cron foram simulados) e o front, que é a etapa 2.

## Segurança

- RLS ligado em todas as tabelas; só quem está em `admins` lê ou escreve.
- Visitante (`anon`) não tem permissão em nada.
- Senhas cifradas com `pgp_sym_encrypt`; a chave fica no Vault. Revelar uma senha exige login de sócio e fica registrado na auditoria.
  Atenção: quem tem a chave `service_role` ou acesso de dono ao banco consegue decifrar. Proteja a conta do Supabase com 2FA.
- A auditoria não pode ser alterada nem apagada pelo painel.

## Próximos passos (fora desta etapa)

- Front do painel (etapa 2 e 3).
- Avisos de vencimento por e-mail/WhatsApp.
- Cobrança online (Pix pelo Mercado Pago) com baixa automática.
- Reembolso entre sócios quando um paga um custo do próprio bolso.

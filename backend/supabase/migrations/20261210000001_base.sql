-- =====================================================================
-- Painel FiriDev: tabelas base, RLS e gatilhos
-- Só os sócios (tabela admins) leem e escrevem. Visitante não vê nada.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Utilitários
-- ---------------------------------------------------------------------

-- Data de hoje no fuso de São Paulo (o banco do Supabase roda em UTC).
create or replace function public.hoje()
returns date
language sql stable
set search_path = ''
as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

-- Em quantas partes o lucro é dividido (Fabio e Enzo).
create or replace function public.numero_socios()
returns integer
language sql immutable
set search_path = ''
as $$ select 2 $$;

create or replace function public._set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Sócios com acesso ao painel
-- ---------------------------------------------------------------------
create table public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  nome       text not null check (length(trim(nome)) > 0),
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean
language sql stable
security definer
set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

-- Sócios veem a lista de sócios (para mostrar "feito por Fabio/Enzo").
-- Cadastro de sócio só pelo SQL Editor do Supabase (ver README).
create policy admins_select on public.admins
  for select to authenticated using (public.is_admin());
revoke insert, update, delete on public.admins from anon, authenticated;

-- ---------------------------------------------------------------------
-- Clientes
-- ---------------------------------------------------------------------
create table public.clientes (
  id              uuid primary key default gen_random_uuid(),
  nome            text not null check (length(trim(nome)) > 0),
  tipo_pessoa     text not null default 'PF' check (tipo_pessoa in ('PF', 'PJ')),
  documento       text,          -- CPF (11) ou CNPJ (14), só dígitos
  razao_social    text,
  nome_contato    text,          -- quem fala pela empresa, se PJ
  email           text,
  whatsapp        text,          -- só dígitos, com DDI/DDD (ex.: 5511999998888)
  telefone        text,
  instagram       text,
  cep             text,
  logradouro      text,
  numero          text,
  complemento     text,
  bairro          text,
  cidade          text,
  uf              text check (uf is null or uf ~ '^[A-Z]{2}$'),
  data_nascimento date,
  origem          text,          -- como chegou: indicação, Instagram, Google...
  status          text not null default 'ativo'
                    check (status in ('ativo', 'pausado', 'encerrado')),
  cliente_desde   date not null default public.hoje(),
  observacoes     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid default auth.uid() references auth.users(id) on delete set null,
  constraint documento_valido check (documento is null or documento ~ '^([0-9]{11}|[0-9]{14})$')
);

-- Limpa máscaras (pontos, traços, parênteses) e vazios antes de salvar.
create or replace function public._normaliza_cliente()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.nome      := trim(new.nome);
  new.documento := nullif(regexp_replace(coalesce(new.documento, ''), '\D', '', 'g'), '');
  new.whatsapp  := nullif(regexp_replace(coalesce(new.whatsapp, ''), '\D', '', 'g'), '');
  new.telefone  := nullif(regexp_replace(coalesce(new.telefone, ''), '\D', '', 'g'), '');
  new.cep       := nullif(regexp_replace(coalesce(new.cep, ''), '\D', '', 'g'), '');
  new.email     := nullif(lower(trim(coalesce(new.email, ''))), '');
  new.uf        := nullif(upper(trim(coalesce(new.uf, ''))), '');
  new.instagram := nullif(ltrim(trim(coalesce(new.instagram, '')), '@'), '');
  return new;
end $$;

create trigger clientes_normaliza before insert or update on public.clientes
  for each row execute function public._normaliza_cliente();

-- ---------------------------------------------------------------------
-- Projetos (sites, lojas, sistemas de cada cliente)
-- ---------------------------------------------------------------------
create table public.projetos (
  id                    uuid primary key default gen_random_uuid(),
  cliente_id            uuid not null references public.clientes(id) on delete cascade,
  nome                  text not null check (length(trim(nome)) > 0),
  tipo                  text not null default 'site'
                          check (tipo in ('site', 'loja', 'landing_page', 'sistema', 'outro')),
  url                   text,
  dominio               text,
  dominio_registrador   text,     -- Registro.br, Hostinger, GoDaddy...
  dominio_vencimento    date,
  hospedagem            text,     -- Netlify, Hostinger, Vercel...
  hospedagem_plano      text,
  hospedagem_vencimento date,
  banco_dados           text,     -- Supabase, MySQL da Hostinger...
  repositorio           text,     -- link do GitHub
  status                text not null default 'ativo'
                          check (status in ('em_desenvolvimento', 'ativo', 'pausado', 'encerrado')),
  data_inicio           date,
  data_entrega          date,
  valor_desenvolvimento numeric(12,2) check (valor_desenvolvimento is null or valor_desenvolvimento >= 0),
  observacoes           text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index on public.projetos (cliente_id);

-- ---------------------------------------------------------------------
-- Assinaturas: mensalidades (ou trimestral/semestral/anual) de cada cliente.
-- Geram uma cobrança por período automaticamente (ver 0003).
-- ---------------------------------------------------------------------
create table public.assinaturas (
  id              uuid primary key default gen_random_uuid(),
  cliente_id      uuid not null references public.clientes(id) on delete cascade,
  projeto_id      uuid references public.projetos(id) on delete set null,
  descricao       text not null default 'Mensalidade',
  valor           numeric(12,2) not null check (valor > 0),
  intervalo_meses smallint not null default 1 check (intervalo_meses in (1, 3, 6, 12)),
  dia_vencimento  smallint not null check (dia_vencimento between 1 and 31),
  inicio          date not null default public.hoje(),
  fim             date,
  ativa           boolean not null default true,
  observacoes     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint periodo_valido check (fim is null or fim >= inicio)
);
create index on public.assinaturas (cliente_id);

-- ---------------------------------------------------------------------
-- Cobranças: recorrentes (geradas das assinaturas) e avulsas
-- (desenvolvimento do site, manutenção cobrada à parte...).
-- "Atrasado" não é gravado: é pendente com vencimento antes de hoje
-- (ver view cobrancas_situacao).
-- ---------------------------------------------------------------------
create table public.cobrancas (
  id              uuid primary key default gen_random_uuid(),
  cliente_id      uuid not null references public.clientes(id) on delete cascade,
  projeto_id      uuid references public.projetos(id) on delete set null,
  assinatura_id   uuid references public.assinaturas(id) on delete set null,
  tipo            text not null check (tipo in ('recorrente', 'avulsa')),
  descricao       text not null check (length(trim(descricao)) > 0),
  valor           numeric(12,2) not null check (valor > 0),
  competencia     date,          -- 1º dia do mês de referência (recorrentes)
  vencimento      date not null,
  status          text not null default 'pendente'
                    check (status in ('pendente', 'pago', 'cancelado')),
  pago_em         date,
  valor_pago      numeric(12,2) check (valor_pago is null or valor_pago > 0),
  forma_pagamento text check (forma_pagamento is null or forma_pagamento in
                    ('pix', 'cartao', 'boleto', 'dinheiro', 'transferencia', 'outro')),
  observacoes     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint pagamento_coerente check (
    (status = 'pago' and pago_em is not null and valor_pago is not null)
    or (status <> 'pago' and pago_em is null and valor_pago is null)
  ),
  constraint competencia_recorrente check (tipo <> 'recorrente' or competencia is not null),
  constraint uma_por_competencia unique (assinatura_id, competencia)
);
create index on public.cobrancas (cliente_id);
create index on public.cobrancas (status, vencimento);
create index on public.cobrancas (pago_em);

-- ---------------------------------------------------------------------
-- Acessos (cofre). A senha fica em outra tabela, cifrada, que ninguém
-- lê direto: só pelas funções do 0002 (definir_senha_acesso / revelar_senha_acesso).
-- cliente_id e projeto_id nulos = acesso da própria FiriDev.
-- ---------------------------------------------------------------------
create table public.acessos (
  id          uuid primary key default gen_random_uuid(),
  cliente_id  uuid references public.clientes(id) on delete cascade,
  projeto_id  uuid references public.projetos(id) on delete cascade,
  categoria   text not null default 'outro' check (categoria in (
                'hospedagem', 'dominio', 'banco_de_dados', 'supabase', 'git', 'email',
                'painel_admin', 'gateway_pagamento', 'rede_social', 'api', 'outro')),
  titulo      text not null check (length(trim(titulo)) > 0),
  url         text,
  usuario     text,
  tem_senha   boolean not null default false,  -- mantido pelas funções do cofre
  observacoes text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index on public.acessos (cliente_id);
create index on public.acessos (projeto_id);

-- ---------------------------------------------------------------------
-- Manutenções: histórico do que foi feito em cada site
-- ---------------------------------------------------------------------
create table public.manutencoes (
  id          uuid primary key default gen_random_uuid(),
  cliente_id  uuid not null references public.clientes(id) on delete cascade,
  projeto_id  uuid references public.projetos(id) on delete set null,
  data        date not null default public.hoje(),
  titulo      text not null check (length(trim(titulo)) > 0),
  descricao   text,
  feito_por   uuid default auth.uid() references auth.users(id) on delete set null,
  horas       numeric(6,2) check (horas is null or horas >= 0),
  valor       numeric(12,2) not null default 0 check (valor >= 0),
  cobranca_id uuid references public.cobrancas(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index on public.manutencoes (cliente_id);
create index on public.manutencoes (projeto_id);

-- ---------------------------------------------------------------------
-- Custos: recorrentes (lançados sozinhos todo período) e avulsos.
-- cliente_id/projeto_id opcionais: custo de um cliente específico
-- (ex.: domínio dele) ou da FiriDev em geral (ex.: ferramenta).
-- ---------------------------------------------------------------------
create table public.custos_recorrentes (
  id              uuid primary key default gen_random_uuid(),
  descricao       text not null check (length(trim(descricao)) > 0),
  categoria       text not null default 'outro' check (categoria in (
                    'hospedagem', 'dominio', 'banco_de_dados', 'ferramenta', 'imposto',
                    'marketing', 'equipamento', 'outro')),
  valor           numeric(12,2) not null check (valor > 0),
  intervalo_meses smallint not null default 1 check (intervalo_meses in (1, 3, 6, 12)),
  dia_vencimento  smallint not null default 1 check (dia_vencimento between 1 and 31),
  cliente_id      uuid references public.clientes(id) on delete cascade,
  projeto_id      uuid references public.projetos(id) on delete set null,
  inicio          date not null default public.hoje(),
  fim             date,
  ativo           boolean not null default true,
  observacoes     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint periodo_valido check (fim is null or fim >= inicio)
);

create table public.custos (
  id                  uuid primary key default gen_random_uuid(),
  descricao           text not null check (length(trim(descricao)) > 0),
  categoria           text not null default 'outro' check (categoria in (
                        'hospedagem', 'dominio', 'banco_de_dados', 'ferramenta', 'imposto',
                        'marketing', 'equipamento', 'outro')),
  valor               numeric(12,2) not null check (valor > 0),
  data                date not null default public.hoje(),
  cliente_id          uuid references public.clientes(id) on delete set null,
  projeto_id          uuid references public.projetos(id) on delete set null,
  custo_recorrente_id uuid references public.custos_recorrentes(id) on delete set null,
  competencia         date,
  observacoes         text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint um_por_competencia unique (custo_recorrente_id, competencia)
);
create index on public.custos (data);
create index on public.custos (cliente_id);

-- ---------------------------------------------------------------------
-- Quando há projeto, o cliente é sempre o dono do projeto.
-- ---------------------------------------------------------------------
create or replace function public._cliente_do_projeto()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_cliente uuid;
begin
  if new.projeto_id is not null then
    select cliente_id into v_cliente from public.projetos where id = new.projeto_id;
    if v_cliente is null then
      raise exception 'Projeto não encontrado.' using errcode = 'P0001';
    end if;
    new.cliente_id := v_cliente;
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['assinaturas', 'cobrancas', 'acessos', 'manutencoes',
                           'custos_recorrentes', 'custos'] loop
    execute format('create trigger %1$s_cliente_do_projeto before insert or update of projeto_id, cliente_id
                    on public.%1$s for each row execute function public._cliente_do_projeto()', t);
  end loop;

  foreach t in array array['clientes', 'projetos', 'assinaturas', 'cobrancas', 'acessos',
                           'manutencoes', 'custos_recorrentes', 'custos'] loop
    execute format('create trigger %1$s_updated_at before update on public.%1$s
                    for each row execute function public._set_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Auditoria: quem criou, mudou ou apagou o quê
-- ---------------------------------------------------------------------
create table public.auditoria (
  id          bigint generated always as identity primary key,
  quando      timestamptz not null default now(),
  usuario     uuid,
  tabela      text not null,
  registro_id uuid,
  acao        text not null,   -- inserir, alterar, apagar, revelar_senha, definir_senha
  detalhes    jsonb
);
create index on public.auditoria (tabela, registro_id);
create index on public.auditoria (quando desc);
alter table public.auditoria enable row level security;
create policy auditoria_select on public.auditoria
  for select to authenticated using (public.is_admin());
revoke insert, update, delete on public.auditoria from anon, authenticated;

create or replace function public._auditar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_novo jsonb;
  v_velho jsonb;
  v_mudou jsonb;
begin
  if tg_op = 'INSERT' then
    insert into public.auditoria (usuario, tabela, registro_id, acao, detalhes)
    values (auth.uid(), tg_table_name, new.id, 'inserir', to_jsonb(new));
    return new;
  elsif tg_op = 'UPDATE' then
    v_novo := to_jsonb(new) - 'updated_at';
    v_velho := to_jsonb(old) - 'updated_at';
    select coalesce(jsonb_object_agg(n.key, jsonb_build_object('de', v_velho -> n.key, 'para', n.value)), '{}')
      into v_mudou
      from jsonb_each(v_novo) n
     where n.value is distinct from v_velho -> n.key;
    if v_mudou <> '{}' then
      insert into public.auditoria (usuario, tabela, registro_id, acao, detalhes)
      values (auth.uid(), tg_table_name, new.id, 'alterar', v_mudou);
    end if;
    return new;
  else
    insert into public.auditoria (usuario, tabela, registro_id, acao, detalhes)
    values (auth.uid(), tg_table_name, old.id, 'apagar', to_jsonb(old));
    return old;
  end if;
end $$;
revoke all on function public._auditar() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- RLS: só sócios, em tudo
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['clientes', 'projetos', 'assinaturas', 'cobrancas', 'acessos',
                           'manutencoes', 'custos_recorrentes', 'custos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %1$s_socios on public.%1$I for all to authenticated
                    using (public.is_admin()) with check (public.is_admin())', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('create trigger %1$s_auditoria after insert or update or delete on public.%1$I
                    for each row execute function public._auditar()', t);
  end loop;
end $$;

-- Funções utilitárias: nada para visitante.
revoke all on function public._set_updated_at() from public, anon, authenticated;
revoke all on function public._normaliza_cliente() from public, anon, authenticated;
revoke all on function public._cliente_do_projeto() from public, anon, authenticated;

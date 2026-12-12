-- =====================================================================
-- Ideias: lousa infinita dos sócios (mistura de Obsidian e Miro).
-- Cada nota fica numa posição (x, y) da lousa; notas podem ser ligadas
-- por setas (ideias_ligacoes) e citar outras notas com [[Título]].
-- =====================================================================
create table public.ideias (
  id          uuid primary key default gen_random_uuid(),
  titulo      text not null default '',
  texto       text not null default '',
  cor         text not null default 'amarelo'
                check (cor in ('amarelo', 'lima', 'rosa', 'azul', 'roxo', 'branco')),
  tipo        text not null default 'nota' check (tipo in ('nota', 'tarefa', 'titulo')),
  feito       boolean not null default false,
  x           double precision not null default 0,
  y           double precision not null default 0,
  largura     double precision not null default 240 check (largura between 120 and 800),
  criado_por  uuid default auth.uid() references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint ideia_tamanho check (length(titulo) <= 200 and length(texto) <= 20000)
);

create table public.ideias_ligacoes (
  id          uuid primary key default gen_random_uuid(),
  de          uuid not null references public.ideias(id) on delete cascade,
  para        uuid not null references public.ideias(id) on delete cascade,
  created_at  timestamptz not null default now(),
  constraint ligacao_unica unique (de, para),
  constraint ligacao_sem_laco check (de <> para)
);
create index on public.ideias_ligacoes (para);

create trigger ideias_updated_at before update on public.ideias
  for each row execute function public._set_updated_at();

alter table public.ideias enable row level security;
alter table public.ideias_ligacoes enable row level security;
create policy ideias_socios on public.ideias for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy ideias_ligacoes_socios on public.ideias_ligacoes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.ideias, public.ideias_ligacoes from anon;

create trigger ideias_auditoria after insert or update of titulo, texto, cor, tipo, feito or delete on public.ideias
  for each row execute function public._auditar();

-- =====================================================================
-- Agenda: calendário dos sócios (no estilo Google Agenda).
-- Compromisso de um horário (hora_inicio/hora_fim) ou de dia inteiro
-- (sem hora, podendo durar vários dias até dia_fim). Pode se repetir
-- (todo dia, toda semana, todo mês, todo ano) até repetir_ate; os dias
-- em "excecoes" são as ocorrências apagadas ou editadas à parte.
-- Os horários são de Brasília (sem fuso, igual ao resto do painel).
-- =====================================================================
create table public.agenda (
  id           uuid primary key default gen_random_uuid(),
  titulo       text not null check (length(trim(titulo)) between 1 and 200),
  descricao    text check (length(descricao) <= 5000),
  local        text check (length(local) <= 500),
  dia          date not null default public.hoje(),
  dia_fim      date,                -- só p/ dia inteiro de vários dias; null = termina no mesmo dia
  hora_inicio  time,                -- null = dia inteiro
  hora_fim     time,
  cor          text not null default 'grafite'
                 check (cor in ('grafite', 'lima', 'azul', 'roxo', 'rosa', 'laranja')),
  repetir      text not null default 'nao'
                 check (repetir in ('nao', 'diario', 'semanal', 'mensal', 'anual')),
  repetir_ate  date,
  excecoes     date[] not null default '{}',
  cliente_id   uuid references public.clientes(id) on delete set null,
  responsavel  uuid references auth.users(id) on delete set null,   -- null = os dois sócios
  criado_por   uuid default auth.uid() references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint agenda_fim_depois  check (dia_fim is null or dia_fim >= dia),
  constraint agenda_horario     check (
    (hora_inicio is null and hora_fim is null)
    or (hora_inicio is not null and (hora_fim is null or hora_fim > hora_inicio) and (dia_fim is null or dia_fim = dia))),
  constraint agenda_repeticao   check (repetir_ate is null or (repetir <> 'nao' and repetir_ate >= dia))
);
create index on public.agenda (dia);
create index on public.agenda (repetir) where repetir <> 'nao';

create trigger agenda_updated_at before update on public.agenda
  for each row execute function public._set_updated_at();

alter table public.agenda enable row level security;
create policy agenda_socios on public.agenda for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.agenda from anon;

create trigger agenda_auditoria after insert or update or delete on public.agenda
  for each row execute function public._auditar();

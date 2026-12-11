-- =====================================================================
-- Tarefas: quadro do dia (A fazer, Fazendo, Feito) dos sócios.
-- Tarefa não feita de um dia anterior continua aparecendo no quadro de hoje.
-- =====================================================================
create table public.tarefas (
  id             uuid primary key default gen_random_uuid(),
  titulo         text not null check (length(trim(titulo)) > 0),
  descricao      text,
  dia            date not null default public.hoje(),
  status         text not null default 'a_fazer' check (status in ('a_fazer', 'fazendo', 'feito')),
  prioridade     text not null default 'normal' check (prioridade in ('baixa', 'normal', 'alta')),
  ordem          double precision not null default extract(epoch from clock_timestamp()),
  cliente_id     uuid references public.clientes(id) on delete set null,
  responsavel    uuid references auth.users(id) on delete set null,
  concluida_em   timestamptz,
  criado_por     uuid default auth.uid() references auth.users(id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index on public.tarefas (dia);
create index on public.tarefas (status) where status <> 'feito';

-- Marca quando foi concluída (e limpa se voltar para outra coluna).
create or replace function public._tarefa_concluida()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'feito' and (tg_op = 'INSERT' or old.status is distinct from 'feito') then
    new.concluida_em := now();
  elsif new.status <> 'feito' then
    new.concluida_em := null;
  end if;
  return new;
end $$;
revoke all on function public._tarefa_concluida() from public, anon, authenticated;

create trigger tarefas_concluida before insert or update of status on public.tarefas
  for each row execute function public._tarefa_concluida();
create trigger tarefas_updated_at before update on public.tarefas
  for each row execute function public._set_updated_at();

alter table public.tarefas enable row level security;
create policy tarefas_socios on public.tarefas for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.tarefas from anon;
create trigger tarefas_auditoria after insert or update or delete on public.tarefas
  for each row execute function public._auditar();

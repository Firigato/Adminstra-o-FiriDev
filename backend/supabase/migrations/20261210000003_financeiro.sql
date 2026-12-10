-- =====================================================================
-- Financeiro: geração automática de cobranças e custos recorrentes,
-- pagamento, manutenção com cobrança, situação e relatórios de lucro.
-- Regra de lucro: receita recebida (pelo dia do pagamento) - custos
-- (pela data do custo). Lucro por sócio = lucro / numero_socios() (= 2).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Gera as cobranças das assinaturas e os custos recorrentes do mês de
-- p_dia e do mês seguinte. Pode rodar quantas vezes quiser: não duplica.
-- Interno: chamado pelo cron e pelos gatilhos.
-- ---------------------------------------------------------------------
create or replace function public._gerar_lancamentos(p_dia date default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mes   date;
  v_total integer := 0;
  v_n     integer;
begin
  for v_mes in
    select (date_trunc('month', coalesce(p_dia, public.hoje())) + make_interval(months => k))::date
      from generate_series(0, 1) k
  loop
    insert into public.cobrancas
      (cliente_id, projeto_id, assinatura_id, tipo, descricao, valor, competencia, vencimento)
    select a.cliente_id, a.projeto_id, a.id, 'recorrente',
           a.descricao || ' ' || to_char(v_mes, 'MM/YYYY'), a.valor, v_mes, v.venc
      from public.assinaturas a
      cross join lateral (
        select make_date(extract(year from v_mes)::int, extract(month from v_mes)::int,
                         least(a.dia_vencimento,
                               extract(day from (v_mes + interval '1 month - 1 day'))::int)) as venc
      ) v
     where a.ativa
       and v.venc >= a.inicio
       and (a.fim is null or v.venc <= a.fim)
       and ((extract(year from v_mes) * 12 + extract(month from v_mes))
            - (extract(year from a.inicio) * 12 + extract(month from a.inicio)))::int
           % a.intervalo_meses = 0
    on conflict (assinatura_id, competencia) do nothing;
    get diagnostics v_n = row_count;
    v_total := v_total + v_n;

    insert into public.custos
      (descricao, categoria, valor, data, cliente_id, projeto_id, custo_recorrente_id, competencia)
    select r.descricao || ' ' || to_char(v_mes, 'MM/YYYY'), r.categoria, r.valor, v.venc,
           r.cliente_id, r.projeto_id, r.id, v_mes
      from public.custos_recorrentes r
      cross join lateral (
        select make_date(extract(year from v_mes)::int, extract(month from v_mes)::int,
                         least(r.dia_vencimento,
                               extract(day from (v_mes + interval '1 month - 1 day'))::int)) as venc
      ) v
     where r.ativo
       and v.venc >= r.inicio
       and (r.fim is null or v.venc <= r.fim)
       and ((extract(year from v_mes) * 12 + extract(month from v_mes))
            - (extract(year from r.inicio) * 12 + extract(month from r.inicio)))::int
           % r.intervalo_meses = 0
    on conflict (custo_recorrente_id, competencia) do nothing;
    get diagnostics v_n = row_count;
    v_total := v_total + v_n;
  end loop;
  return v_total;
end $$;
revoke all on function public._gerar_lancamentos(date) from public, anon, authenticated;
grant execute on function public._gerar_lancamentos(date) to service_role;

-- Botão "gerar agora" do painel (normalmente não precisa: o cron roda todo dia).
create or replace function public.gerar_lancamentos()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_n integer;
begin
  if not public.is_admin() then
    raise exception 'Sem permissão.' using errcode = 'P0001';
  end if;
  v_n := public._gerar_lancamentos(public.hoje());
  return jsonb_build_object('ok', true, 'criados', v_n,
                            'message', v_n || ' lançamento(s) criado(s).');
end $$;
revoke all on function public.gerar_lancamentos() from public, anon;
grant execute on function public.gerar_lancamentos() to authenticated;

-- ---------------------------------------------------------------------
-- Ao criar ou mudar uma assinatura / custo recorrente: refaz os
-- lançamentos ainda pendentes do mês atual em diante e gera de novo.
-- Pagos e cancelados nunca são mexidos.
-- ---------------------------------------------------------------------
create or replace function public._recorrencia_mudou()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mes date := date_trunc('month', public.hoje())::date;
begin
  if tg_op = 'UPDATE' then
    if tg_table_name = 'assinaturas' then
      delete from public.cobrancas
       where assinatura_id = new.id and status = 'pendente' and competencia >= v_mes;
    else
      delete from public.custos
       where custo_recorrente_id = new.id and competencia >= v_mes and data > public.hoje();
    end if;
  end if;
  perform public._gerar_lancamentos(public.hoje());
  return null;
end $$;
revoke all on function public._recorrencia_mudou() from public, anon, authenticated;

create trigger assinaturas_lancamentos
  after insert or update of valor, descricao, intervalo_meses, dia_vencimento, inicio, fim, ativa,
                            projeto_id, cliente_id
  on public.assinaturas for each row execute function public._recorrencia_mudou();

create trigger custos_recorrentes_lancamentos
  after insert or update of valor, descricao, categoria, intervalo_meses, dia_vencimento, inicio, fim,
                            ativo, projeto_id, cliente_id
  on public.custos_recorrentes for each row execute function public._recorrencia_mudou();

-- ---------------------------------------------------------------------
-- Pagamento
-- ---------------------------------------------------------------------
create or replace function public.marcar_pago(
  p_cobranca_id uuid,
  p_pago_em     date    default null,
  p_forma       text    default null,
  p_valor_pago  numeric default null
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_c public.cobrancas%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Sem permissão.' using errcode = 'P0001';
  end if;
  select * into v_c from public.cobrancas where id = p_cobranca_id for update;
  if not found then
    raise exception 'Cobrança não encontrada.' using errcode = 'P0001';
  end if;
  if v_c.status = 'pago' then
    return jsonb_build_object('ok', true, 'message', 'Essa cobrança já estava paga.');
  end if;
  if v_c.status = 'cancelado' then
    raise exception 'Cobrança cancelada não pode ser paga. Reabra antes.' using errcode = 'P0001';
  end if;
  if p_valor_pago is not null and p_valor_pago <= 0 then
    raise exception 'Valor pago precisa ser maior que zero.' using errcode = 'P0001';
  end if;

  update public.cobrancas
     set status = 'pago',
         pago_em = coalesce(p_pago_em, public.hoje()),
         valor_pago = coalesce(p_valor_pago, v_c.valor),
         forma_pagamento = coalesce(p_forma, forma_pagamento)
   where id = p_cobranca_id;

  return jsonb_build_object('ok', true, 'message', 'Pagamento registrado.');
end $$;

-- Volta uma cobrança paga ou cancelada para pendente.
create or replace function public.reabrir_cobranca(p_cobranca_id uuid)
returns jsonb
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Sem permissão.' using errcode = 'P0001';
  end if;
  update public.cobrancas
     set status = 'pendente', pago_em = null, valor_pago = null
   where id = p_cobranca_id;
  if not found then
    raise exception 'Cobrança não encontrada.' using errcode = 'P0001';
  end if;
  return jsonb_build_object('ok', true, 'message', 'Cobrança reaberta.');
end $$;

create or replace function public.cancelar_cobranca(p_cobranca_id uuid)
returns jsonb
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Sem permissão.' using errcode = 'P0001';
  end if;
  update public.cobrancas
     set status = 'cancelado', pago_em = null, valor_pago = null
   where id = p_cobranca_id;
  if not found then
    raise exception 'Cobrança não encontrada.' using errcode = 'P0001';
  end if;
  return jsonb_build_object('ok', true, 'message', 'Cobrança cancelada.');
end $$;

-- ---------------------------------------------------------------------
-- Manutenção (com cobrança avulsa opcional, tudo numa transação)
-- ---------------------------------------------------------------------
create or replace function public.registrar_manutencao(
  p_titulo     text,
  p_cliente_id uuid    default null,
  p_projeto_id uuid    default null,
  p_descricao  text    default null,
  p_data       date    default null,
  p_horas      numeric default null,
  p_valor      numeric default 0,
  p_cobrar     boolean default false,
  p_vencimento date    default null
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_m public.manutencoes%rowtype;
  v_cobranca uuid;
begin
  if not public.is_admin() then
    raise exception 'Sem permissão.' using errcode = 'P0001';
  end if;
  if p_cliente_id is null and p_projeto_id is null then
    raise exception 'Escolha o cliente ou o site.' using errcode = 'P0001';
  end if;
  if p_cobrar and coalesce(p_valor, 0) <= 0 then
    raise exception 'Para cobrar, informe um valor maior que zero.' using errcode = 'P0001';
  end if;

  insert into public.manutencoes (cliente_id, projeto_id, titulo, descricao, data, horas, valor)
  values (p_cliente_id, p_projeto_id, p_titulo, p_descricao,
          coalesce(p_data, public.hoje()), p_horas, coalesce(p_valor, 0))
  returning * into v_m;

  if p_cobrar then
    insert into public.cobrancas (cliente_id, projeto_id, tipo, descricao, valor, vencimento)
    values (v_m.cliente_id, v_m.projeto_id, 'avulsa', 'Manutenção: ' || v_m.titulo, v_m.valor,
            coalesce(p_vencimento, public.hoje() + 7))
    returning id into v_cobranca;
    update public.manutencoes set cobranca_id = v_cobranca where id = v_m.id;
  end if;

  return jsonb_build_object('ok', true, 'id', v_m.id, 'cobranca_id', v_cobranca,
                            'message', 'Manutenção registrada.');
end $$;

revoke all on function public.marcar_pago(uuid, date, text, numeric) from public, anon;
revoke all on function public.reabrir_cobranca(uuid) from public, anon;
revoke all on function public.cancelar_cobranca(uuid) from public, anon;
revoke all on function public.registrar_manutencao(text, uuid, uuid, text, date, numeric, numeric, boolean, date) from public, anon;
grant execute on function public.marcar_pago(uuid, date, text, numeric) to authenticated;
grant execute on function public.reabrir_cobranca(uuid) to authenticated;
grant execute on function public.cancelar_cobranca(uuid) to authenticated;
grant execute on function public.registrar_manutencao(text, uuid, uuid, text, date, numeric, numeric, boolean, date) to authenticated;

-- ---------------------------------------------------------------------
-- Cobranças com situação (pendente / atrasado / pago / cancelado)
-- security_invoker: respeita o RLS de quem consulta.
-- ---------------------------------------------------------------------
create or replace view public.cobrancas_situacao
with (security_invoker = true) as
select c.*,
       cl.nome  as cliente_nome,
       cl.whatsapp as cliente_whatsapp,
       p.nome   as projeto_nome,
       case when c.status = 'pendente' and c.vencimento < public.hoje() then 'atrasado'
            else c.status end as situacao,
       case when c.status = 'pendente' and c.vencimento < public.hoje()
            then public.hoje() - c.vencimento else 0 end as dias_atraso
  from public.cobrancas c
  join public.clientes cl on cl.id = c.cliente_id
  left join public.projetos p on p.id = c.projeto_id;
revoke all on public.cobrancas_situacao from anon;

-- ---------------------------------------------------------------------
-- Relatórios
-- ---------------------------------------------------------------------

-- Receita, custos e lucro por mês entre duas datas (inclusive).
create or replace function public.resumo_mensal(p_de date, p_ate date)
returns table (mes date, receita numeric, custos numeric, lucro numeric, lucro_por_socio numeric)
language plpgsql stable
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Sem permissão.' using errcode = 'P0001';
  end if;
  if p_ate < p_de or p_ate - p_de > 3660 then
    raise exception 'Período inválido.' using errcode = 'P0001';
  end if;
  return query
  with meses as (
    select generate_series(date_trunc('month', p_de), date_trunc('month', p_ate), interval '1 month')::date as mes
  ),
  r as (
    select date_trunc('month', pago_em)::date as mes, sum(valor_pago) as v
      from public.cobrancas
     where status = 'pago' and pago_em between date_trunc('month', p_de)::date
                                           and (date_trunc('month', p_ate) + interval '1 month - 1 day')::date
     group by 1
  ),
  k as (
    select date_trunc('month', data)::date as mes, sum(valor) as v
      from public.custos
     where data between date_trunc('month', p_de)::date
                    and (date_trunc('month', p_ate) + interval '1 month - 1 day')::date
     group by 1
  )
  select m.mes,
         coalesce(r.v, 0)::numeric,
         coalesce(k.v, 0)::numeric,
         (coalesce(r.v, 0) - coalesce(k.v, 0))::numeric,
         round((coalesce(r.v, 0) - coalesce(k.v, 0)) / public.numero_socios(), 2)
    from meses m
    left join r on r.mes = m.mes
    left join k on k.mes = m.mes
   order by m.mes;
end $$;

-- Lucro por cliente no período (custos sem cliente ficam de fora).
create or replace function public.lucro_por_cliente(p_de date, p_ate date)
returns table (cliente_id uuid, cliente_nome text, receita numeric, custos numeric, lucro numeric)
language plpgsql stable
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Sem permissão.' using errcode = 'P0001';
  end if;
  return query
  select cl.id, cl.nome,
         coalesce(r.v, 0)::numeric, coalesce(k.v, 0)::numeric,
         (coalesce(r.v, 0) - coalesce(k.v, 0))::numeric
    from public.clientes cl
    left join (select c.cliente_id, sum(c.valor_pago) v from public.cobrancas c
                where c.status = 'pago' and c.pago_em between p_de and p_ate group by 1) r
           on r.cliente_id = cl.id
    left join (select c.cliente_id, sum(c.valor) v from public.custos c
                where c.data between p_de and p_ate and c.cliente_id is not null group by 1) k
           on k.cliente_id = cl.id
   where r.v is not null or k.v is not null
   order by 5 desc;
end $$;

-- Números do topo do dashboard (mês atual x mês anterior).
create or replace function public.painel_resumo()
returns jsonb
language plpgsql stable
set search_path = ''
as $$
declare
  v_hoje date := public.hoje();
  v_ini  date := date_trunc('month', v_hoje)::date;
  v_fim  date := (date_trunc('month', v_hoje) + interval '1 month - 1 day')::date;
  v_aini date := (date_trunc('month', v_hoje) - interval '1 month')::date;
  v_afim date := (date_trunc('month', v_hoje) - interval '1 day')::date;
  v_rec numeric; v_cus numeric; v_arec numeric; v_acus numeric;
begin
  if not public.is_admin() then
    raise exception 'Sem permissão.' using errcode = 'P0001';
  end if;

  select coalesce(sum(valor_pago), 0) into v_rec  from public.cobrancas where status = 'pago' and pago_em between v_ini and v_fim;
  select coalesce(sum(valor_pago), 0) into v_arec from public.cobrancas where status = 'pago' and pago_em between v_aini and v_afim;
  select coalesce(sum(valor), 0) into v_cus  from public.custos where data between v_ini and v_fim;
  select coalesce(sum(valor), 0) into v_acus from public.custos where data between v_aini and v_afim;

  return jsonb_build_object(
    'mes', v_ini,
    'receita', v_rec,
    'receita_mes_anterior', v_arec,
    'custos', v_cus,
    'custos_mes_anterior', v_acus,
    'lucro', v_rec - v_cus,
    'lucro_mes_anterior', v_arec - v_acus,
    'lucro_por_socio', round((v_rec - v_cus) / public.numero_socios(), 2),
    'numero_socios', public.numero_socios(),
    'a_receber_mes', (select coalesce(sum(valor), 0) from public.cobrancas
                       where status = 'pendente' and vencimento between v_hoje and v_fim),
    'atrasado_total', (select coalesce(sum(valor), 0) from public.cobrancas
                        where status = 'pendente' and vencimento < v_hoje),
    'atrasado_qtd', (select count(*) from public.cobrancas
                      where status = 'pendente' and vencimento < v_hoje),
    'receita_recorrente_mensal', (select coalesce(round(sum(valor / intervalo_meses), 2), 0)
                                    from public.assinaturas
                                   where ativa and inicio <= v_hoje and (fim is null or fim >= v_hoje)),
    'clientes_ativos', (select count(*) from public.clientes where status = 'ativo'),
    'clientes_novos_mes', (select count(*) from public.clientes where cliente_desde between v_ini and v_fim),
    'clientes_novos_mes_anterior', (select count(*) from public.clientes where cliente_desde between v_aini and v_afim)
  );
end $$;

revoke all on function public.resumo_mensal(date, date) from public, anon;
revoke all on function public.lucro_por_cliente(date, date) from public, anon;
revoke all on function public.painel_resumo() from public, anon;
grant execute on function public.resumo_mensal(date, date) to authenticated;
grant execute on function public.lucro_por_cliente(date, date) to authenticated;
grant execute on function public.painel_resumo() to authenticated;

revoke all on function public.hoje() from public, anon;
revoke all on function public.numero_socios() from public, anon;
grant execute on function public.hoje() to authenticated, service_role;
grant execute on function public.numero_socios() to authenticated, service_role;

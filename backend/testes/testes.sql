\set ON_ERROR_STOP 1
-- Data fixa para os testes darem o mesmo resultado em qualquer dia.
create or replace function public.hoje() returns date language sql stable set search_path = '' as $$ select date '2026-12-10' $$;
insert into auth.users values ('00000000-0000-0000-0000-00000000000f'), ('00000000-0000-0000-0000-00000000000e'), ('00000000-0000-0000-0000-0000000000aa');
insert into public.admins values ('00000000-0000-0000-0000-00000000000f','Fabio'), ('00000000-0000-0000-0000-00000000000e','Enzo');

create or replace function pg_temp.ok(c boolean, msg text) returns void language plpgsql as $$
begin if c is not true then raise exception 'FALHOU: %', msg; end if; raise notice 'ok: %', msg; end $$;

-- ===== anon não vê nem escreve nada
set role anon;
do $$ begin
  begin perform 1 from public.clientes; raise exception 'X'; exception when insufficient_privilege then raise notice 'ok: anon sem select clientes'; end;
  begin perform public.painel_resumo(); raise exception 'X'; exception when insufficient_privilege then raise notice 'ok: anon sem painel_resumo'; end;
  begin perform public.revelar_senha_acesso(gen_random_uuid()); raise exception 'X'; exception when insufficient_privilege then raise notice 'ok: anon sem revelar'; end;
end $$;
reset role;

-- ===== logado mas não sócio
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000aa';
do $$ begin
  perform pg_temp.ok((select count(*) from public.clientes) = 0, 'não-sócio não vê clientes');
  begin insert into public.clientes(nome) values ('x'); raise exception 'X'; exception when insufficient_privilege then raise notice 'ok: não-sócio não insere'; end;
  begin perform public.painel_resumo(); raise exception 'X'; exception when raise_exception then
    if sqlerrm <> 'Sem permissão.' then raise; end if; raise notice 'ok: não-sócio sem painel'; end;
end $$;
reset role;

-- ===== sócio Fabio
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
do $$
declare v_cli uuid; v_proj uuid; v_ass uuid; v_cob uuid; v_ac uuid; v_r jsonb; v_n int; v_s text; v_cli2 uuid;
begin
  insert into public.clientes(nome, tipo_pessoa, documento, whatsapp, email, uf, instagram, cep)
  values (' Padaria Pão Bom ', 'PJ', '12.345.678/0001-90', '(11) 99999-8888', ' Contato@PaoBom.com ', 'sp', '@paobom', '01310-100')
  returning id into v_cli;
  perform pg_temp.ok((select documento = '12345678000190' and whatsapp = '11999998888' and email = 'contato@paobom.com'
                       and uf = 'SP' and instagram = 'paobom' and nome = 'Padaria Pão Bom' and cep = '01310100' from public.clientes where id = v_cli), 'normalização do cliente');
  begin insert into public.clientes(nome, documento) values ('x', '123'); raise exception 'X';
  exception when check_violation then raise notice 'ok: documento inválido barrado'; end;

  insert into public.clientes(nome) values ('Outro') returning id into v_cli2;
  insert into public.projetos(cliente_id, nome, dominio, hospedagem) values (v_cli, 'Site Pão Bom', 'paobom.com.br', 'Netlify') returning id into v_proj;

  -- assinatura mensal dia 31 começando em 01/11/2026: gera mês atual e próximo
  insert into public.assinaturas(cliente_id, projeto_id, valor, dia_vencimento, inicio)
  values (v_cli2, v_proj, 150, 31, '2026-11-01') returning id into v_ass;
  perform pg_temp.ok((select cliente_id from public.assinaturas where id = v_ass) = v_cli, 'cliente corrigido pelo projeto');
  select count(*) into v_n from public.cobrancas where assinatura_id = v_ass;
  perform pg_temp.ok(v_n = 2, 'gerou 2 cobranças (mês atual e próximo): ' || v_n);
  perform pg_temp.ok(exists(select 1 from public.cobrancas where assinatura_id = v_ass and vencimento = '2026-12-31'), 'vencimento dia 31 em dezembro');
  -- idempotente
  v_r := public.gerar_lancamentos();
  perform pg_temp.ok((v_r->>'criados')::int = 0, 'gerar de novo não duplica');

  -- assinatura anual começando em fev/2026 não gera em dez/jan
  insert into public.assinaturas(cliente_id, valor, dia_vencimento, inicio, intervalo_meses) values (v_cli, 600, 10, '2026-02-01', 12);
  perform pg_temp.ok((select count(*) from public.cobrancas where valor = 600) = 0, 'anual fora do mês não gera');
  -- trimestral começando em out/2026 gera janeiro
  insert into public.assinaturas(cliente_id, valor, dia_vencimento, inicio, intervalo_meses) values (v_cli, 300, 5, '2026-10-01', 3);
  perform pg_temp.ok((select array_agg(competencia) from public.cobrancas where valor = 300) = array['2027-01-01'::date], 'trimestral gera só jan');

  -- mudar valor refaz pendentes
  select id into v_cob from public.cobrancas where assinatura_id = v_ass and competencia = '2026-12-01';
  perform public.marcar_pago(v_cob, '2026-12-05', 'pix');
  update public.assinaturas set valor = 200 where id = v_ass;
  perform pg_temp.ok((select valor from public.cobrancas where id = v_cob) = 150, 'cobrança paga não muda com novo valor');
  perform pg_temp.ok((select valor from public.cobrancas where assinatura_id = v_ass and competencia = '2027-01-01') = 200, 'pendente futura com novo valor');
  -- pagar de novo é seguro
  v_r := public.marcar_pago(v_cob);
  perform pg_temp.ok(v_r->>'message' = 'Essa cobrança já estava paga.', 'pagar 2x');
  perform pg_temp.ok((select valor_pago from public.cobrancas where id = v_cob) = 150, 'valor_pago padrão = valor');
  -- desativar remove pendentes futuras
  update public.assinaturas set ativa = false where id = v_ass;
  perform pg_temp.ok((select count(*) from public.cobrancas where assinatura_id = v_ass) = 1, 'desativar apaga pendentes, mantém paga');

  -- cobrança atrasada
  insert into public.cobrancas(cliente_id, tipo, descricao, valor, vencimento) values (v_cli, 'avulsa', 'Site novo', 1000, public.hoje() - 3) returning id into v_cob;
  perform pg_temp.ok((select situacao = 'atrasado' and dias_atraso = 3 from public.cobrancas_situacao where id = v_cob), 'situação atrasado');
  -- status pago sem data barrado
  begin update public.cobrancas set status = 'pago' where id = v_cob; raise exception 'X';
  exception when check_violation then raise notice 'ok: pago sem data barrado'; end;
  perform public.cancelar_cobranca(v_cob);
  begin perform public.marcar_pago(v_cob); raise exception 'X';
  exception when raise_exception then if sqlerrm not like 'Cobrança cancelada%' then raise; end if; raise notice 'ok: cancelada não paga'; end;
  perform public.reabrir_cobranca(v_cob);
  perform public.marcar_pago(v_cob, public.hoje(), 'pix', 900);

  -- custos
  insert into public.custos_recorrentes(descricao, categoria, valor, dia_vencimento, inicio) values ('Netlify', 'hospedagem', 100, 1, '2026-01-01');
  perform pg_temp.ok((select count(*) from public.custos where descricao like 'Netlify%') = 2, 'custo recorrente lançado (2 meses)');
  insert into public.custos(descricao, valor, data, cliente_id) values ('Domínio', 50, public.hoje(), v_cli);

  -- manutenção com cobrança
  v_r := public.registrar_manutencao(p_titulo => 'Trocar banner', p_projeto_id => v_proj, p_valor => 80, p_cobrar => true);
  perform pg_temp.ok((select m.cliente_id = v_cli and m.feito_por = '00000000-0000-0000-0000-00000000000f' and c.valor = 80 and c.tipo = 'avulsa'
                       from public.manutencoes m join public.cobrancas c on c.id = m.cobranca_id where m.id = (v_r->>'id')::uuid), 'manutenção + cobrança');
  begin perform public.registrar_manutencao(p_titulo => 'x', p_cliente_id => v_cli, p_cobrar => true); raise exception 'X';
  exception when raise_exception then raise notice 'ok: cobrar sem valor barrado: %', sqlerrm; end;

  -- relatórios: dez/2026 receita = 150 + 900 = 1050; custos = 100 + 50 = 150; lucro 900; por sócio 450
  v_r := public.painel_resumo();
  raise notice 'painel: %', v_r;
  perform pg_temp.ok((v_r->>'receita')::numeric = 1050 and (v_r->>'custos')::numeric = 150
                     and (v_r->>'lucro')::numeric = 900 and (v_r->>'lucro_por_socio')::numeric = 450, 'painel_resumo lucro/2');
  perform pg_temp.ok((select lucro_por_socio from public.resumo_mensal('2026-11-01','2027-01-31') where mes = '2026-12-01') = 450, 'resumo_mensal');
  perform pg_temp.ok((select count(*) from public.resumo_mensal('2026-11-01','2027-01-31')) = 3, 'resumo_mensal 3 meses');
  perform pg_temp.ok((select lucro from public.lucro_por_cliente('2026-12-01','2026-12-31') where cliente_id = v_cli) = 1000, 'lucro por cliente');

  -- cofre
  insert into public.acessos(projeto_id, categoria, titulo, usuario) values (v_proj, 'hospedagem', 'Netlify', 'pao@bom.com') returning id into v_ac;
  perform pg_temp.ok((select cliente_id from public.acessos where id = v_ac) = v_cli, 'acesso herda cliente');
  perform public.definir_senha_acesso(v_ac, 'S3nh@Secreta');
  perform pg_temp.ok((select tem_senha from public.acessos where id = v_ac), 'tem_senha true');
  begin perform 1 from public.acessos_segredos; raise exception 'X';
  exception when insufficient_privilege then raise notice 'ok: sócio não lê tabela de segredos direto'; end;
  v_s := public.revelar_senha_acesso(v_ac);
  perform pg_temp.ok(v_s = 'S3nh@Secreta', 'revelar senha');
  perform pg_temp.ok(exists(select 1 from public.auditoria where acao = 'revelar_senha' and usuario = '00000000-0000-0000-0000-00000000000f'), 'auditoria de revelar');
  perform pg_temp.ok(not exists(select 1 from public.auditoria where detalhes::text like '%S3nh@%'), 'senha nunca vai pra auditoria');
  perform public.definir_senha_acesso(v_ac, '');
  perform pg_temp.ok(not (select tem_senha from public.acessos where id = v_ac), 'apagar senha');

  -- auditoria de alteração
  perform pg_temp.ok(exists(select 1 from public.auditoria where tabela = 'assinaturas' and acao = 'alterar' and detalhes ? 'valor'), 'auditoria registra mudança');
  begin delete from public.auditoria; raise exception 'X';
  exception when insufficient_privilege then raise notice 'ok: auditoria não pode ser apagada'; end;
end $$;
reset role;

-- não-sócio não revela senha, nem lê auditoria
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000aa';
do $$ begin
  perform pg_temp.ok((select count(*) from public.auditoria) = 0, 'não-sócio não vê auditoria');
  begin perform public.revelar_senha_acesso((select gen_random_uuid())); raise exception 'X';
  exception when raise_exception then if sqlerrm <> 'Sem permissão.' then raise; end if; raise notice 'ok: não-sócio não revela'; end;
  begin perform public._gerar_lancamentos(null); raise exception 'X';
  exception when insufficient_privilege then raise notice 'ok: função interna bloqueada'; end;
end $$;
reset role;

-- cofre sem chave dá mensagem clara
delete from vault.decrypted_secrets;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
do $$ begin
  perform public.definir_senha_acesso((select id from public.acessos limit 1), 'x'); raise exception 'X';
exception when raise_exception then if sqlerrm not like 'Chave do cofre%' then raise; end if; raise notice 'ok: sem chave do cofre: %', sqlerrm; end $$;
reset role;
-- service_role (cron) gera
set role service_role; select public._gerar_lancamentos(null) as cron_ok; reset role;

-- tarefas: sócio usa o quadro, visitante e não-sócio não
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
do $$ declare v uuid; begin
  insert into public.tarefas(titulo) values ('Ligar pro Zé') returning id into v;
  perform pg_temp.ok((select dia = public.hoje() and status = 'a_fazer' and criado_por = auth.uid() from public.tarefas where id = v), 'tarefa nasce hoje, a fazer');
  update public.tarefas set status = 'feito' where id = v;
  perform pg_temp.ok((select concluida_em is not null from public.tarefas where id = v), 'concluida_em preenchido');
  update public.tarefas set status = 'fazendo' where id = v;
  perform pg_temp.ok((select concluida_em is null from public.tarefas where id = v), 'concluida_em limpo ao voltar');
  perform pg_temp.ok(exists(select 1 from public.auditoria where tabela = 'tarefas'), 'tarefa auditada');
end $$;
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000aa';
do $$ begin
  perform pg_temp.ok((select count(*) from public.tarefas) = 0, 'não-sócio não vê tarefas');
end $$;
reset role;
set role anon;
do $$ begin
  perform 1 from public.tarefas; raise exception 'X';
exception when insufficient_privilege then raise notice 'ok: visitante não lê tarefas'; end $$;
reset role;

-- ideias (lousa): sócio cria, move e liga notas; visitante e não-sócio não
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
do $$ declare a uuid; b uuid; begin
  insert into public.ideias(titulo, texto, x, y) values ('App de agendamento', 'Ideia pro Léo', 10, 20) returning id into a;
  insert into public.ideias(titulo, cor) values ('Landing nova', 'lima') returning id into b;
  perform pg_temp.ok((select criado_por = auth.uid() and cor = 'amarelo' from public.ideias where id = a), 'ideia nasce amarela com autor');
  update public.ideias set x = 300, y = 400 where id = a;
  perform pg_temp.ok((select x = 300 from public.ideias where id = a), 'ideia move');
  insert into public.ideias_ligacoes(de, para) values (a, b);
  begin insert into public.ideias_ligacoes(de, para) values (a, a); raise exception 'X';
  exception when check_violation then null; end;
  delete from public.ideias where id = b;
  perform pg_temp.ok((select count(*) from public.ideias_ligacoes where de = a) = 0, 'apagar ideia leva as ligações');
  perform pg_temp.ok(exists(select 1 from public.auditoria where tabela = 'ideias'), 'ideia auditada');
end $$;
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000aa';
do $$ begin
  perform pg_temp.ok((select count(*) from public.ideias) = 0, 'não-sócio não vê ideias');
end $$;
reset role;
set role anon;
do $$ begin
  perform 1 from public.ideias; raise exception 'X';
exception when insufficient_privilege then raise notice 'ok: visitante não lê ideias'; end $$;
reset role;

-- agenda: sócio marca compromissos; regras de horário e repetição; visitante e não-sócio não
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
do $$ declare v uuid; r uuid; begin
  insert into public.agenda(titulo, hora_inicio, hora_fim) values ('Reunião com a Padaria', '14:00', '15:00') returning id into v;
  perform pg_temp.ok((select dia = public.hoje() and cor = 'grafite' and repetir = 'nao' and criado_por = auth.uid() from public.agenda where id = v), 'compromisso nasce hoje, com autor');
  begin insert into public.agenda(titulo, hora_inicio, hora_fim) values ('Errado', '15:00', '14:00'); raise exception 'X';
  exception when check_violation then raise notice 'ok: fim antes do início barrado'; end;
  begin insert into public.agenda(titulo, dia, dia_fim) values ('Errado', '2026-12-10', '2026-12-09'); raise exception 'X';
  exception when check_violation then raise notice 'ok: dia final antes do inicial barrado'; end;
  begin insert into public.agenda(titulo, dia, dia_fim, hora_inicio) values ('Errado', '2026-12-10', '2026-12-11', '10:00'); raise exception 'X';
  exception when check_violation then raise notice 'ok: horário com vários dias barrado'; end;
  begin insert into public.agenda(titulo, repetir_ate) values ('Errado', '2030-01-01'); raise exception 'X';
  exception when check_violation then raise notice 'ok: repetir_ate sem repetição barrado'; end;
  insert into public.agenda(titulo, dia, hora_inicio, repetir, repetir_ate) values ('Daily', '2026-12-01', '09:00', 'semanal', '2027-03-01') returning id into r;
  update public.agenda set excecoes = excecoes || date '2026-12-08' where id = r;
  perform pg_temp.ok((select excecoes = '{2026-12-08}' from public.agenda where id = r), 'exceção de uma ocorrência');
  insert into public.agenda(titulo, dia, dia_fim) values ('Viagem', '2026-12-26', '2026-12-28');
  delete from public.agenda where id = v;
  perform pg_temp.ok(exists(select 1 from public.auditoria where tabela = 'agenda' and acao = 'apagar'), 'agenda auditada');
end $$;
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000aa';
do $$ begin
  perform pg_temp.ok((select count(*) from public.agenda) = 0, 'não-sócio não vê a agenda');
end $$;
reset role;
set role anon;
do $$ begin
  perform 1 from public.agenda; raise exception 'X';
exception when insufficient_privilege then raise notice 'ok: visitante não lê a agenda'; end $$;
reset role;

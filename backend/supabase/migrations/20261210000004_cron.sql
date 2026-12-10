-- =====================================================================
-- Agendamento: todo dia às 06:00 (horário de Brasília = 09:00 UTC)
-- gera as cobranças das assinaturas e os custos recorrentes do mês
-- atual e do próximo. Precisa da extensão pg_cron (ligada no painel do
-- Supabase em Database > Extensions, ou pela linha abaixo).
-- =====================================================================
create extension if not exists pg_cron;

select cron.schedule(
  'firidev-gerar-lancamentos',
  '0 9 * * *',
  $$select public._gerar_lancamentos(public.hoje())$$
);

#!/usr/bin/env bash
# Roda as migrações e os testes num Postgres local (não precisa de Supabase).
# Uso: PGHOST=/tmp/pg PGPORT=5499 PGUSER=postgres ./backend/testes/rodar.sh
set -euo pipefail
cd "$(dirname "$0")"
P="psql -v ON_ERROR_STOP=1 -q"
$P -c 'drop database if exists firidev_teste' -c 'create database firidev_teste'
$P -d firidev_teste -c "do \$\$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  end if; end \$\$"
sed '1d' stub_supabase.sql | $P -d firidev_teste
for f in ../supabase/migrations/*.sql; do
  case "$f" in *_cron.sql) continue;; esac   # pg_cron não existe no Postgres local
  $P -d firidev_teste -f "$f"
done
$P -d firidev_teste -f testes.sql
echo "Todos os testes passaram."

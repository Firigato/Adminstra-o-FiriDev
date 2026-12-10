-- =====================================================================
-- Cofre de senhas
-- A senha é cifrada com pgcrypto (pgp_sym_encrypt) usando uma chave
-- guardada no Supabase Vault com o nome 'cofre_firidev' (ver README).
-- A tabela acessos_segredos não tem policy: ninguém lê direto pela API.
-- Toda vez que alguém revela ou troca uma senha, fica na auditoria.
-- =====================================================================

create table public.acessos_segredos (
  acesso_id     uuid primary key references public.acessos(id) on delete cascade,
  senha_cifrada bytea not null,
  updated_at    timestamptz not null default now()
);
alter table public.acessos_segredos enable row level security;
revoke all on public.acessos_segredos from public, anon, authenticated;

create or replace function public._chave_cofre()
returns text
language plpgsql stable
security definer
set search_path = ''
as $$
declare
  v_chave text;
begin
  select decrypted_secret into v_chave
    from vault.decrypted_secrets
   where name = 'cofre_firidev'
   limit 1;
  if v_chave is null or length(v_chave) < 32 then
    raise exception 'Chave do cofre não configurada. Veja o README (passo do Vault).'
      using errcode = 'P0001';
  end if;
  return v_chave;
end $$;
revoke all on function public._chave_cofre() from public, anon, authenticated;

-- Define, troca ou apaga (senha vazia) a senha de um acesso.
create or replace function public.definir_senha_acesso(p_acesso_id uuid, p_senha text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Sem permissão.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.acessos where id = p_acesso_id) then
    raise exception 'Acesso não encontrado.' using errcode = 'P0001';
  end if;

  if p_senha is null or p_senha = '' then
    delete from public.acessos_segredos where acesso_id = p_acesso_id;
    update public.acessos set tem_senha = false where id = p_acesso_id;
  else
    insert into public.acessos_segredos (acesso_id, senha_cifrada, updated_at)
    values (p_acesso_id, extensions.pgp_sym_encrypt(p_senha, public._chave_cofre()), now())
    on conflict (acesso_id) do update
      set senha_cifrada = excluded.senha_cifrada, updated_at = now();
    update public.acessos set tem_senha = true where id = p_acesso_id;
  end if;

  insert into public.auditoria (usuario, tabela, registro_id, acao)
  values (auth.uid(), 'acessos', p_acesso_id,
          case when p_senha is null or p_senha = '' then 'apagar_senha' else 'definir_senha' end);

  return jsonb_build_object('ok', true, 'message', 'Senha salva.');
end $$;

-- Mostra a senha de um acesso (fica registrado quem viu e quando).
create or replace function public.revelar_senha_acesso(p_acesso_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cifrada bytea;
begin
  if not public.is_admin() then
    raise exception 'Sem permissão.' using errcode = 'P0001';
  end if;

  select senha_cifrada into v_cifrada
    from public.acessos_segredos where acesso_id = p_acesso_id;
  if v_cifrada is null then
    raise exception 'Este acesso não tem senha salva.' using errcode = 'P0001';
  end if;

  insert into public.auditoria (usuario, tabela, registro_id, acao)
  values (auth.uid(), 'acessos', p_acesso_id, 'revelar_senha');

  return extensions.pgp_sym_decrypt(v_cifrada, public._chave_cofre());
end $$;

revoke all on function public.definir_senha_acesso(uuid, text) from public, anon;
revoke all on function public.revelar_senha_acesso(uuid) from public, anon;
grant execute on function public.definir_senha_acesso(uuid, text) to authenticated;
grant execute on function public.revelar_senha_acesso(uuid) to authenticated;

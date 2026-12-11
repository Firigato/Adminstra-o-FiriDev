// Só a chave PUBLICÁVEL do Supabase vai aqui. Nunca a service_role.
// Vazio ou começando com "COLE" = modo prévia com dados de exemplo.
export const CONFIG = {
  SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL ?? 'https://rhnfmurljoynhrgxpgha.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_1rsz39agkmSAw9Tp9qZhiw_APdRY3dp',
}

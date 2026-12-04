-- Login-Code per eigener Mail (Resend) statt Supabase-Standardmail (04.12.2026, wie Finanzenbot).
-- Nur Versandzeitpunkt je E-Mail-Hash für die Sendebegrenzung – keine E-Mail im Klartext, kein Code.
create table if not exists public.spb_login_codes (
  id bigint generated always as identity primary key,
  email_hash text not null,
  gesendet_at timestamptz not null default now()
);
create index if not exists spb_login_codes_hash_idx on public.spb_login_codes (email_hash, gesendet_at desc);
alter table public.spb_login_codes enable row level security;
revoke all on public.spb_login_codes from anon, authenticated;

-- Geheimnisse aus dem Vault lesen (z. B. selfpublishbot_resend_key) – nur service_role
create or replace function public.spb_geheimnis(p_name text)
returns text
language sql
security definer
set search_path = ''
as $$
  select decrypted_secret from vault.decrypted_secrets where name = p_name limit 1;
$$;
revoke all on function public.spb_geheimnis(text) from public, anon, authenticated;
grant execute on function public.spb_geheimnis(text) to service_role;

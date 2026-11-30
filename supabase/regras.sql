-- Regras aprendidas: palavra do lançamento (sem acento, minúscula) → categoria. Nascem quando a categoria é corrigida.
create table if not exists public.regras (
  palavra text primary key,
  cat text not null,
  criado timestamptz not null default now()
);
alter table public.regras enable row level security;
drop policy if exists dono on public.regras;
create policy dono on public.regras for all to authenticated
  using ((auth.jwt() ->> 'email') = 'marcos@financeiro.local') with check ((auth.jwt() ->> 'email') = 'marcos@financeiro.local');
revoke all on public.regras from anon;

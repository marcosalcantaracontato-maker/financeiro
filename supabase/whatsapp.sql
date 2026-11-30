-- Robô do WhatsApp: cada mensagem do grupo vira uma linha (o id da mensagem é a chave: nunca processa duas vezes).
-- situacao: processando | lancado | conferir | aceito | descartado | ignorado | erro
create table if not exists public.mensagens (
  id text primary key,
  recebida timestamptz not null,
  tipo text not null,
  texto text,
  situacao text not null,
  proposta jsonb,
  detalhe text,
  atualizado timestamptz not null default now()
);
create index if not exists mensagens_situacao on public.mensagens(situacao);
create table if not exists public.robo (
  id text primary key default 'whatsapp',
  ultima_leitura timestamptz,
  detalhe text
);
alter table public.mensagens enable row level security;
alter table public.robo enable row level security;
drop policy if exists dono_le on public.mensagens;
create policy dono_le on public.mensagens for select to authenticated using ((auth.jwt() ->> 'email') = 'marcos@financeiro.local');
drop policy if exists dono_muda on public.mensagens;
create policy dono_muda on public.mensagens for update to authenticated
  using ((auth.jwt() ->> 'email') = 'marcos@financeiro.local') with check ((auth.jwt() ->> 'email') = 'marcos@financeiro.local');
drop policy if exists dono_le on public.robo;
create policy dono_le on public.robo for select to authenticated using ((auth.jwt() ->> 'email') = 'marcos@financeiro.local');
revoke all on public.mensagens, public.robo from anon;

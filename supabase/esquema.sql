-- Banco do orçamento: um documento JSON (o mesmo formato do "Salvar cópia (.json)") com versão para gravação
-- condicional, e um histórico com toda versão anterior (as últimas 500), para nada se perder.
create table if not exists public.orcamento (
  id text primary key default 'principal',
  dados jsonb not null,
  versao bigint not null default 1,
  atualizado timestamptz not null default now()
);
create table if not exists public.historico (
  n bigserial primary key,
  quando timestamptz not null default now(),
  versao bigint,
  dados jsonb not null,
  motivo text
);

create or replace function public.orcamento_versionar() returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- uma aba antiga do site (formato menor) não pode gravar por cima de um documento de formato mais novo
  if coalesce((new.dados->>'versao')::int, 0) < coalesce((old.dados->>'versao')::int, 0) then
    raise exception 'formato do documento não pode voltar de % para %', old.dados->>'versao', new.dados->>'versao' using errcode = 'P0001';
  end if;
  insert into historico(versao, dados, motivo) values (old.versao, old.dados, 'versão anterior');
  delete from historico where n <= (select max(n) - 500 from historico);  -- ponytail: guarda as 500 últimas; aumentar se o plano permitir
  new.versao := old.versao + 1;
  new.atualizado := now();
  return new;
end $$;
drop trigger if exists orcamento_versionar on public.orcamento;
create trigger orcamento_versionar before update on public.orcamento for each row execute function public.orcamento_versionar();

alter table public.orcamento enable row level security;
alter table public.historico enable row level security;
-- só o usuário do site (cadastro público fica desligado)
drop policy if exists dono on public.orcamento;
create policy dono on public.orcamento for all to authenticated
  using ((auth.jwt() ->> 'email') = 'marcos@financeiro.local') with check ((auth.jwt() ->> 'email') = 'marcos@financeiro.local');
drop policy if exists dono_insere on public.historico;
create policy dono_insere on public.historico for insert to authenticated
  with check ((auth.jwt() ->> 'email') = 'marcos@financeiro.local');
drop policy if exists dono_le on public.historico;
create policy dono_le on public.historico for select to authenticated
  using ((auth.jwt() ->> 'email') = 'marcos@financeiro.local');
revoke all on public.orcamento, public.historico from anon;

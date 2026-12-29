-- Mapeamento de Implementação: esquema do banco (Supabase / PostgreSQL)
-- Execute este arquivo uma única vez no SQL Editor de um projeto novo.

begin;

-- ---------------------------------------------------------------------------
-- 1. Tabelas
-- ---------------------------------------------------------------------------

create table public.cliente (
  id_cliente       bigint generated always as identity primary key,
  nm_cliente       varchar(150) not null check (btrim(nm_cliente) <> ''),
  fl_cliente       varchar(100) not null check (btrim(fl_cliente) <> ''),
  resp_cliente     varchar(150) not null check (btrim(resp_cliente) <> ''),
  dt_cliente       date not null,
  -- Calculadas pelo próprio banco: 6 e 12 semanas após o início.
  dtfimmin_cliente date generated always as (dt_cliente + 42) stored,
  dtfimmax_cliente date generated always as (dt_cliente + 84) stored
);

-- Um registro por cliente, uma coluna por pergunta.
-- pNN_obs guarda o campo aberto de observação da pergunta NN, quando existe.
-- Tudo aceita nulo: é isso que permite parar no meio do preenchimento.
create table public.questionario (
  id_cliente                 bigint primary key references public.cliente (id_cliente) on delete cascade,

  p01_vertical               text,
  p02_docs_pricing           text,
  p03_volumetria_mensal      text,
  p04_gerenciamento_po       text,
  p04_obs                    text,

  p05_green_light            text,
  p05_obs                    text,
  p06_agenciamento           text,
  p06_obs                    text,
  p07_aprovacao_hawb         text,
  p07_obs                    text,
  p08_aprovacao_documental   text,
  p08_obs                    text,
  p09_envio_pre_alerta       text,
  p09_obs                    text,

  p10_locais_desembaraco     text,
  p11_dta                    text,
  p12_dta_responsavel        text,
  p12_obs                    text,
  p13_redestinacao           text,
  p13_obs                    text,
  p14_sistema_registro       text,
  p14_obs                    text,
  p15_classificacao_fiscal   text,
  p15_obs                    text,
  p16_catalogo_produtos      text,
  p16_obs                    text,

  p17_solicitacao_numerario  text,
  p17_obs                    text,
  p18_credito_aprovado       text,
  p18_obs                    text,
  p19_pagamento_afrmm        text,
  p19_obs                    text,
  p20_impostos_federais      text,
  p20_obs                    text,
  p21_icms_pagamento         text,
  p21_obs                    text,
  p22_beneficios_fiscais     text,
  p22_obs                    text,
  p23_regimes_especiais      text,
  p23_obs                    text,

  p24_orgaos_anuentes        text[],
  p24_obs                    text,
  p25_previsao_debitos       text,
  p26_danfe_responsavel      text,
  p26_obs                    text,
  p27_danfe_arquivo          text,
  p27_obs                    text,

  p28_pagamento_armazenagem  text,
  p28_obs                    text,
  p29_transporte             text,
  p29_obs                    text,
  p30_transporte_contatos    text,

  p31_faturamento_corte      text,
  p31_obs                    text,
  p32_faturamento_contatos   text,
  p33_envio_relatorio        text,
  p33_obs                    text,

  dt_conclusao               timestamptz,
  dt_atualizacao             timestamptz,
  atualizado_por             text
);

-- Todo cliente novo já nasce com o questionário em branco.
create function public.criar_questionario() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.questionario (id_cliente) values (new.id_cliente);
  return new;
end $$;

create trigger trg_criar_questionario
after insert on public.cliente
for each row execute function public.criar_questionario();

-- Registra quem alterou e impede alterar um questionário concluído
-- (é preciso reabri-lo antes, limpando dt_conclusao).
create function public.antes_de_salvar_questionario() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.dt_conclusao is not null and new.dt_conclusao is not null then
    raise exception 'QUESTIONARIO_CONCLUIDO';
  end if;
  new.dt_atualizacao := now();
  new.atualizado_por := auth.jwt() ->> 'email';
  return new;
end $$;

create trigger trg_antes_de_salvar_questionario
before update on public.questionario
for each row execute function public.antes_de_salvar_questionario();

-- ---------------------------------------------------------------------------
-- 2. Login em duas etapas, exigido pelo banco
--
-- Etapa 1: sessão aberta com senha chama registrar_senha().
-- Etapa 2: sessão aberta com o código do e-mail chama confirmar_codigo(), que
--          só aceita se a senha foi validada nos últimos 15 minutos.
-- As tabelas só respondem a sessões que passaram pelas duas etapas; ter apenas
-- a senha, ou apenas o código, não dá acesso a nada.
-- ---------------------------------------------------------------------------

create schema if not exists private;
revoke all on schema private from public;

create table private.senha_validada (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  validada_em timestamptz not null default now()
);

create table private.sessao_verificada (
  session_id    uuid primary key,
  user_id       uuid not null references auth.users (id) on delete cascade,
  verificada_em timestamptz not null default now()
);

create function private.sessao_usou(metodos text[]) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1
    from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) as m
    where m ->> 'method' = any (metodos)
  );
$$;

create function public.registrar_senha() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.sessao_usou(array['password']) then
    raise exception 'SENHA_NAO_VALIDADA';
  end if;
  insert into private.senha_validada (user_id) values (auth.uid())
  on conflict (user_id) do update set validada_em = now();
end $$;

create function public.confirmar_codigo() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.sessao_usou(array['otp', 'magiclink']) then
    raise exception 'CODIGO_NAO_VALIDADO';
  end if;

  delete from private.senha_validada
  where user_id = auth.uid() and validada_em > now() - interval '15 minutes';
  if not found then
    raise exception 'SENHA_NAO_VALIDADA';
  end if;

  delete from private.sessao_verificada where verificada_em < now() - interval '7 days';
  insert into private.sessao_verificada (session_id, user_id)
  values ((auth.jwt() ->> 'session_id')::uuid, auth.uid())
  on conflict (session_id) do update set verificada_em = now();
end $$;

-- A verificação vale por 7 dias; depois disso é preciso entrar de novo.
create function public.sessao_valida() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.sessao_verificada
    where session_id = (auth.jwt() ->> 'session_id')::uuid
      and user_id = auth.uid()
      and verificada_em > now() - interval '7 days'
  );
$$;

revoke execute on function public.criar_questionario()            from public, anon, authenticated;
revoke execute on function public.antes_de_salvar_questionario()  from public, anon, authenticated;
revoke execute on function public.registrar_senha()               from public, anon;
revoke execute on function public.confirmar_codigo()              from public, anon;
revoke execute on function public.sessao_valida()                 from public, anon;
grant  execute on function public.registrar_senha()               to authenticated;
grant  execute on function public.confirmar_codigo()              to authenticated;
grant  execute on function public.sessao_valida()                 to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Permissões: a equipe logada lê, cadastra e edita. Ninguém exclui pela API.
-- ---------------------------------------------------------------------------

alter table public.cliente      enable row level security;
alter table public.questionario enable row level security;

revoke all on public.cliente, public.questionario from anon, authenticated;
grant select, insert, update on public.cliente to authenticated;
grant select, update on public.questionario to authenticated;

create policy cliente_ler on public.cliente
  for select to authenticated using ((select public.sessao_valida()));
create policy cliente_cadastrar on public.cliente
  for insert to authenticated with check ((select public.sessao_valida()));
create policy cliente_editar on public.cliente
  for update to authenticated
  using ((select public.sessao_valida())) with check ((select public.sessao_valida()));

create policy questionario_ler on public.questionario
  for select to authenticated using ((select public.sessao_valida()));
create policy questionario_editar on public.questionario
  for update to authenticated
  using ((select public.sessao_valida())) with check ((select public.sessao_valida()));

commit;

-- Mapeamento de Implementação: usuários e perfis de acesso
-- Execute uma única vez no SQL Editor, DEPOIS do schema.sql.
--
--   administrador: cadastra e edita clientes, questionários e usuários
--   visualizador:  vê clientes e questionários, sem alterar nada
--
-- Toda conta começa como visualizador. Para definir o primeiro administrador,
-- execute (trocando o e-mail):
--
--   update public.usuario set perfil_usuario = 'administrador'
--   where email_usuario = 'voce@empresa.com';

begin;

create table public.usuario (
  id_usuario     uuid primary key references auth.users (id) on delete cascade,
  nm_usuario     varchar(150) not null check (btrim(nm_usuario) <> ''),
  email_usuario  text not null,
  perfil_usuario text not null default 'visualizador'
                 check (perfil_usuario in ('administrador', 'visualizador'))
);

-- Acompanha as contas criadas no painel do Supabase. O nome começa como a
-- parte do e-mail antes do @ e pode ser corrigido na tela de usuários.
create function public.sincronizar_usuario() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.usuario (id_usuario, nm_usuario, email_usuario)
  values (new.id, coalesce(nullif(split_part(new.email, '@', 1), ''), 'Sem nome'), coalesce(new.email, ''))
  on conflict (id_usuario) do update set email_usuario = excluded.email_usuario;
  return new;
end $$;

create trigger trg_sincronizar_usuario
after insert or update of email on auth.users
for each row execute function public.sincronizar_usuario();

-- Contas que já existiam.
insert into public.usuario (id_usuario, nm_usuario, email_usuario)
select id, coalesce(nullif(split_part(email, '@', 1), ''), 'Sem nome'), coalesce(email, '')
from auth.users;

-- Sem isto, o último administrador poderia se rebaixar e ninguém mais
-- conseguiria editar nada. A trava faz trocas simultâneas esperarem a vez.
create function public.proteger_ultimo_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.perfil_usuario = 'administrador' and new.perfil_usuario <> 'administrador' then
    perform pg_advisory_xact_lock(hashtext('usuario.ultimo_admin'));
    if not exists (
      select 1 from public.usuario
      where perfil_usuario = 'administrador' and id_usuario <> old.id_usuario
    ) then
      raise exception 'ULTIMO_ADMINISTRADOR';
    end if;
  end if;
  return new;
end $$;

create trigger trg_proteger_ultimo_admin
before update on public.usuario
for each row execute function public.proteger_ultimo_admin();

create function public.eh_administrador() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.sessao_valida() and exists (
    select 1 from public.usuario
    where id_usuario = auth.uid() and perfil_usuario = 'administrador'
  );
$$;

revoke execute on function public.sincronizar_usuario()   from public, anon, authenticated;
revoke execute on function public.proteger_ultimo_admin() from public, anon, authenticated;
revoke execute on function public.eh_administrador()      from public, anon;
grant  execute on function public.eh_administrador()      to authenticated;

-- Usuários: cada um lê o próprio registro; o administrador lê todos e altera
-- apenas nome e perfil. O e-mail pertence ao login e muda no Supabase.
alter table public.usuario enable row level security;
revoke all on public.usuario from anon, authenticated;
grant select on public.usuario to authenticated;
grant update (nm_usuario, perfil_usuario) on public.usuario to authenticated;

create policy usuario_ler on public.usuario
  for select to authenticated
  using ((select public.sessao_valida())
         and (id_usuario = (select auth.uid()) or (select public.eh_administrador())));
create policy usuario_editar on public.usuario
  for update to authenticated
  using ((select public.eh_administrador())) with check ((select public.eh_administrador()));

-- Clientes e questionários: todos continuam lendo; só o administrador altera.
drop policy cliente_cadastrar on public.cliente;
drop policy cliente_editar on public.cliente;
drop policy questionario_editar on public.questionario;

create policy cliente_cadastrar on public.cliente
  for insert to authenticated with check ((select public.eh_administrador()));
create policy cliente_editar on public.cliente
  for update to authenticated
  using ((select public.eh_administrador())) with check ((select public.eh_administrador()));
create policy questionario_editar on public.questionario
  for update to authenticated
  using ((select public.eh_administrador())) with check ((select public.eh_administrador()));

commit;

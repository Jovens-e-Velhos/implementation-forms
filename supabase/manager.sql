-- Mapeamento de Implementação: perfil Manager e exclusão de usuários
-- Execute uma única vez no SQL Editor, DEPOIS dos outros arquivos desta pasta.
--
--   administrador: tudo o que o manager faz; só ele define e altera administradores
--   manager:       gerencia clientes, questionários e usuários, exceto administradores
--   visualizador:  vê clientes e questionários, sem alterar nada
--
-- Quem era administrador passa a ser manager, menos a pessoa indicada abaixo.
-- Se o e-mail não estiver cadastrado, nada é alterado.

begin;

alter table public.usuario drop constraint usuario_perfil_usuario_check;

do $$
declare
  -- TROQUE pelo e-mail que você usa para entrar no sistema:
  email_admin constant text := 'COLOQUE-SEU-EMAIL-AQUI';
begin
  update public.usuario set perfil_usuario = 'administrador'
  where email_usuario = lower(btrim(email_admin));
  if not found then
    raise exception 'O e-mail "%" não está cadastrado. Confira o e-mail e execute de novo. Nada foi alterado.', email_admin;
  end if;

  update public.usuario set perfil_usuario = 'manager'
  where perfil_usuario = 'administrador' and email_usuario <> lower(btrim(email_admin));

  if not has_table_privilege(current_user, 'auth.users', 'DELETE') then
    raise exception 'Este usuário do banco não pode excluir contas. Nada foi alterado.';
  end if;
end $$;

alter table public.usuario add constraint usuario_perfil_usuario_check
  check (perfil_usuario in ('administrador', 'manager', 'visualizador'));

-- As regras de acesso já existentes apontam para esta função e acompanham o novo
-- nome: tudo o que era só do administrador passa a valer também para o manager.
alter function public.eh_administrador() rename to pode_gerenciar;

create or replace function public.pode_gerenciar() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.sessao_valida() and exists (
    select 1 from public.usuario
    where id_usuario = auth.uid() and perfil_usuario in ('administrador', 'manager')
  );
$$;

create function public.eh_administrador() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.sessao_valida() and exists (
    select 1 from public.usuario
    where id_usuario = auth.uid() and perfil_usuario = 'administrador'
  );
$$;

create or replace function public.pode_personalizar(cliente bigint) returns boolean
language sql stable set search_path = '' as $$
  select public.pode_gerenciar() and exists (
    select 1 from public.questionario q where q.id_cliente = cliente and q.dt_conclusao is null
  );
$$;

-- O manager não altera a conta de um administrador nem dá esse perfil a ninguém.
alter policy usuario_editar on public.usuario
  using ((select public.pode_gerenciar())
         and (perfil_usuario <> 'administrador' or (select public.eh_administrador())))
  with check ((select public.pode_gerenciar())
         and (perfil_usuario <> 'administrador' or (select public.eh_administrador())));

-- Exclui a conta de acesso. Contas de administrador nunca são excluídas, e
-- ninguém exclui a própria. Os clientes e as respostas não são afetados.
create function public.excluir_usuario(id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  perfil text;
begin
  if not public.pode_gerenciar() then
    raise exception 'SEM_PERMISSAO' using errcode = '42501';
  end if;
  if excluir_usuario.id = auth.uid() then
    raise exception 'EXCLUIR_PROPRIA_CONTA';
  end if;

  select u.perfil_usuario into perfil from public.usuario u
  where u.id_usuario = excluir_usuario.id for update;
  if not found then
    raise exception 'USUARIO_NAO_ENCONTRADO';
  end if;
  if perfil = 'administrador' then
    raise exception 'EXCLUIR_ADMINISTRADOR';
  end if;

  delete from auth.users u where u.id = excluir_usuario.id;
end $$;

revoke execute on function public.eh_administrador()    from public, anon;
revoke execute on function public.excluir_usuario(uuid) from public, anon;
grant  execute on function public.eh_administrador()    to authenticated;
grant  execute on function public.excluir_usuario(uuid) to authenticated;

commit;

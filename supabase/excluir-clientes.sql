-- Mapeamento de Implementação: exclusão de clientes pelo administrador
-- Execute no SQL Editor, DEPOIS do schema.sql, do perfis.sql e do perguntas.sql.
--
-- Este arquivo não exclui nada: só permite que o administrador exclua pelo site.
-- O questionário e as perguntas específicas do cliente são excluídos junto.

begin;

grant delete on public.cliente to authenticated;

drop policy if exists cliente_excluir on public.cliente;
create policy cliente_excluir on public.cliente
  for delete to authenticated using ((select public.eh_administrador()));

commit;

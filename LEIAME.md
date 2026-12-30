# Mapeamento de Implementação

Cadastro de clientes e questionário de implementação. O site é
HTML, CSS e JavaScript puros, sem etapa de build. Login e banco ficam no Supabase.

## Publicação

### 1. Banco

1. Crie um projeto em <https://supabase.com/dashboard>.
2. Em **SQL Editor**, cole o conteúdo de `supabase/schema.sql` e execute uma vez.
3. Faça o mesmo com `supabase/perfis.sql`, que cria os usuários e perfis. Se o
   `schema.sql` já tinha sido executado antes, rode só este.
4. Por fim, `supabase/perguntas.sql`, que leva as perguntas para o banco e copia
   as respostas já dadas. Em um sistema em uso, execute-o e publique o site logo
   em seguida: o que for respondido entre um e outro não passa para o novo formato.

5. Execute também `supabase/excluir-clientes.sql`, que permite excluir clientes.
6. O `supabase/manager.sql`, que cria o perfil Manager e a exclusão de usuários,
   fica para depois da primeira conta (seção 3). Troque nele o e-mail indicado
   pelo de quem será o administrador.

### 2. E-mail do código

O e-mail padrão do Supabase só entrega para membros da organização e está
limitado a 2 mensagens por hora. Para a equipe usar, é preciso um SMTP próprio.

1. Em **Authentication > Emails > SMTP Settings**, informe o SMTP da empresa
   (peça ao TI) ou de um serviço de envio.
2. Em **Authentication > Emails > Templates**, abra **Magic Link** e troque o
   conteúdo pelo abaixo. Sem `{{ .Token }}` o e-mail chega com um link, não com
   o código.

   Assunto: `Seu código de acesso`

   ```html
   <h2 style="font-family:Arial,sans-serif;color:#002664">Mapeamento de Implementação</h2>
   <p style="font-family:Arial,sans-serif">Seu código de acesso é:</p>
   <p style="font-family:Arial,sans-serif;color:#002664;font-size:28px;letter-spacing:4px"><strong>{{ .Token }}</strong></p>
   <p style="font-family:Arial,sans-serif">Se você não tentou entrar, ignore este e-mail e avise o administrador.</p>
   ```

3. Na mesma tela, abra **Reset Password** (usado pelo "Esqueci a senha") e faça
   a mesma troca.

   Assunto: `Código para criar uma nova senha`

   ```html
   <h2 style="font-family:Arial,sans-serif;color:#002664">Mapeamento de Implementação</h2>
   <p style="font-family:Arial,sans-serif">Seu código para criar uma nova senha é:</p>
   <p style="font-family:Arial,sans-serif;color:#002664;font-size:28px;letter-spacing:4px"><strong>{{ .Token }}</strong></p>
   <p style="font-family:Arial,sans-serif">Se você não pediu a troca, ignore este e-mail. Sua senha continua a mesma.</p>
   ```

4. Abra **Invite user** (convite enviado ao criar um usuário) e faça o mesmo:

   Assunto: `Crie sua senha de acesso`

   ```html
   <h2 style="font-family:Arial,sans-serif;color:#002664">Mapeamento de Implementação</h2>
   <p style="font-family:Arial,sans-serif">Uma conta foi criada para você. Para começar, crie sua senha usando este código:</p>
   <p style="font-family:Arial,sans-serif;color:#002664;font-size:28px;letter-spacing:4px"><strong>{{ .Token }}</strong></p>
   <p style="font-family:Arial,sans-serif"><a href="{{ .SiteURL }}/#/nova-conta">Criar minha senha</a></p>
   <p style="font-family:Arial,sans-serif">Se o código vencer, abra a mesma página e clique em "O código venceu".</p>
   ```

   Em **Authentication > URL Configuration**, ponha em **Site URL** o endereço
   do site no Vercel, sem barra no final. É para lá que o link do convite leva.
5. Em **Authentication > Rate Limits**, ajuste o limite de e-mails por hora ao
   tamanho da equipe. Cada login, convite e troca de senha envia um e-mail.

### 3. Usuários

1. Nas configurações de **Authentication**, desligue o cadastro aberto
   (*Allow new users to sign up*).
   Em **Sign In / Providers > Email**, ponha o tamanho mínimo da senha em 8 e
   exija minúsculas, maiúsculas, números e símbolos. O site mostra as mesmas
   regras, mas é o Supabase que as garante.
2. Crie a **primeira** conta em **Authentication > Users > Add user**, com e-mail
   e senha, e marque *Auto Confirm User*. Ela nasce como Visualizador; torne-a
   administradora no **SQL Editor**, trocando o e-mail:

   ```sql
   update public.usuario set perfil_usuario = 'administrador'
   where email_usuario = 'voce@empresa.com';
   ```

3. Publique a função que cria as demais contas: em **Edge Functions > Deploy a
   new function > Via Editor**, use o nome `criar-usuario`, substitua o código
   pelo de `supabase/functions/criar-usuario/index.ts` e clique em **Deploy
   function**. Não é preciso informar nenhuma chave: o Supabase a fornece.
4. Execute o `supabase/manager.sql` (seção 1, item 6).
5. A partir daí, administradores e managers criam as pessoas no próprio sistema, em
   **Usuários > Novo usuário**, e escolhem entre enviar o convite por e-mail (a
   pessoa cria a própria senha) ou definir a senha na hora.

| Perfil | Vê clientes e questionários | Cadastra, edita, exclui e personaliza perguntas | Gerencia usuários |
|---|---|---|---|
| Administrador | Sim | Sim | Sim |
| Manager | Sim | Sim | Sim, exceto administradores |
| Visualizador | Sim | Não | Não |

- Só um administrador define outro administrador ou altera a conta dele.
- Administradores e managers excluem managers e visualizadores. Conta de
  administrador não pode ser excluída pelo site, e ninguém exclui a própria.
- Excluir uma conta não apaga clientes nem respostas.

Os três perfis veem **todos** os clientes. Não crie acesso para pessoas do
cliente sem antes restringir as regras do banco.

Para retirar o acesso de alguém, use **Usuários > Excluir**.

### 4. Conexão

Preencha `public/config.js` com a URL do projeto e a chave **publishable**
(ou *anon*). Nunca use a chave *secret* ou *service_role*.

### 5. Site

Entre na sua conta em <https://vercel.com/drop> e arraste a pasta
`mapeamento-implementacao` inteira (não só `public`, pois o `vercel.json` contém
as regras de segurança). Para publicar a cada alteração, conecte um repositório
Git ao projeto. O plano Hobby do Vercel é só para uso não comercial; para uso
na empresa, considere o Pro.

## Como funciona

- **Login:** senha e, depois, código por e-mail. O banco só libera os dados para
  sessões que passaram pelas duas etapas. A sessão vale 7 dias.
- **Esqueci a senha:** a própria pessoa cria uma nova senha com um código enviado
  ao e-mail cadastrado. Depois, entra normalmente. A tela não diz se o e-mail tem
  cadastro; se não tiver, nenhum código é enviado.
- **Preenchimento:** cada resposta é salva sozinha. Ao voltar, o questionário
  abre na primeira seção incompleta.
- **Conclusão:** exige todas as respostas (observações são opcionais) e bloqueia a
  edição até alguém clicar em **Reabrir para edição**.
- **Datas de fim:** calculadas pelo banco, início + 42 e + 84 dias.
- **Exclusão de clientes:** administrador ou manager, em **Clientes > Excluir**,
  digitando o nome do cliente. Apaga também as respostas e as perguntas específicas, sem volta.

## Alterar perguntas

Todos os clientes começam com o mesmo modelo padrão de 33 perguntas. No
questionário de um cliente, administradores e managers usam **Personalizar perguntas** para
criar, editar, reordenar ou ocultar perguntas **só daquele cliente**:

- O modelo padrão e os outros clientes não mudam. O banco recusa qualquer
  alteração do modelo feita pelo site.
- Em um questionário concluído, é preciso reabri-lo antes.
- **Voltar ao padrão** desfaz as mudanças feitas em uma pergunta do modelo.
- Perguntas criadas não são excluídas, só ocultadas, para não perder as respostas.
- Uma resposta já dada é mantida, mesmo que as opções mudem. Ela aparece marcada
  como "opção antiga".

Para mudar o modelo padrão, altere no painel do Supabase as linhas da tabela
`pergunta` com `id_cliente` vazio. Isso vale para todos os clientes, inclusive os
já preenchidos.

As respostas ficam em `questionario.respostas`. Para lê-las ou exportá-las no
painel do Supabase, use `relatorio_respostas`, com uma linha por resposta:

```sql
select * from public.relatorio_respostas;
```

As colunas antigas do questionário (`p01_vertical` etc.) não são mais usadas e
ficaram como cópia de segurança do dia da mudança.

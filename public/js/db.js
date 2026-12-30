import { SUPABASE_URL, SUPABASE_CHAVE_PUBLICA } from '../config.js';

export const configurado = Boolean(SUPABASE_URL && SUPABASE_CHAVE_PUBLICA);

const criar = (auth) => window.supabase.createClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, { auth });

const sb = configurado ? criar({ detectSessionInUrl: false }) : null;

export class SessaoExpirada extends Error {}
export class SemPermissao extends Error {}

const FALTA_SQL = 'Falta atualizar o banco. Execute no Supabase os arquivos da pasta supabase que ainda não foram executados.';
const MENSAGENS = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  email_not_confirmed: 'Este e-mail ainda não foi confirmado. Fale com o administrador.',
  user_banned: 'Este usuário está bloqueado. Fale com o administrador.',
  otp_expired: 'Código incorreto ou vencido. Confira ou peça um novo.',
  same_password: 'A nova senha precisa ser diferente da atual.',
  weak_password: 'Senha recusada. Use 8 caracteres ou mais, com maiúscula, minúscula, número e caractere especial.',
  42501: 'Seu perfil não permite esta alteração.',
  email_exists: 'Já existe um usuário com este e-mail.',
  email_address_invalid: 'E-mail inválido. Confira se digitou certo.',
  validation_failed: 'Confira o nome e o e-mail.',
  convite_nao_enviado: 'Não foi possível enviar o convite. Confira o e-mail ou escolha definir a senha agora.',
  PGRST200: FALTA_SQL,
  PGRST202: FALTA_SQL,
  PGRST205: FALTA_SQL,
  NOT_FOUND: 'A criação de usuários ainda não foi publicada no Supabase (função criar-usuario).',
  over_email_send_rate_limit: 'Muitos códigos pedidos em pouco tempo. Aguarde e tente de novo.',
  over_request_rate_limit: 'Muitas tentativas em pouco tempo. Aguarde e tente de novo.',
};

export function mensagem(erro) {
  if (erro instanceof SessaoExpirada) return 'Sua sessão terminou. Entre novamente.';
  if (erro instanceof SemPermissao) return MENSAGENS[42501];
  if (MENSAGENS[erro?.code]) return MENSAGENS[erro.code];
  const texto = erro?.message ?? '';
  if (texto.includes('QUESTIONARIO_CONCLUIDO')) return 'Este questionário já foi concluído por outra pessoa. Recarregue a página.';
  if (texto.includes('ULTIMO_ADMINISTRADOR')) return 'Este é o único administrador. Defina outro antes de mudar este perfil.';
  if (texto.includes('EXCLUIR_ADMINISTRADOR')) return 'Contas de administrador não podem ser excluídas.';
  if (texto.includes('EXCLUIR_PROPRIA_CONTA')) return 'Você não pode excluir a própria conta.';
  if (texto.includes('USUARIO_NAO_ENCONTRADO')) return 'Esta conta já foi excluída.';
  if (texto.includes('SENHA_NAO_VALIDADA')) return 'O tempo para informar o código acabou. Entre com a senha novamente.';
  if (/fetch|network|failed to send/i.test(texto)) return 'Sem conexão com o servidor. Verifique a internet.';
  console.error(erro);
  return 'Não foi possível concluir a operação. Tente novamente.';
}

async function ok(consulta) {
  const { data, error } = await consulta;
  if (error) throw error;
  return data;
}

// --- Login -----------------------------------------------------------------

// Etapa 1: confere a senha num cliente à parte, que não guarda sessão no
// navegador, e registra no banco que ela foi validada. Depois envia o código.
export async function entrarComSenha(email, password) {
  const temporario = criar({ persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'etapa-senha' });
  await ok(temporario.auth.signInWithPassword({ email, password }));
  try {
    await ok(temporario.rpc('registrar_senha'));
  } finally {
    await temporario.auth.signOut({ scope: 'local' });
  }
  await enviarCodigo(email);
}

export const enviarCodigo = (email) =>
  ok(sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false } }));

// Etapa 2: o código abre a sessão definitiva, que o banco então libera.
export async function confirmarCodigo(email, token) {
  await ok(sb.auth.verifyOtp({ email, token, type: 'email' }));
  try {
    await ok(sb.rpc('confirmar_codigo'));
  } catch (e) {
    await sair();
    throw e;
  }
}

export const pedirNovaSenha = (email) => ok(sb.auth.resetPasswordForEmail(email));

// Devolve a função que troca a senha. O código só pode ser usado uma vez, então
// se a senha for recusada (fraca, repetida) a próxima tentativa não o reenvia.
export function trocaDeSenha(email, type = 'recovery') {
  const temporario = criar({ persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'troca-senha' });
  let verificado = false;
  return async (token, password) => {
    if (!verificado) {
      await ok(temporario.auth.verifyOtp({ email, token, type }));
      verificado = true;
    }
    await ok(temporario.auth.updateUser({ password }));
    // Encerra também as sessões abertas em outros aparelhos.
    await temporario.auth.signOut({ scope: 'global' });
  };
}

// O registro em public.usuario de quem está logado. `gerencia` vale para manager
// e administrador; `admin`, só para administrador.
export async function usuarioAtual() {
  const { session } = await ok(sb.auth.getSession());
  if (!session) return null;
  if (!(await ok(sb.rpc('sessao_valida')))) {
    await sair();
    return null;
  }
  const usuario = await ok(sb.from('usuario').select('*').eq('id_usuario', session.user.id).single());
  return { ...usuario, gerencia: usuario.perfil_usuario !== 'visualizador', admin: usuario.perfil_usuario === 'administrador' };
}

export const sair = () => sb.auth.signOut({ scope: 'local' });

// --- Dados -----------------------------------------------------------------

export const listarClientes = () =>
  ok(sb.from('cliente').select('*, questionario(*), pergunta(*)').order('dt_cliente', { ascending: false }).order('id_cliente', { ascending: false }));

export const buscarCliente = (id) =>
  ok(sb.from('cliente').select('*, questionario(*), pergunta(*)').eq('id_cliente', id).maybeSingle());

export const cadastrarCliente = (dados) =>
  ok(sb.from('cliente').insert(dados).select('id_cliente').single());

export const listarUsuarios = () => ok(sb.from('usuario').select('*').order('nm_usuario'));

export const buscarUsuario = (id) => ok(sb.from('usuario').select('*').eq('id_usuario', id).maybeSingle());

// Sem permissão ou com a sessão vencida o banco não devolve erro: apenas não
// altera nenhuma linha. Sem esta checagem a tela diria "salvo" sem ter salvado.
async function atualizar(tabela, chave, id, dados) {
  const linhas = await ok(sb.from(tabela).update(dados).eq(chave, id).select(chave));
  if (linhas.length) return;
  throw (await ok(sb.rpc('sessao_valida'))) ? new SemPermissao() : new SessaoExpirada();
}

async function excluir(tabela, chave, id) {
  const linhas = await ok(sb.from(tabela).delete().eq(chave, id).select(chave));
  if (linhas.length) return;
  throw (await ok(sb.rpc('sessao_valida'))) ? new SemPermissao() : new SessaoExpirada();
}

// O banco exclui junto o questionário e as perguntas específicas do cliente.
export const excluirCliente = (id) => excluir('cliente', 'id_cliente', id);
export const editarCliente = (id, dados) => atualizar('cliente', 'id_cliente', id, dados);

// Envia só as respostas alteradas; o banco junta com as que já existem.
export const salvarRespostas = (id, respostas) => atualizar('questionario', 'id_cliente', id, { respostas });
export const marcarConclusao = (id, dt_conclusao) => atualizar('questionario', 'id_cliente', id, { dt_conclusao });

// O modelo padrão, igual para todos. As perguntas de cada cliente vêm com ele.
export const listarModelo = () => ok(sb.from('pergunta').select('*').is('id_cliente', null).order('ordem'));
export const criarPergunta = (dados) => ok(sb.from('pergunta').insert(dados));
export const editarPergunta = (id, dados) => atualizar('pergunta', 'id_pergunta', id, dados);
export const trocarOrdem = (cliente, a, b) => ok(sb.rpc('trocar_ordem', { cliente, a, b }));
export const voltarAoPadrao = (id) => excluir('pergunta', 'id_pergunta', id);

// A conta é criada pela função supabase/functions/criar-usuario, que confere no
// banco se quem pede tem permissão. Sem `senha`, ela envia o convite por e-mail.
export async function criarUsuario(dados) {
  const { error } = await sb.functions.invoke('criar-usuario', { body: dados });
  if (!error) return;
  const detalhe = await error.context?.json?.().catch(() => null);
  if (detalhe?.code === '42501') throw (await ok(sb.rpc('sessao_valida'))) ? new SemPermissao() : new SessaoExpirada();
  throw detalhe?.code ? detalhe : error;
}

export const editarUsuario = (id, dados) => atualizar('usuario', 'id_usuario', id, dados);
export const excluirUsuario = (id) => ok(sb.rpc('excluir_usuario', { id }));

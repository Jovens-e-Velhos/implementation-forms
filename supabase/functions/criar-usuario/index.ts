// Cria uma conta de acesso. Publique em Edge Functions com o nome criar-usuario.
//
// Criar contas exige a chave secreta do projeto, que nunca pode ir para o
// navegador. Por isso roda aqui: o Supabase fornece a chave só para a função.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-retry-count, traceparent, tracestate, baggage',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const PERFIS = ['administrador', 'manager', 'visualizador'];
const SENHA_FORTE = [/^.{8,72}$/, /[A-Z]/, /[a-z]/, /[0-9]/, /[!@#$%^&*()_+\-=[\]{};'\\:"|<>?,./`~]/];
const SEM_SESSAO = { auth: { persistSession: false, autoRefreshToken: false } };

const responder = (corpo, status = 200) => Response.json(corpo, { status, headers: CORS });

function chaveSecreta() {
  const chaves = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
  return chaves.default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
}

async function criarUsuario(req) {
  const url = Deno.env.get('SUPABASE_URL');

  // Age com a sessão de quem chamou: o banco confirma a senha, o código do
  // e-mail e o perfil antes de qualquer coisa ser criada.
  const chamador = createClient(url, req.headers.get('apikey') ?? '', {
    ...SEM_SESSAO,
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const corpo = await req.json().catch(() => null);
  // Só um administrador cria outro administrador.
  const exigido = corpo?.perfil_usuario === 'administrador' ? 'eh_administrador' : 'pode_gerenciar';
  const { data: permitido, error: erroPerfil } = await chamador.rpc(exigido);
  if (erroPerfil || permitido !== true) return responder({ code: '42501' }, 403);

  const nome = String(corpo?.nm_usuario ?? '').trim();
  const email = String(corpo?.email_usuario ?? '').trim().toLowerCase();
  const perfil = corpo?.perfil_usuario;
  const senha = corpo?.senha;
  if (!nome || nome.length > 150 || !email || !PERFIS.includes(perfil)) {
    return responder({ code: 'validation_failed' }, 400);
  }
  if (senha != null && !SENHA_FORTE.every((re) => re.test(senha))) {
    return responder({ code: 'weak_password' }, 400);
  }

  // O convite seria reenviado a quem ainda não criou a senha, e uma falha mais
  // abaixo apagaria a conta existente. Por isso a conferência vem antes.
  const { data: existentes, error: erroBusca } = await chamador
    .from('usuario').select('id_usuario').eq('email_usuario', email);
  if (erroBusca) throw erroBusca;
  if (existentes.length) return responder({ code: 'email_exists' }, 400);

  // Com senha, cria a conta pronta para uso. Sem senha, envia o convite com o
  // código para a pessoa criar a dela.
  const mestre = createClient(url, chaveSecreta(), SEM_SESSAO);
  const { data, error } = senha == null
    ? await mestre.auth.admin.inviteUserByEmail(email)
    : await mestre.auth.admin.createUser({ email, password: senha, email_confirm: true });
  if (error) {
    console.error('criar conta', error.code, error.message);
    const falhaNoEnvio = senha == null && !(error.status < 500);
    return responder({ code: falhaNoEnvio ? 'convite_nao_enviado' : error.code ?? 'erro_ao_criar' }, 400);
  }

  // O gatilho do banco já criou o registro em public.usuario, como visualizador.
  const { data: linhas, error: erroDados } = await chamador
    .from('usuario')
    .update({ nm_usuario: nome, perfil_usuario: perfil })
    .eq('id_usuario', data.user.id)
    .select('id_usuario');
  if (erroDados || !linhas?.length) {
    console.error('usuario', erroDados?.code, erroDados?.message);
    // Desfaz, para não sobrar uma conta com nome e perfil errados.
    const { error: erroDesfazer } = await mestre.auth.admin.deleteUser(data.user.id);
    if (erroDesfazer) console.error('deleteUser', erroDesfazer.code, erroDesfazer.message);
    return responder({ code: 'erro_ao_criar' }, 500);
  }
  return responder({ id_usuario: data.user.id }, 201);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return responder({ code: 'metodo_invalido' }, 405);
  try {
    return await criarUsuario(req);
  } catch (e) {
    console.error(e);
    return responder({ code: 'erro_ao_criar' }, 500);
  }
});

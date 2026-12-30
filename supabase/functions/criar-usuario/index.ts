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
const PERFIS = ['administrador', 'visualizador'];
const SEM_SESSAO = { auth: { persistSession: false, autoRefreshToken: false } };

const responder = (corpo, status = 200) => Response.json(corpo, { status, headers: CORS });

function chaveSecreta() {
  const chaves = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
  return chaves.default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
}

async function criarUsuario(req) {
  const url = Deno.env.get('SUPABASE_URL');

  // Age com a sessão de quem chamou: o banco confirma a senha, o código do
  // e-mail e o perfil de administrador antes de qualquer coisa ser criada.
  const chamador = createClient(url, req.headers.get('apikey') ?? '', {
    ...SEM_SESSAO,
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: admin, error: erroPerfil } = await chamador.rpc('eh_administrador');
  if (erroPerfil || admin !== true) return responder({ code: '42501' }, 403);

  const corpo = await req.json().catch(() => null);
  const nome = String(corpo?.nm_usuario ?? '').trim();
  const email = String(corpo?.email_usuario ?? '').trim().toLowerCase();
  const perfil = corpo?.perfil_usuario;
  if (!nome || nome.length > 150 || !email || !PERFIS.includes(perfil)) {
    return responder({ code: 'validation_failed' }, 400);
  }

  // Senha aleatória que ninguém conhece: a pessoa cria a dela em "Esqueci a senha".
  const mestre = createClient(url, chaveSecreta(), SEM_SESSAO);
  const { data, error } = await mestre.auth.admin.createUser({
    email,
    password: `${crypto.randomUUID()}-Aa1`,
    email_confirm: true,
  });
  if (error) {
    console.error('createUser', error.code, error.message);
    return responder({ code: error.code ?? 'erro_ao_criar' }, 400);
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

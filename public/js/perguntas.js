import * as db from './db.js';

// O modelo padrão vale para todos os clientes. Cada cliente pode ter perguntas a
// mais e versões próprias das perguntas do modelo, que só valem para ele.

// Identifica a pergunta e suas respostas. A versão de um cliente usa a mesma
// chave da pergunta do modelo que substitui.
export const chave = (l) => l.padrao_id ?? l.id_pergunta;

// As linhas que valem para o cliente: o modelo com as trocas e os acréscimos dele.
export function linhasDoCliente(padrao, cliente) {
  const proprias = new Map(cliente.pergunta.map((l) => [chave(l), l]));
  const doModelo = padrao.map((l) => proprias.get(l.id_pergunta) ?? l);
  const extras = cliente.pergunta.filter((l) => l.padrao_id == null);
  return [...doModelo, ...extras].sort((a, b) => a.ordem - b.ordem || chave(a) - chave(b));
}

// [{ titulo, itens }], na ordem da primeira pergunta de cada seção.
export function agrupar(linhas) {
  const secoes = new Map();
  for (const l of linhas) {
    if (!secoes.has(l.nm_secao)) secoes.set(l.nm_secao, []);
    secoes.get(l.nm_secao).push(l);
  }
  return [...secoes].map(([titulo, itens]) => ({ titulo, itens }));
}

export function montarFormulario(linhas) {
  const ativas = linhas.filter((l) => l.ativa);
  let n = 0;
  const secoes = agrupar(ativas).map(({ titulo, itens }) => ({
    titulo,
    perguntas: itens.map((l) => {
      const regra = l.dispensa_id && ativas.find((x) => chave(x) === l.dispensa_id);
      return {
        n: ++n,
        id: chave(l),
        col: `p${chave(l)}`, // chave em questionario.respostas
        colObs: `p${chave(l)}_obs`,
        extra: l.id_cliente != null && l.padrao_id == null,
        titulo: l.ds_pergunta,
        tipo: l.tipo_pergunta,
        opcoes: l.opcoes,
        nenhum: l.tipo_pergunta === 'multi' ? l.opcao_nenhum : null,
        obs: l.tem_observacao,
        rotuloObs: l.rotulo_observacao,
        dispensa: regra && ((r) => r[`p${l.dispensa_id}`] === l.dispensa_resposta),
        motivo: regra && `Dispensada: “${regra.ds_pergunta}” foi respondida com “${l.dispensa_resposta}”.`,
      };
    }),
  }));
  return { secoes, perguntas: secoes.flatMap((s) => s.perguntas) };
}

// O cliente com as linhas de perguntas que valem para ele, ou null.
export async function carregarCliente(id) {
  const [cliente, padrao] = await Promise.all([db.buscarCliente(id), db.listarModelo()]);
  return cliente && { cliente, padrao, linhas: linhasDoCliente(padrao, cliente) };
}

// Se o tipo da pergunta mudou, a resposta antiga pode ter outro formato.
export function valores(p, r) {
  const v = r[p.col];
  if (v == null || v === '') return [];
  if (p.tipo === 'multi') return Array.isArray(v) ? v : [v];
  return [Array.isArray(v) ? v.join(', ') : v];
}

export const dispensada = (p, r) => Boolean(p.dispensa?.(r));

export const respondida = (p, r) => dispensada(p, r) || valores(p, r).some((v) => v.trim());

export const contar = (perguntas, r) => perguntas.filter((p) => respondida(p, r)).length;

// As 33 perguntas do documento "Mapeamento – Implementação", na ordem original.
// `col` é a coluna em public.questionario; `obs: true` cria o campo de
// observação, salvo em pNN_obs. Um texto em `obs` substitui o rótulo do campo.
// tipo: "opcao" (uma escolha), "multi" (várias) ou "texto" (campo aberto).

const SIM_NAO = ['Sim', 'Não'];
const SIM_NA = ['Sim', 'Não se aplica'];
const DSV_CLIENTE = ['DSV', 'Cliente'];
const CONTAS = ['Conta DSV', 'Conta cliente'];
const TERCEIROS = ['DSV', 'Terceiros', 'Gerenciamento próprio'];

export const SECOES = [
  {
    titulo: 'Cliente e negociação',
    perguntas: [
      { n: 1, col: 'p01_vertical', titulo: 'Qual o vertical do cliente?', tipo: 'opcao', opcoes: ['Automotive', 'Consumer', 'Healthcare', 'Industrial', 'Technology'] },
      { n: 2, col: 'p02_docs_pricing', titulo: 'Time de Pricing compartilhou documentos de negociação/instrução?', tipo: 'opcao', opcoes: SIM_NAO },
      { n: 3, col: 'p03_volumetria_mensal', titulo: 'Volumetria mensal', tipo: 'texto' },
      { n: 4, col: 'p04_gerenciamento_po', titulo: 'Possui gerenciamento de PO?', tipo: 'opcao', opcoes: SIM_NAO, obs: true },
    ],
  },
  {
    titulo: 'Embarque e documentos',
    perguntas: [
      { n: 5, col: 'p05_green_light', titulo: 'Green light para embarque', tipo: 'opcao', opcoes: ['DSV', 'Cliente', 'Origem'], obs: true },
      { n: 6, col: 'p06_agenciamento', titulo: 'Agenciamento', tipo: 'opcao', opcoes: ['DSV', 'Terceiros', 'Ambos'], obs: true },
      { n: 7, col: 'p07_aprovacao_hawb', titulo: 'Aprovação HAWB', tipo: 'opcao', opcoes: DSV_CLIENTE, obs: true },
      { n: 8, col: 'p08_aprovacao_documental', titulo: 'Necessidade de aprovação documental pré-embarque', tipo: 'opcao', opcoes: SIM_NAO, obs: true },
      { n: 9, col: 'p09_envio_pre_alerta', titulo: 'Envio do pré-alerta', tipo: 'opcao', opcoes: DSV_CLIENTE, obs: 'SLA e documentos' },
    ],
  },
  {
    titulo: 'Desembaraço e registro',
    perguntas: [
      { n: 10, col: 'p10_locais_desembaraco', titulo: 'Locais de desembaraço', tipo: 'texto' },
      { n: 11, col: 'p11_dta', titulo: 'DTA', tipo: 'opcao', opcoes: SIM_NA },
      {
        n: 12, col: 'p12_dta_responsavel', titulo: 'DTA – Responsável pelo registro', tipo: 'opcao',
        opcoes: ['DSV', 'Transportadora do cliente', 'Agente de cargas do cliente/Incoterm'], obs: true,
        dispensa: (r) => r.p11_dta === 'Não se aplica',
        motivo: 'Dispensada: a DTA foi marcada como “Não se aplica”.',
      },
      { n: 13, col: 'p13_redestinacao', titulo: 'Redestinação', tipo: 'opcao', opcoes: ['DSV', 'Não se aplica', 'Agente de cargas do cliente/Incoterm'], obs: 'Terminal de redestinação' },
      { n: 14, col: 'p14_sistema_registro', titulo: 'Sistema de registro', tipo: 'opcao', opcoes: ['Goals DSV', 'OSGT', 'Outros'], obs: true },
      { n: 15, col: 'p15_classificacao_fiscal', titulo: 'Classificação fiscal', tipo: 'opcao', opcoes: TERCEIROS, obs: true },
      { n: 16, col: 'p16_catalogo_produtos', titulo: 'Catálogo de produtos', tipo: 'opcao', opcoes: TERCEIROS, obs: true },
    ],
  },
  {
    titulo: 'Pagamentos e tributos',
    perguntas: [
      { n: 17, col: 'p17_solicitacao_numerario', titulo: 'Solicitação de numerário', tipo: 'opcao', opcoes: SIM_NAO, obs: true },
      { n: 18, col: 'p18_credito_aprovado', titulo: 'Crédito aprovado para registro/reembolso', tipo: 'opcao', opcoes: SIM_NA, obs: true },
      { n: 19, col: 'p19_pagamento_afrmm', titulo: 'Pagamento de AFRMM', tipo: 'opcao', opcoes: ['Conta BB DSV', 'Conta BB cliente'], obs: true },
      { n: 20, col: 'p20_impostos_federais', titulo: 'Pagamento de impostos federais + taxa Siscomex', tipo: 'opcao', opcoes: CONTAS, obs: true },
      { n: 21, col: 'p21_icms_pagamento', titulo: 'ICMS – Pagamento', tipo: 'opcao', opcoes: CONTAS, obs: true },
      { n: 22, col: 'p22_beneficios_fiscais', titulo: 'Possui benefícios fiscais?', tipo: 'opcao', opcoes: SIM_NAO, obs: true },
      { n: 23, col: 'p23_regimes_especiais', titulo: 'Possui regimes especiais?', tipo: 'opcao', opcoes: SIM_NAO, obs: true },
    ],
  },
  {
    titulo: 'Anuência e DANFE',
    perguntas: [
      {
        n: 24, col: 'p24_orgaos_anuentes', titulo: 'Órgãos anuentes', tipo: 'multi',
        opcoes: ['ANVISA', 'MAPA', 'ANATEL', 'INMETRO', 'DPPC (Exército)', 'IBAMA', 'PF', 'DECEX', 'Ministério da Defesa', 'ANP'],
        // Opção acrescentada ao documento: sem ela, um cliente sem anuência
        // nunca conseguiria concluir o questionário.
        nenhum: 'Nenhum', obs: true,
      },
      { n: 25, col: 'p25_previsao_debitos', titulo: 'Necessita de envio de previsão de débitos ou autorização para registro?', tipo: 'opcao', opcoes: SIM_NA },
      { n: 26, col: 'p26_danfe_responsavel', titulo: 'DANFE – Responsável pela emissão', tipo: 'opcao', opcoes: ['DSV', 'Cliente', 'Prestadora do cliente'], obs: true },
      { n: 27, col: 'p27_danfe_arquivo', titulo: 'DANFE – Necessidade de desenvolvimento de arquivo?', tipo: 'opcao', opcoes: SIM_NA, obs: true },
    ],
  },
  {
    titulo: 'Armazenagem e transporte',
    perguntas: [
      { n: 28, col: 'p28_pagamento_armazenagem', titulo: 'Pagamento de armazenagem', tipo: 'opcao', opcoes: ['Conta DSV', 'Conta cliente/Faturado'], obs: true },
      { n: 29, col: 'p29_transporte', titulo: 'Transporte', tipo: 'opcao', opcoes: ['DSV / Road', 'Transportadora do cliente'], obs: true },
      { n: 30, col: 'p30_transporte_contatos', titulo: 'Transporte – Contatos para liberação', tipo: 'texto' },
    ],
  },
  {
    titulo: 'Faturamento e relatórios',
    perguntas: [
      { n: 31, col: 'p31_faturamento_corte', titulo: 'Faturamento – Possui data de corte?', tipo: 'opcao', opcoes: SIM_NA, obs: true },
      { n: 32, col: 'p32_faturamento_contatos', titulo: 'Faturamento – Contatos para recebimento', tipo: 'texto' },
      { n: 33, col: 'p33_envio_relatorio', titulo: 'Necessidade de envio de relatório', tipo: 'opcao', opcoes: SIM_NAO, obs: true },
    ],
  },
];

export const PERGUNTAS = SECOES.flatMap((s) => s.perguntas);

export const colObs = (p) => `p${String(p.n).padStart(2, '0')}_obs`;

export const dispensada = (p, r) => Boolean(p.dispensa?.(r));

export function respondida(p, r) {
  if (dispensada(p, r)) return true;
  const v = r[p.col];
  return Array.isArray(v) ? v.length > 0 : Boolean(v && v.trim());
}

export const contar = (perguntas, r) => perguntas.filter((p) => respondida(p, r)).length;

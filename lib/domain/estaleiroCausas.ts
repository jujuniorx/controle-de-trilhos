/**
 * Causas dos dias do estaleiro de soldas (22/12/2026). O dia abaixo da meta precisa de uma causa principal.
 * Ela é lida da observação do dia e das paradas da Produção; quem confere pode trocar. O que foi escolhido à mão
 * fica gravado (EstaleiroMotivoDia); o resto é lido na hora, então corrigir a observação já corrige o relatório.
 */
export const GRUPOS_PERDA = {
  LOGISTICA: { rotulo: 'Logística da usina', cor: '#e0a32e', tinta: '#a8741a' },
  EQUIPAMENTO: { rotulo: 'Schlatter e linha', cor: '#d9644a', tinta: '#c04f36' },
  PROCESSO: { rotulo: 'Processo de solda', cor: '#5b6ee1', tinta: '#4a5bc4' },
  EXTERNO: { rotulo: 'Fatores externos', cor: '#22a38a', tinta: '#1b8470' },
  OUTROS: { rotulo: 'Outras origens', cor: '#8e6bd6', tinta: '#6d4fb0' },
  SEM_CAUSA: { rotulo: 'Causa em apuração', cor: '#98a2b3', tinta: '#5f6b7a' },
} as const;
export type GrupoPerda = keyof typeof GRUPOS_PERDA;

type Tipo = 'PERDA' | 'ATIVIDADE' | 'NORMAL' | 'FOLGA';
interface Causa {
  codigo: string;
  tipo: Tipo;
  rotulo: string;
  /** Uma palavra, para caber embaixo do mês no gráfico. */
  curto?: string;
  grupo?: GrupoPerda;
}

export const CAUSAS_ESTALEIRO = [
  { codigo: 'ESTOQUE', tipo: 'PERDA', grupo: 'LOGISTICA', rotulo: 'Saturação do estoque de TLS', curto: 'estoque' },
  { codigo: 'TRILHEIRO', tipo: 'PERDA', grupo: 'LOGISTICA', rotulo: 'Trilheiros, descarga e desempeno', curto: 'trilheiros' },
  { codigo: 'FALTA_TRILHO', tipo: 'PERDA', grupo: 'LOGISTICA', rotulo: 'Falta de trilho para soldar', curto: 'trilho' },
  { codigo: 'AVARIA', tipo: 'PERDA', grupo: 'EQUIPAMENTO', rotulo: 'Avarias da Schlatter', curto: 'avarias' },
  { codigo: 'ADEQUACAO', tipo: 'PERDA', grupo: 'EQUIPAMENTO', rotulo: 'Adequação da soldadora', curto: 'adequação' },
  { codigo: 'LINHA', tipo: 'PERDA', grupo: 'EQUIPAMENTO', rotulo: 'Escovadora, rolos, pórticos e patim', curto: 'linha' },
  { codigo: 'PROCESSO', tipo: 'PERDA', grupo: 'PROCESSO', rotulo: 'Retrabalho e troca de perfil', curto: 'cortes' },
  { codigo: 'ENERGIA', tipo: 'PERDA', grupo: 'EXTERNO', rotulo: 'Interrupção de energia elétrica', curto: 'energia' },
  { codigo: 'EQUIPE', tipo: 'PERDA', grupo: 'OUTROS', rotulo: 'Equipe reduzida', curto: 'equipe' },
  { codigo: 'OUTRA', tipo: 'PERDA', grupo: 'OUTROS', rotulo: 'Outra causa', curto: 'outras' },
  { codigo: 'SEMANAL', tipo: 'ATIVIDADE', rotulo: 'Manutenção semanal da Schlatter' },
  { codigo: 'PROGRAMADA', tipo: 'ATIVIDADE', rotulo: 'Parada programada para manutenção' },
  { codigo: 'TREINO', tipo: 'ATIVIDADE', rotulo: 'Treinamento da equipe' },
  { codigo: 'CONFRA', tipo: 'ATIVIDADE', rotulo: 'Confraternização ou evento' },
  { codigo: 'REEMPREGO', tipo: 'NORMAL', rotulo: 'Solda de trilho reemprego' },
  { codigo: 'RECUPERA', tipo: 'NORMAL', rotulo: 'Recuperação de TLS' },
  { codigo: 'TESTE', tipo: 'NORMAL', rotulo: 'Solda de teste ou ensaio' },
  { codigo: 'FOLGA', tipo: 'FOLGA', rotulo: 'Folga' },
] as const satisfies readonly Causa[];
export type CausaEstaleiro = (typeof CAUSAS_ESTALEIRO)[number]['codigo'];
export type Manutencao = 'PROGRAMADA' | 'CORRETIVA';

const POR_CODIGO = new Map<string, Causa>(CAUSAS_ESTALEIRO.map((c) => [c.codigo, c]));
export const causa = (codigo: string | null | undefined): Causa | undefined => (codigo ? POR_CODIGO.get(codigo) : undefined);
export const ehCausaEstaleiro = (v: unknown): v is CausaEstaleiro => typeof v === 'string' && POR_CODIGO.has(v);

/** Grupos da lista de escolha, na ordem em que aparecem. */
export const OPCOES_CAUSA: { rotulo: string; itens: readonly Causa[] }[] = [
  ...(['LOGISTICA', 'EQUIPAMENTO', 'PROCESSO', 'EXTERNO', 'OUTROS'] as const).map((g) => ({
    rotulo: GRUPOS_PERDA[g].rotulo,
    itens: (CAUSAS_ESTALEIRO as readonly Causa[]).filter((c) => c.grupo === g),
  })),
  { rotulo: 'Atividades programadas', itens: CAUSAS_ESTALEIRO.filter((c) => c.tipo === 'ATIVIDADE') },
  { rotulo: 'Não é perda', itens: CAUSAS_ESTALEIRO.filter((c) => c.tipo === 'NORMAL' || c.tipo === 'FOLGA') },
];

export interface Parada {
  minutos: number;
  descricao: string | null;
}

const limpar = (s: string | null | undefined) => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const PROGRAMADA = /programad|preventiva|semanal|\bsta\b/;
const LINHA = /escovadora|\brolos?\b|portico|\bpatim\b|boleteira|geismar|linha de producao/;
const FALHA = /manuten|avaria|quebr|defeito|problema|\bpane\b|\bfalha|corretiva|disjuntor|troca d[aeo] (?:escova|faca|rebolo)|trocando/;

/** Da mais específica para a mais genérica: vale a primeira que bater com o texto. */
const REGRAS: [CausaEstaleiro, (t: string) => boolean][] = [
  ['CONFRA', (t) => /confraterniz|\bevento\b/.test(t)],
  ['FOLGA', (t) => /^(?:folga|feriado)/.test(t)],
  // "Sem energia no pórtico" é avaria da linha, não queda de energia da rede.
  ['ENERGIA', (t) => /(?:falta|queda|interrupcao|sem) (?:de |da |na )?energia/.test(t) && !LINHA.test(t)],
  ['TREINO', (t) => /treinament|\bnr ?-?\d|\bcurso\b|integracao/.test(t)],
  // Remontagem ou manutenção de E40, E42, E46 é do trilheiro, não da soldadora.
  ['TRILHEIRO', (t) => /\be-?4[026]\b|trilheiro|desempen|carregamento|descarga/.test(t) && !/estoque|satura/.test(t)],
  ['SEMANAL', (t) => /semanal|preventiva/.test(t)],
  ['PROGRAMADA', (t) => PROGRAMADA.test(t)],
  ['ESTOQUE', (t) => /estoque|satura|remaneja|patio cheio|sem espaco/.test(t)],
  ['LINHA', (t) => LINHA.test(t)],
  ['AVARIA', (t) => /schlat|schalat|soldadora|disjuntor|resfriamento|avaria|\bmanuten/.test(t)],
  ['FALTA_TRILHO', (t) => /(?:falta|aguardando|sem) (?:de )?(?:trilho|barra|material)|acabou as que/.test(t)],
  ['REEMPREGO', (t) => /reemprego/.test(t)],
  ['RECUPERA', (t) => /recupera/.test(t)],
  ['TESTE', (t) => /ensaio|\btestes?\b/.test(t)],
  ['EQUIPE', (t) => /equipe reduzida|falta de (?:equipe|efetivo|pessoal)/.test(t)],
  ['PROCESSO', (t) => /cortes?\b|retrabalho|perfil|corrente baixa|baixa corrente|multiplos erros|facas?\b/.test(t)],
];
const lerTexto = (texto: string | null | undefined): CausaEstaleiro | null => {
  const t = limpar(texto).trim();
  return t ? (REGRAS.find(([, f]) => f(t))?.[0] ?? null) : null;
};

// Rotina de todo dia (reunião, tala, retirada do TLS): não explica perda de produção.
const ROTINA = /reuniao|\bdds\b|tala e acabamento|^retirada do tls|limpeza/;
/** Parada menor que isso não explica o dia. */
const MIN_PARADA = 20;

/** Causa do dia lida dos lançamentos. A observação vale mais; sem causa nela, vale a parada que somou mais tempo. */
export function lerCausa(observacao: string | null | undefined, paradas: readonly Parada[] = []): { motivo: CausaEstaleiro; origem: 'observacao' | 'paradas' } | null {
  const doTexto = lerTexto(observacao);
  // "Produção Ok, com 2 cortes" não prova que o corte foi a causa: confere antes se alguma parada pesou mais.
  if (doTexto && doTexto !== 'PROCESSO') return { motivo: doTexto, origem: 'observacao' };
  const soma = new Map<CausaEstaleiro, number>();
  for (const p of paradas) {
    if (ROTINA.test(limpar(p.descricao))) continue;
    const m = lerTexto(p.descricao);
    if (m && m !== 'FOLGA') soma.set(m, (soma.get(m) ?? 0) + p.minutos);
  }
  const maior = [...soma].sort((a, b) => b[1] - a[1])[0];
  if (maior && maior[1] >= MIN_PARADA) return { motivo: maior[0], origem: 'paradas' };
  return doTexto ? { motivo: doTexto, origem: 'observacao' } : null;
}

/** Se houve manutenção de máquina no dia, mesmo com a meta batida. Falha de máquina pesa mais que a programada. */
export function lerManutencao(observacao: string | null | undefined, paradas: readonly Parada[], motivo: CausaEstaleiro | null): Manutencao | null {
  if (motivo === 'SEMANAL' || motivo === 'PROGRAMADA') return 'PROGRAMADA';
  if (causa(motivo)?.grupo === 'EQUIPAMENTO') return 'CORRETIVA';
  const maquina = (t: string) => FALHA.test(t) && (LINHA.test(t) || /schlat|soldadora|disjuntor|escova|faca|rebolo/.test(t)) && !/perfil/.test(t);
  const longas = paradas.filter((p) => p.minutos >= MIN_PARADA).map((p) => limpar(p.descricao));
  const o = limpar(observacao);
  if (longas.some((t) => maquina(t) && !PROGRAMADA.test(t)) || (maquina(o) && !PROGRAMADA.test(o))) return 'CORRETIVA';
  if (longas.some((t) => /manuten/.test(t) && PROGRAMADA.test(t)) || (/manuten/.test(o) && PROGRAMADA.test(o))) return 'PROGRAMADA';
  return null;
}

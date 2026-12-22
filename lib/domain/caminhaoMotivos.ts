/**
 * Motivo do dia de cada caminhão de solda, lido do lançamento (22/12/2026). Dia com solda é produção; sem solda, vale a
 * observação. O que for escolhido à mão fica gravado (CaminhaoMotivoDia) e vence a leitura.
 */
export const GRUPOS_CAMINHAO = [
  { codigo: 'CIRCULACAO', rotulo: 'Liberação da via', cor: '#e0a32e', tinta: '#a8741a', interna: false },
  { codigo: 'EQUIPAMENTO', rotulo: 'Equipamento', cor: '#d9644a', tinta: '#c04f36', interna: true },
  { codigo: 'CLIMA', rotulo: 'Condições climáticas', cor: '#5b6ee1', tinta: '#4a5bc4', interna: false },
  { codigo: 'TERCEIROS', rotulo: 'Terceiros', cor: '#22a38a', tinta: '#1b8470', interna: false },
  { codigo: 'OUTROS', rotulo: 'Outras causas', cor: '#8e6bd6', tinta: '#6d4fb0', interna: false },
] as const;
export type GrupoCaminhao = (typeof GRUPOS_CAMINHAO)[number]['codigo'];

interface Motivo {
  codigo: string;
  rotulo: string;
  tipo: 'PERDA' | 'ATIVIDADE';
  grupo?: GrupoCaminhao;
}
export const MOTIVOS_CAMINHAO = [
  { codigo: 'FAIXA_NEGADA', rotulo: 'Faixa não concedida pelo CCO', tipo: 'PERDA', grupo: 'CIRCULACAO' },
  { codigo: 'CHUVA', rotulo: 'Chuva', tipo: 'PERDA', grupo: 'CLIMA' },
  { codigo: 'AVARIA', rotulo: 'Avaria do equipamento', tipo: 'PERDA', grupo: 'EQUIPAMENTO' },
  { codigo: 'MANUTENCAO', rotulo: 'Manutenção corretiva', tipo: 'PERDA', grupo: 'EQUIPAMENTO' },
  { codigo: 'TERCEIROS', rotulo: 'Terceiros indisponíveis', tipo: 'PERDA', grupo: 'TERCEIROS' },
  { codigo: 'OUTRO', rotulo: 'Outro motivo', tipo: 'PERDA', grupo: 'OUTROS' },
  { codigo: 'FOLGA', rotulo: 'Folga da equipe', tipo: 'ATIVIDADE' },
  { codigo: 'DESLOCAMENTO', rotulo: 'Deslocamento da equipe', tipo: 'ATIVIDADE' },
  { codigo: 'MANUT_PREVENTIVA', rotulo: 'Manutenção programada', tipo: 'ATIVIDADE' },
  { codigo: 'TREINAMENTO', rotulo: 'Treinamento da equipe', tipo: 'ATIVIDADE' },
  { codigo: 'TESTE', rotulo: 'Testes e ajustes', tipo: 'ATIVIDADE' },
  { codigo: 'SEM_OPERACAO', rotulo: 'Sem operação programada', tipo: 'ATIVIDADE' },
] as const satisfies readonly Motivo[];
export type MotivoCaminhao = (typeof MOTIVOS_CAMINHAO)[number]['codigo'];

export const motivoCaminhao = (c: string | null): Motivo | undefined => MOTIVOS_CAMINHAO.find((m) => m.codigo === c);
export const ehMotivoCaminhao = (v: unknown): v is MotivoCaminhao => typeof v === 'string' && MOTIVOS_CAMINHAO.some((m) => m.codigo === v);

const limpar = (s: string | null) => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const REGRAS: [MotivoCaminhao, RegExp][] = [
  // Deslocamento para a folga, volta dela ou ida para começar a escala: a equipe está na estrada.
  ['DESLOCAMENTO', /^(?:inicia )?(?:deslocamento|retorno)\b.{0,12}\b(?:folga|escala|inicio)/],
  ['TERCEIROS', /retroescav|avaria d[ae] retro|\btmc\b|\bmmd\b|falta (?:de )?equipe/],
  ['FOLGA', /folga|feriado|ferias|natal|ano novo|fim de semana/],
  ['FAIXA_NEGADA', /faixa|sem intervalo|intervalo ?negad|nao (?:liberou|concedeu)|\bcco\b|circula|boletim|fluxo de trens|trem parado/],
  ['CHUVA', /chuva|\bchove|intemp|temporal/],
  // "Deslocamento previsto e manutenção programada futuramente": o dia foi de deslocamento.
  ['DESLOCAMENTO', /^deslocamento:/],
  ['MANUT_PREVENTIVA', /preventiva|manutencao programada|\brevisao/],
  ['AVARIA', /avari|defeit|quebr|gerador|kit rodo|kit ferrov|vazament|pist[ao]|retentor|reparo|conserto|oficina|corretiva/],
  ['MANUTENCAO', /manuten/],
  ['DESLOCAMENTO', /desloc|viagem|transfer|mobiliza|translad|em transito/],
  ['TREINAMENTO', /treinament|\bcurso\b/],
  ['TESTE', /\btestes?\b/],
  ['SEM_OPERACAO', /sem operacao/],
];

/** null = a observação não diz por que não teve solda. */
export function lerMotivoCaminhao(observacao: string | null): MotivoCaminhao | null {
  const t = limpar(observacao);
  return t ? (REGRAS.find(([, r]) => r.test(t))?.[0] ?? null) : null;
}

import { MOTIVOS_GERACAO, type MotivoGeracao } from '@/lib/domain/relatorioGeracao';

/**
 * Motivo do dia de cada equipe da geração, lido do lançamento (22/12/2026): primeiro os números (carregou, cortou),
 * depois a observação. O que for escolhido à mão fica gravado (GeracaoMotivoDia) e vence a leitura.
 */
export const ehMotivoGeracao = (v: unknown): v is MotivoGeracao => typeof v === 'string' && MOTIVOS_GERACAO.some((m) => m.codigo === v);
export const rotuloMotivoGeracao = (c: string) => MOTIVOS_GERACAO.find((m) => m.codigo === c)?.rotulo ?? c;

/** Equipes do relatório. A 3 foi conduzida pelo Bruno até 21/10/2026 e aparece no lançamento com o código BRUNO. */
export const EQUIPES_GERACAO = [
  { codigo: 'ALECIO', nome: 'Equipe 1', lider: 'ALECIO' },
  { codigo: 'REGINALDO', nome: 'Equipe 4', lider: 'REGINALDO' },
  { codigo: 'JEAN', nome: 'Equipe 3', lider: 'BRUNO' },
  // Teve meta só até junho de 2026; a última carga foi em agosto.
  { codigo: 'DONIZETE', nome: 'Equipe 2', lider: null, metaAte: '2026-06', desativada: true, observacao: 'Atuou até agosto' },
] as const;
export const equipeDoLider = (lider: string): string => EQUIPES_GERACAO.find((e) => e.lider === lider)?.codigo ?? lider;
export const nomeEquipeGeracao = (codigo: string): string => EQUIPES_GERACAO.find((e) => e.codigo === codigo)?.nome ?? codigo;

export interface DiaLancadoGeracao {
  corteM: number;
  carregadoM: number;
  viaM: number;
  observacao: string | null;
}

const limpar = (s: string | null) => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const REGRAS: [MotivoGeracao, RegExp][] = [
  ['FOLGA', /^(?:folga|feriado|sabado|domingo)\b/],
  // Deslocamento para ou de volta da folga é deslocamento, não folga.
  ['DESLOCAMENTO', /desloc\w* (?:de |do |da |para |p\/ ?)?(?:a )?(?:retorno|folga|inicio)|inicia desloc|iniciado desloc/],
  ['CURSO', /treinament|\bcurso\b|\bnr ?-?\d/],
  ['CHUVA', /chuv|alagament|temporal/],
  ['PRIORIZACAO', /fluxo de trens|alto fluxo|prioridade|trem\b.{0,20}parado|\bmrs\b|\bvli\b|sem boletim|indisponibilidade de boletim|boletim (?:de servico )?(?:nao|exclu)|excluir boletim|sem faixa|faixa negada/],
  ['AVARIA', /avari|quebr|defeito|\bpane\b|w6[12] nao circulou/],
  ['TRANSPORTE', /carreta nao|atolou|atolad|aguardando nf|sem carreta|falta de (?:carreta|transporte)/],
  ['MOBILIZACAO', /mobiliza|\begp\b/],
  ['EQUIPE', /sem operador|desligamento|equipe (?:reduzida|incompleta)|substituicao d[ea] equipe/],
  ['PROSPECCAO', /prospec|verificacao de trilho/],
  ['DESLOCAMENTO', /desloc/],
  ['FOLGA', /\bfolga\b|\bferiado\b/],
];

/** null = nada no lançamento diz o que houve no dia. */
export function lerMotivoGeracao(d: DiaLancadoGeracao): MotivoGeracao | null {
  const t = limpar(d.observacao);
  // Carregou carreta ou o vagão W62 levou as barras: houve recolhimento, mesmo com chuva ou trem.
  if (d.carregadoM > 0 || /(?:carregamento d[oa]|embarcad\w+|recolhid\w+ pel[oa]) w6[12]/.test(t)) return 'PRODUTIVO';
  const lido = REGRAS.find(([, r]) => r.test(t))?.[0] ?? null;
  // Cortou ou deixou barras na via sem carregar: trabalho feito, ainda sem recolhimento.
  if (d.corteM > 0 || d.viaM > 0 || /\bcortes?\b|barras (?:cortadas|deixadas)|remont/.test(t)) return 'PUXADOS';
  return lido;
}

export interface CargaLancada {
  equipe: string;
  data: string;
  metros: number;
}
/** Diferença máxima aceita entre o medido no campo e na usina para dizer que é a mesma carga. */
const TOLERANCIA = 0.15;

/**
 * Equipe de um recebimento que ainda não foi conferido: a carreta lançada pela geração com metragem parecida, no mesmo
 * dia ou no dia ao lado. Cada carreta serve para um recebimento só. Se duas equipes servem quase igual, não arrisca.
 */
export function identificarEquipes(recebidos: { id: string; data: string; metros: number; equipe: string | null }[], lancadas: CargaLancada[]): Map<string, string> {
  const dia = (d: string) => Date.parse(`${d}T00:00:00Z`) / 86_400_000;
  const dif = (r: { metros: number }, c: CargaLancada) => Math.abs(r.metros - c.metros) / Math.max(1, c.metros);
  const livres = [...lancadas];
  const candidatas = (r: { data: string; metros: number }) => livres.filter((c) => Math.abs(dia(r.data) - dia(c.data)) <= 1 && dif(r, c) <= TOLERANCIA).sort((a, b) => dif(r, a) - dif(r, b));
  const saida = new Map<string, string>();
  // Primeiro os que já têm equipe tiram a sua carreta da lista.
  for (const r of recebidos.filter((x) => x.equipe)) {
    const c = candidatas(r).find((x) => x.equipe === r.equipe);
    if (c) livres.splice(livres.indexOf(c), 1);
  }
  for (const r of recebidos.filter((x) => !x.equipe)) {
    const [a, ...resto] = candidatas(r);
    if (!a || resto.some((b) => b.equipe !== a.equipe && dif(r, b) - dif(r, a) < 0.03)) continue;
    saida.set(r.id, a.equipe);
    livres.splice(livres.indexOf(a), 1);
  }
  return saida;
}

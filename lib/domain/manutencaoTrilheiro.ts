// Manutenção dos trilheiros: regras puras (partes, gravidade, prazo na usina, fila e preventivas). Datas 'AAAA-MM-DD'.

import { ehDiaUtil } from '@/lib/usina/diasUteis';

export const TRILHEIROS_MANUT = ['E40', 'E42', 'E46'] as const;
export type TrilheiroManut = (typeof TRILHEIROS_MANUT)[number];

export const PARTES_TRILHEIRO = [
  { id: 'GERADOR', nome: 'Gerador', sub: 'Partida, bateria, carga' },
  { id: 'LOBSTER', nome: 'Lobster', sub: 'A escavadeira: garra, motor, cabine' },
  { id: 'HIDRAULICA', nome: 'Hidráulica', sub: 'Bomba, mangueiras, cilindros' },
  { id: 'MOTOR', nome: 'Motor', sub: 'Óleo, partida, filtros' },
  { id: 'VAGOES', nome: 'Vagões e rolos', sub: 'Estrutura, rolos, elevador' },
  { id: 'RODEIROS', nome: 'Rodeiros e freios', sub: 'Rodas, freio, engate' },
  { id: 'ELETRICA', nome: 'Elétrica', sub: 'Faróis, cabos, painel' },
  { id: 'OUTRO', nome: 'Outro', sub: 'Escreva na descrição' },
] as const;
export type ParteTrilheiro = (typeof PARTES_TRILHEIRO)[number]['id'];

export function nomeDaParte(id: string): string {
  return PARTES_TRILHEIRO.find((p) => p.id === id)?.nome ?? id;
}

/** O que deu na Lobster (a escavadeira): o operador lança os problemas dela por aqui. Tirado dos grupos de WhatsApp. */
export const ITENS_LOBSTER = [
  { id: 'GARRA', nome: 'Garra', sub: 'Pinos, solda, mangueiras da garra' },
  { id: 'MOTOR', nome: 'Motor e força', sub: 'Perde força, afoga, trava, rotação' },
  { id: 'HIDRAULICA', nome: 'Hidráulica', sub: 'Vazamento, filtros, mangueiras' },
  { id: 'ELETRICA', nome: 'Elétrica', sub: 'Faróis, câmera de ré, bateria, módulo' },
  { id: 'TRAVAMENTO', nome: 'Travamento e berço', sub: 'Correntes, trava no berço' },
  { id: 'MOVIMENTO', nome: 'Movimento', sub: 'Patins, trilhos, lubrificação' },
  { id: 'CABINE', nome: 'Cabine', sub: 'Banco, vidros, tanque, limpeza' },
  { id: 'OUTRO', nome: 'Outro', sub: 'Escreva na descrição' },
] as const;
export type ItemLobster = (typeof ITENS_LOBSTER)[number]['id'];

export function nomeDoItemLobster(id: string | null | undefined): string | null {
  if (!id) return null;
  return ITENS_LOBSTER.find((i) => i.id === id)?.nome ?? id;
}

/** "Gerador" ou "Lobster · Garra". */
export function nomeDoDefeito(parte: string, item?: string | null): string {
  const i = parte === 'LOBSTER' ? nomeDoItemLobster(item) : null;
  return i ? `${nomeDaParte(parte)} · ${i}` : nomeDaParte(parte);
}

export const ehLobster = (d: { parte: string }) => d.parte === 'LOBSTER';

export const GRAVIDADES = [
  { id: 'PAROU', nome: 'Parou o trilheiro', curto: 'Parou' },
  { id: 'RESTRICAO', nome: 'Funciona com restrição', curto: 'Restrição' },
  { id: 'AVISO', nome: 'Só aviso', curto: 'Aviso' },
] as const;
export type Gravidade = (typeof GRAVIDADES)[number]['id'];
export type StatusDefeito = 'ABERTO' | 'ASSUMIDO' | 'CONCLUIDO';

export function rotuloGravidade(g: Gravidade, curto = false): string {
  const item = GRAVIDADES.find((x) => x.id === g);
  return item ? (curto ? item.curto : item.nome) : g;
}

const DIA_MS = 86_400_000;
const paraDia = (s: string) => Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
export const somarDiasIso = (s: string, n: number) => new Date(paraDia(s) + n * DIA_MS).toISOString().slice(0, 10);
export const diferencaDias = (de: string, ate: string) => Math.round((paraDia(ate) - paraDia(de)) / DIA_MS);

/**
 * Dia na usina, contando só dia útil (sábado, domingo e feriado não entram) e o da chegada como dia 1.
 * Em fim de semana ou feriado o número fica o do último dia útil.
 */
export function diaNaUsina(chegada: string, hoje: string, feriados: ReadonlySet<string> = new Set()): number {
  let dia = 0;
  for (let d = chegada; d <= hoje; d = somarDiasIso(d, 1)) if (ehDiaUtil(d, feriados)) dia++;
  return Math.max(1, dia);
}

/** Último dia dentro do prazo: o dia útil de número `prazo` contando da chegada. */
export function saidaPrevistaUtil(chegada: string, prazo: number, feriados: ReadonlySet<string> = new Set()): string {
  let d = chegada;
  let dia = ehDiaUtil(d, feriados) ? 1 : 0;
  while (dia < prazo) {
    d = somarDiasIso(d, 1);
    if (ehDiaUtil(d, feriados)) dia++;
  }
  return d;
}

export type EstadoPrazo = 'OK' | 'PERTO' | 'ESTOUROU';

/** Verde até faltar 2 dias; amarelo no penúltimo e no último dia; vermelho depois do prazo. */
export function estadoDoPrazo(dia: number, prazo: number): EstadoPrazo {
  if (dia > prazo) return 'ESTOUROU';
  if (dia >= prazo - 1) return 'PERTO';
  return 'OK';
}

/** Frase curta do prazo, para o cartão do trilheiro. */
export function fraseDoPrazo(dia: number, prazo: number): string {
  if (dia > prazo) {
    const a = dia - prazo;
    return `Estourou o prazo · ${a} ${a === 1 ? 'dia' : 'dias'} a mais`;
  }
  const faltam = prazo - dia;
  if (faltam === 0) return 'Último dia na usina';
  if (dia === 1) return `Chegou hoje · sai em ${faltam} ${faltam === 1 ? 'dia' : 'dias'}`;
  return `Sai em ${faltam} ${faltam === 1 ? 'dia' : 'dias'}`;
}

const PESO_GRAVIDADE: Record<Gravidade, number> = { PAROU: 0, RESTRICAO: 1, AVISO: 2 };

export interface DefeitoFila {
  trilheiro: string;
  gravidade: Gravidade;
  status: StatusDefeito;
  lancadoEm: Date;
}

/**
 * Fila da manutenção: concluídos por último; antes, a gravidade (parou primeiro), depois o trilheiro há mais tempo
 * na usina e, por fim, o defeito mais antigo.
 */
export function ordenarFila<T extends DefeitoFila>(defeitos: T[], diaPorTrilheiro: Record<string, number | null>): T[] {
  return [...defeitos].sort((a, b) => {
    const fa = a.status === 'CONCLUIDO' ? 1 : 0;
    const fb = b.status === 'CONCLUIDO' ? 1 : 0;
    if (fa !== fb) return fa - fb;
    if (fa === 1) return b.lancadoEm.getTime() - a.lancadoEm.getTime();
    const g = PESO_GRAVIDADE[a.gravidade] - PESO_GRAVIDADE[b.gravidade];
    if (g !== 0) return g;
    const d = (diaPorTrilheiro[b.trilheiro] ?? 0) - (diaPorTrilheiro[a.trilheiro] ?? 0);
    if (d !== 0) return d;
    return a.lancadoEm.getTime() - b.lancadoEm.getTime();
  });
}

export type EstadoPreventiva = 'VENCIDA' | 'NESTA_PASSAGEM' | 'EM_DIA';

export interface SituacaoPreventiva {
  estado: EstadoPreventiva;
  /** Data em que vence (nula para "a cada passagem"). */
  venceEm: string | null;
  texto: string;
}

/**
 * Situação de um plano de preventiva.
 * - intervalo nulo (a cada passagem): na usina e sem registro desde a chegada = nesta passagem.
 * - intervalo em dias: vencida se já passou; nesta passagem se vence até a saída prevista (estando na usina);
 *   nunca feita = vence hoje.
 */
export function situacaoPreventiva(p: {
  intervaloDias: number | null;
  ultima: string | null;
  hoje: string;
  /** Chegada do giro atual, se o trilheiro está na usina. */
  chegada: string | null;
  /** Último dia do prazo na usina (chegada + prazo - 1), se está na usina. */
  saidaPrevista: string | null;
}): SituacaoPreventiva {
  const naUsina = !!p.chegada;
  if (p.intervaloDias == null) {
    const feitaNestaPassagem = !!(p.ultima && p.chegada && p.ultima >= p.chegada);
    if (naUsina && !feitaNestaPassagem) return { estado: 'NESTA_PASSAGEM', venceEm: null, texto: 'Nesta passagem' };
    return { estado: 'EM_DIA', venceEm: null, texto: feitaNestaPassagem ? 'Feita nesta passagem' : 'Na próxima passagem' };
  }
  const venceEm = p.ultima ? somarDiasIso(p.ultima, p.intervaloDias) : p.hoje;
  const atraso = diferencaDias(venceEm, p.hoje);
  if (atraso > 0) return { estado: 'VENCIDA', venceEm, texto: `Vencida há ${atraso} ${atraso === 1 ? 'dia' : 'dias'}` };
  if (atraso === 0) return { estado: naUsina ? 'NESTA_PASSAGEM' : 'VENCIDA', venceEm, texto: p.ultima ? 'Vence hoje' : 'Nunca registrada' };
  if (naUsina && p.saidaPrevista && venceEm <= p.saidaPrevista) return { estado: 'NESTA_PASSAGEM', venceEm, texto: 'Nesta passagem' };
  const faltam = -atraso;
  return { estado: 'EM_DIA', venceEm, texto: `Em ${faltam} ${faltam === 1 ? 'dia' : 'dias'}` };
}

const PESO_PREVENTIVA: Record<EstadoPreventiva, number> = { VENCIDA: 0, NESTA_PASSAGEM: 1, EM_DIA: 2 };
export const pesoPreventiva = (e: EstadoPreventiva) => PESO_PREVENTIVA[e];

/** Regra do plano em texto: "A cada 30 dias" ou "A cada passagem na usina". */
export function regraDoPlano(intervaloDias: number | null): string {
  if (intervaloDias == null) return 'A cada passagem na usina';
  return `A cada ${intervaloDias} ${intervaloDias === 1 ? 'dia' : 'dias'}`;
}

/** "2h 30" a partir de minutos. */
export function formatarMinutos(min: number | null | undefined): string {
  if (min == null) return '—';
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h}h` : `${h}h ${String(m).padStart(2, '0')}`;
}

/** Lê "2h30", "2:30", "1h", "45", "45min" ou "1,5h" como minutos. Vazio = null; inválido = NaN. */
export function lerMinutos(texto: string): number | null {
  const t = texto.trim().toLowerCase().replace(/\s+/g, '');
  if (!t) return null;
  let m = t.match(/^(\d+)(?:h|:)(\d{1,2})(?:min|m)?$/);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  m = t.match(/^(\d+(?:[.,]\d+)?)h$/);
  if (m) return Math.round(Number(m[1].replace(',', '.')) * 60);
  m = t.match(/^(\d+)(?:min|m)?$/);
  if (m) return Number(m[1]);
  return Number.NaN;
}

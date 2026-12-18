// Manutenção dos trilheiros: tempo parado, peças reserva e checklist. Regras puras (sem banco).
import { nomeDoDefeito } from '@/lib/domain/manutencaoTrilheiro';

// ---------- Tempo parado ----------

export interface Intervalo {
  inicio: Date;
  /** null = ainda parado. */
  fim: Date | null;
}

/**
 * Tempo parado em horas corridas dentro da janela [de, ate). Defeitos que pararam ao mesmo tempo
 * contam uma vez só (os intervalos são juntados antes de somar).
 */
export function tempoParado(intervalos: readonly Intervalo[], de: Date, ate: Date, agora: Date = new Date()): number {
  const limite = Math.min(ate.getTime(), agora.getTime());
  const partes = intervalos
    .map((i) => [Math.max(i.inicio.getTime(), de.getTime()), Math.min((i.fim ?? agora).getTime(), limite)] as const)
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);
  let total = 0;
  let atualIni = -1;
  let atualFim = -1;
  for (const [a, b] of partes) {
    if (a > atualFim) {
      if (atualFim > atualIni) total += atualFim - atualIni;
      atualIni = a;
      atualFim = b;
    } else if (b > atualFim) {
      atualFim = b;
    }
  }
  if (atualFim > atualIni) total += atualFim - atualIni;
  return total;
}

/** "2d 4h", "5h 20min", "35 min" ou "—" para zero. */
export function formatarDuracao(ms: number): string {
  const min = Math.round(ms / 60000);
  if (min <= 0) return '—';
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  if (d > 0) return h > 0 ? `${d}d ${h}h` : `${d}d`;
  if (h > 0) return m > 0 ? `${h}h ${String(m).padStart(2, '0')}min` : `${h}h`;
  return `${m} min`;
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** Mês de São Paulo que contém `hoje` ('AAAA-MM-DD'): início e fim como instantes, e o nome do mês. */
export function janelaDoMes(hoje: string): { de: Date; ate: Date; nome: string } {
  const ano = Number(hoje.slice(0, 4));
  const mes = Number(hoje.slice(5, 7));
  const de = new Date(Date.UTC(ano, mes - 1, 1, 3));
  const ate = new Date(Date.UTC(mes === 12 ? ano + 1 : ano, mes === 12 ? 0 : mes, 1, 3));
  return { de, ate, nome: MESES[mes - 1] };
}

// ---------- Peças reserva ----------

export type EstadoReserva = 'ZERADA' | 'ABAIXO' | 'NO_MINIMO' | 'OK';

export function estadoReserva(saldo: number, minimo: number): EstadoReserva {
  if (saldo <= 0 && minimo > 0) return 'ZERADA';
  if (saldo < minimo) return 'ABAIXO';
  if (saldo === minimo && minimo > 0) return 'NO_MINIMO';
  return 'OK';
}

export const TEXTO_RESERVA: Record<EstadoReserva, string> = {
  ZERADA: 'Acabou',
  ABAIXO: 'Abaixo do mínimo',
  NO_MINIMO: 'No mínimo',
  OK: 'Em dia',
};

/** Nome para comparar peça do serviço com a reserva: sem acento, maiúscula ou espaço sobrando. */
export function chaveDePeca(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Peças que, com esta baixa, ficaram abaixo do mínimo (antes estavam no mínimo ou acima). */
export function cruzouOMinimo(antes: number, depois: number, minimo: number): boolean {
  return antes >= minimo && depois < minimo;
}

// ---------- Checklist ----------

export const GRUPOS_CHECKLIST = [
  { id: 'TRILHEIRO', nome: 'Trilheiro' },
  { id: 'LOBSTER', nome: 'Lobster' },
] as const;

export const TIPOS_PERGUNTA = [
  { id: 'OK_PROBLEMA', nome: 'Tudo certo / Tem problema' },
  { id: 'TEXTO', nome: 'Texto' },
  { id: 'NUMERO', nome: 'Número' },
] as const;
export type TipoPergunta = (typeof TIPOS_PERGUNTA)[number]['id'];

/** Resposta como fica gravada no envio (com o texto da pergunta daquele dia). */
export interface RespostaChecklist {
  perguntaId: string;
  texto: string;
  grupo: string;
  tipo: string;
  /** OK_PROBLEMA: 'OK' ou 'PROBLEMA'. TEXTO/NUMERO: o que foi escrito. */
  valor: string;
  detalhe: string | null;
  defeitoId: string | null;
}

export function contarProblemas(respostas: readonly Pick<RespostaChecklist, 'tipo' | 'valor'>[]): number {
  return respostas.filter((r) => r.tipo === 'OK_PROBLEMA' && r.valor === 'PROBLEMA').length;
}

// ---------- Resumo do mês (Administrativo) ----------

export interface DefeitoDoMes {
  gravidade: string;
  parte: string;
  item: string | null;
  status: string;
  lancadoEm: Date;
  assumidoEm: Date | null;
  concluidoEm: Date | null;
}

export interface ResumoDoMes {
  relatados: number;
  relatadosParou: number;
  arrumados: number;
  abertos: number;
  /** Média de quanto o defeito esperou alguém pegar (dos pegos no mês). */
  mediaPegarMs: number | null;
  /** Média de quanto levou do relato até arrumar (dos arrumados no mês). */
  mediaArrumarMs: number | null;
  partes: { nome: string; n: number }[];
  pecas: { nome: string; unidade: string; quantidade: number }[];
}

const dentro = (d: Date | null, de: Date, ate: Date) => !!d && d >= de && d < ate;
const media = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** Números do mês: relatados, arrumados, médias para pegar e para arrumar, partes que mais deram defeito e peças usadas. */
export function resumoDoMes(defeitos: DefeitoDoMes[], pecas: { nome: string; quantidade: number; unidade: string }[], de: Date, ate: Date): ResumoDoMes {
  const relatados = defeitos.filter((d) => dentro(d.lancadoEm, de, ate));
  const arrumados = defeitos.filter((d) => d.status === 'CONCLUIDO' && dentro(d.concluidoEm, de, ate));
  const pegos = defeitos.filter((d) => dentro(d.assumidoEm, de, ate));
  const partes = new Map<string, number>();
  for (const d of relatados) {
    const nome = nomeDoDefeito(d.parte, d.item);
    partes.set(nome, (partes.get(nome) ?? 0) + 1);
  }
  const somadas = new Map<string, { nome: string; unidade: string; quantidade: number }>();
  for (const p of pecas) {
    const chave = `${chaveDePeca(p.nome)}|${p.unidade}`;
    const atual = somadas.get(chave);
    if (atual) atual.quantidade += p.quantidade;
    else somadas.set(chave, { nome: p.nome.trim(), unidade: p.unidade, quantidade: p.quantidade });
  }
  return {
    relatados: relatados.length,
    relatadosParou: relatados.filter((d) => d.gravidade === 'PAROU').length,
    arrumados: arrumados.length,
    abertos: defeitos.filter((d) => d.status !== 'CONCLUIDO').length,
    mediaPegarMs: media(pegos.map((d) => (d.assumidoEm as Date).getTime() - d.lancadoEm.getTime())),
    mediaArrumarMs: media(arrumados.map((d) => (d.concluidoEm as Date).getTime() - d.lancadoEm.getTime())),
    partes: [...partes.entries()].map(([nome, n]) => ({ nome, n })).sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome)).slice(0, 5),
    pecas: [...somadas.values()].sort((a, b) => b.quantidade - a.quantidade).slice(0, 8),
  };
}

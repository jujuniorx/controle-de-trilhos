/**
 * Soldas por hora do estaleiro, por mês, semana, dia ou hora do dia. Só entram dias de segunda a sexta com solda.
 * Turno: 07h às 17h (sexta até 16h), sem o almoço. Funções puras, sem banco.
 */

export const HORAS_TURNO = [7, 8, 9, 10, 11, 13, 14, 15, 16];

export type Agrupamento = 'mes' | 'semana' | 'dia' | 'hora';

export interface DiaSoldas {
  /** yyyy-mm-dd */
  data: string;
  /** Total do dia. */
  soldas: number;
  /** Soldas em cada hora (chave 7 a 16). null: o dia não tem registro hora a hora. */
  horas: Record<number, number> | null;
}

export interface Barra {
  chave: string;
  rotulo: string;
  porHora: number;
  soldas: number;
  dias: number;
}

export interface Resumo {
  barras: Barra[];
  soldas: number;
  dias: number;
  porHora: number | null;
  /** true: a conta veio do hora a hora, e não do total do dia. */
  usaHoraAHora: boolean;
}

export const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

const diaDaSemana = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();
const curta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

function segundaDaSemana(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** Soldas e horas trabalhadas de um dia, só nas horas escolhidas. */
function doDia(d: DiaSoldas, horas: number[], usaHoraAHora: boolean) {
  const sexta = diaDaSemana(d.data) === 5;
  if (!usaHoraAHora) return { soldas: d.soldas, horas: sexta ? 8 : 9 };
  // Na sexta o turno acaba às 16h: essa hora só conta se teve solda.
  const contadas = horas.filter((h) => !(sexta && h === 16) || (d.horas?.[h] ?? 0) > 0);
  return { soldas: contadas.reduce((t, h) => t + (d.horas?.[h] ?? 0), 0), horas: contadas.length };
}

/**
 * mes 0 = ano todo. Com todas as horas marcadas usa o total do dia (o número oficial);
 * escolhendo horas, ou vendo por hora, só entram os dias que têm o hora a hora.
 */
export function soldasPorHora(lancados: DiaSoldas[], { mes, por, horas }: { mes: number; por: Agrupamento; horas: number[] }): Resumo {
  const usaHoraAHora = por === 'hora' || horas.length < HORAS_TURNO.length;
  const dias = lancados
    .filter((d) => d.soldas > 0 && diaDaSemana(d.data) >= 1 && diaDaSemana(d.data) <= 5)
    .filter((d) => (mes === 0 || Number(d.data.slice(5, 7)) === mes) && (!usaHoraAHora || d.horas))
    .sort((a, b) => a.data.localeCompare(b.data));

  const somar = (lista: DiaSoldas[], escolhidas: number[]) => {
    const partes = lista.map((d) => doDia(d, escolhidas, usaHoraAHora)).filter((p) => p.horas > 0);
    const soldas = partes.reduce((t, p) => t + p.soldas, 0);
    const trabalhadas = partes.reduce((t, p) => t + p.horas, 0);
    return { soldas, dias: partes.length, porHora: trabalhadas ? soldas / trabalhadas : null };
  };

  const barras: Barra[] = [];
  const incluir = (chave: string, rotulo: string, lista: DiaSoldas[], escolhidas: number[]) => {
    const s = somar(lista, escolhidas);
    if (s.porHora !== null) barras.push({ chave, rotulo, porHora: s.porHora, soldas: s.soldas, dias: s.dias });
  };

  if (por === 'hora') {
    for (const h of horas) incluir(String(h), `${String(h).padStart(2, '0')}h`, dias, [h]);
  } else {
    const chaveDe = (iso: string) => (por === 'mes' ? iso.slice(0, 7) : por === 'semana' ? segundaDaSemana(iso) : iso);
    for (const chave of [...new Set(dias.map((d) => chaveDe(d.data)))]) {
      const rotulo = por === 'mes' ? MESES[Number(chave.slice(5, 7)) - 1]! : curta(chave);
      incluir(chave, rotulo, dias.filter((d) => chaveDe(d.data) === chave), horas);
    }
  }
  return { barras, ...somar(dias, horas), usaHoraAHora };
}

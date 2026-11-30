/**
 * Médias da Produção num período: soldas por dia, soldas por hora rodando, TLS e tempo parado por dia,
 * média de soldas em cada hora do turno e o tempo parado por motivo. Funções puras, sem banco.
 */

export interface ParadaMedia {
  minutos: number;
  descricao: string | null;
}

export interface LinhaMedia {
  /** "07:00" */
  hora: string;
  soldas: number;
  paradas: ParadaMedia[];
}

export interface DiaMedia {
  /** yyyy-mm-dd */
  data: string;
  soldas: number;
  /** null: dia sem lançamento da Produção (só o estaleiro antigo). */
  tlsFormados: number | null;
  paradaMin: number | null;
  linhas?: LinhaMedia[];
}

export interface MediasPeriodo {
  /** Dias que entram nas médias (com solda, sem o dia de hoje). */
  diasConsiderados: number;
  /** Dia em andamento que ficou fora das médias (yyyy-mm-dd) ou null. */
  parcial: string | null;
  soldasDia: number | null;
  tlsDia: number | null;
  paradoDiaMin: number | null;
  /** Soldas por hora contando só o tempo sem parada. */
  soldasHoraRodando: number | null;
  porDia: { data: string; soldas: number; parcial: boolean }[];
  /** Média de soldas em cada hora do turno ("07:00", "08:00"...). */
  porHora: { hora: string; media: number; dias: number }[];
  /** Tempo parado somado por motivo, do maior para o menor (até 8). */
  motivos: { motivo: string; minutos: number }[];
}

const MAX_MOTIVOS = 8;

/**
 * Junta motivos escritos de jeitos diferentes: tudo o que é conserto ou troca de peça vira "Manutenção",
 * as reuniões viram "Reunião (DDS)". Quando a descrição tem dois motivos, vale o primeiro.
 */
export function agruparMotivo(descricao: string | null | undefined): string {
  const texto = (descricao ?? '').trim().replace(/\s+/g, ' ');
  if (!texto) return 'Sem motivo';
  const t = texto.toLowerCase();
  if (t.startsWith('reuni')) return 'Reunião (DDS)';
  if (t.startsWith('aguardando trilho')) return 'Aguardando trilho';
  if (t.startsWith('aguardando acabamento')) return 'Aguardando acabamento';
  if (t.startsWith('aguardando prepara')) return 'Aguardando preparação';
  if (t.startsWith('troca de perfil')) return 'Troca de perfil';
  if (/manuten|troca da escova|trocando o patim|troca do patim|escovadora/.test(t)) return 'Manutenção';
  if (t.startsWith('limpeza da schlatter')) return 'Limpeza da Schlatter';
  const primeiro = texto.split(/[;,]/)[0]!.trim();
  return primeiro.charAt(0).toUpperCase() + primeiro.slice(1);
}

const arred = (n: number, casas = 1) => Math.round(n * 10 ** casas) / 10 ** casas;

export function calcularMediasPeriodo(dias: DiaMedia[], hoje: string): MediasPeriodo {
  const comSolda = dias.filter((d) => d.soldas > 0).sort((a, b) => (a.data < b.data ? -1 : 1));
  const considerados = comSolda.filter((d) => d.data !== hoje);
  const parcial = comSolda.some((d) => d.data === hoje) ? hoje : null;
  const media = (lista: number[]) => (lista.length ? arred(lista.reduce((t, v) => t + v, 0) / lista.length) : null);

  const daProducao = considerados.filter((d) => d.tlsFormados !== null);
  const paradoDia = daProducao.filter((d) => d.paradaMin !== null).map((d) => d.paradaMin!);

  // Hora rodando: cada hora tem no máximo 60 min de parada (uma parada longa pode passar da hora em que começou).
  let soldasLinhas = 0;
  let minutosRodando = 0;
  const porHoraMapa = new Map<string, number[]>();
  const motivosMapa = new Map<string, number>();
  for (const d of considerados) {
    for (const l of d.linhas ?? []) {
      const parado = l.paradas.reduce((t, p) => t + Math.max(0, p.minutos), 0);
      soldasLinhas += l.soldas;
      minutosRodando += 60 - Math.min(60, parado);
      porHoraMapa.set(l.hora, [...(porHoraMapa.get(l.hora) ?? []), l.soldas]);
      for (const p of l.paradas) {
        if (p.minutos <= 0) continue;
        const m = agruparMotivo(p.descricao);
        motivosMapa.set(m, (motivosMapa.get(m) ?? 0) + p.minutos);
      }
    }
  }

  return {
    diasConsiderados: considerados.length,
    parcial,
    soldasDia: media(considerados.map((d) => d.soldas)),
    tlsDia: media(daProducao.map((d) => d.tlsFormados!)),
    paradoDiaMin: paradoDia.length ? Math.round(paradoDia.reduce((t, v) => t + v, 0) / paradoDia.length) : null,
    soldasHoraRodando: minutosRodando > 0 ? arred(soldasLinhas / (minutosRodando / 60)) : null,
    porDia: comSolda.map((d) => ({ data: d.data, soldas: d.soldas, parcial: d.data === hoje })),
    porHora: [...porHoraMapa.entries()]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([hora, v]) => ({ hora, media: arred(v.reduce((t, x) => t + x, 0) / v.length), dias: v.length })),
    motivos: [...motivosMapa.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, MAX_MOTIVOS)
      .map(([motivo, minutos]) => ({ motivo, minutos })),
  };
}

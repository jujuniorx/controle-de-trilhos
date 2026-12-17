const FUSO = 'America/Sao_Paulo';

/** "17/12 07:42" no horário de São Paulo. */
export function diaHora(d: Date | null | undefined): string {
  if (!d) return '—';
  const dia = d.toLocaleDateString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit' });
  const hora = d.toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' });
  return `${dia} ${hora}`;
}

/** "17/12" a partir de 'AAAA-MM-DD' ou de uma data. */
export function diaCurto(d: string | Date | null | undefined): string {
  if (!d) return '—';
  if (typeof d === 'string') return `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  return d.toLocaleDateString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit' });
}

/** "hoje 07:42", "ontem 16:10" ou "15/12 08:00". */
export function quandoFoi(d: Date | null | undefined, agora = new Date()): string {
  if (!d) return '—';
  const hoje = agora.toLocaleDateString('en-CA', { timeZone: FUSO });
  const ontem = new Date(agora.getTime() - 86_400_000).toLocaleDateString('en-CA', { timeZone: FUSO });
  const dia = d.toLocaleDateString('en-CA', { timeZone: FUSO });
  const hora = d.toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' });
  if (dia === hoje) return `hoje ${hora}`;
  if (dia === ontem) return `ontem ${hora}`;
  return diaHora(d);
}

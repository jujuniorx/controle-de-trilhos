/**
 * Regras das curvas do ano (acumulado x meta/plano) dos relatórios em imagem.
 * Servem para a curva nunca mentir sobre a data e os rótulos nunca se encostarem.
 */

/** Hoje em São Paulo, AAAA-MM-DD (o servidor roda em UTC). */
export function hojeSaoPaulo(agora: Date = new Date()): string {
  return agora.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
}

/**
 * Até que dia do mês o acumulado vai. Mês passado: o último dia. Mês atual: hoje (o ponto não
 * pode ficar no fim do mês, senão parece que o ano já acabou). Mês futuro: null, não desenha.
 */
export function diaDoPontoNoMes(ano: number, mes: number, hojeISO: string): number | null {
  const [ah, mh, dh] = hojeISO.split('-').map(Number);
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  if (ano < ah || (ano === ah && mes < mh)) return ultimo;
  if (ano === ah && mes === mh) return Math.min(dh, ultimo);
  return null;
}

/** Passo redondo (1, 2, 5, 10…) para dividir o eixo em umas 5 marcas. */
export function passoRedondo(maximo: number): number {
  const bruto = maximo / 5;
  const ordem = 10 ** Math.floor(Math.log10(Math.max(bruto, 1)));
  const f = bruto / ordem;
  const base = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return base * ordem;
}

/** Topo do eixo: cabe o maior valor (real ou meta) com folga, num número redondo. */
export function escalaDoEixo(...valores: number[]): { topo: number; passo: number } {
  const maximo = Math.max(1, ...valores);
  // Umas 6 marcas (518 → de 100 em 100).
  const passo = passoRedondo((maximo * 5) / 6);
  const topo = Math.ceil((maximo * 1.06) / passo) * passo;
  return { topo, passo };
}

export interface Rotulo {
  /** Âncora horizontal do texto e o alinhamento usado no SVG. */
  x: number;
  y: number;
  ancora: 'start' | 'middle' | 'end';
  texto: string;
  tamanho: number;
}

/** Caixa aproximada do texto (Arial: ~0,58 da fonte por caractere). */
function caixa(r: Rotulo) {
  const largura = r.texto.length * r.tamanho * 0.58;
  const x0 = r.ancora === 'start' ? r.x : r.ancora === 'end' ? r.x - largura : r.x - largura / 2;
  return { x0, x1: x0 + largura, y0: r.y - r.tamanho, y1: r.y };
}

/**
 * Afasta na vertical os rótulos que se encostariam (na ordem dada, o primeiro fica onde está e os
 * seguintes descem/sobem o mínimo), sem sair dos limites [yMin, yMax] da área do gráfico.
 */
export function afastarRotulos<R extends Rotulo>(
  rotulos: R[],
  limites: { yMin: number; yMax: number },
  folgaEntre: number | ((novo: R, posto: R) => number) = 6,
): R[] {
  const folgaDe = (a: R, b: R) => (typeof folgaEntre === 'number' ? folgaEntre : folgaEntre(a, b));
  const postos: R[] = [];
  for (const original of rotulos) {
    const r = { ...original };
    for (let tentativa = 0; tentativa < 8; tentativa++) {
      const c = caixa(r);
      const batida = postos.find((p) => {
        const o = caixa(p);
        const folga = folgaDe(r, p);
        return c.x0 < o.x1 + folga && o.x0 < c.x1 + folga && c.y0 < o.y1 + folga && o.y0 < c.y1 + folga;
      });
      if (!batida) break;
      const folga = folgaDe(r, batida);
      const o = caixa(batida);
      // Vai para o lado onde já estava (abaixo se estava mais baixo); se não couber, para o outro.
      const abaixo = o.y1 + folga + r.tamanho;
      const acima = o.y0 - folga;
      const preferirAbaixo = r.y >= batida.y;
      const cabeAbaixo = abaixo <= limites.yMax;
      const cabeAcima = acima - r.tamanho >= limites.yMin;
      r.y = (preferirAbaixo && cabeAbaixo) || !cabeAcima ? Math.min(abaixo, limites.yMax) : acima;
    }
    r.y = Math.max(limites.yMin + r.tamanho, Math.min(limites.yMax, r.y));
    postos.push(r);
  }
  return postos;
}

import { PaginaPdf, larguraTexto, quebrarLinhas } from '@/lib/pdf/simples';

/** Texto com pedaços em negrito (o dia, a equipe) que quebra de linha junto. */
type Fonte = 'normal' | 'negrito';
type Cor = [number, number, number];
export type Trecho = { texto: string; fonte: Fonte };
export type LinhaRica = Trecho[];

const largura = (l: LinhaRica, tam: number) => l.reduce((t, x) => t + larguraTexto(x.texto, tam, x.fonte), 0);

export function quebrarRico(partes: Trecho[], tam: number, maximo: number): LinhaRica[] {
  const linhas: LinhaRica[] = [];
  let atual: LinhaRica = [];
  const palavras = partes.flatMap((p) => p.texto.split(/\s+/).filter(Boolean).flatMap((w) => quebrarLinhas(w, tam, maximo, p.fonte).map((texto) => ({ texto, fonte: p.fonte }))));
  for (const w of palavras) {
    const ultimo = atual[atual.length - 1];
    // O espaço fica com a palavra: junta no trecho da mesma fonte, ou abre um trecho novo.
    const tentativa: LinhaRica = !ultimo
      ? [w]
      : ultimo.fonte === w.fonte
        ? [...atual.slice(0, -1), { texto: `${ultimo.texto} ${w.texto}`, fonte: w.fonte }]
        : [...atual.slice(0, -1), { texto: `${ultimo.texto} `, fonte: ultimo.fonte }, w];
    if (atual.length && largura(tentativa, tam) * 1.02 > maximo) {
      linhas.push(atual);
      atual = [w];
    } else atual = tentativa;
  }
  if (atual.length) linhas.push(atual);
  return linhas;
}

export function escreverRico(p: PaginaPdf, linha: LinhaRica, x: number, y: number, tam: number, cor: Cor, corNegrito: Cor = cor) {
  for (const t of linha) {
    p.texto(t.texto, x, y, tam, t.fonte, t.fonte === 'negrito' ? corNegrito : cor);
    x += larguraTexto(t.texto, tam, t.fonte);
  }
}

/** "Sex 18/12 · texto" (ou "Sex 18 a Dom 20/12 · texto") separado em dia e texto; sem dia, só o texto. */
export function separarDia(linha: string): { dia: string | null; texto: string } {
  const m = /^((?:Dom|Seg|Ter|Qua|Qui|Sex|Sáb) \d{2}(?:\/\d{2})?(?: a (?:Dom|Seg|Ter|Qua|Qui|Sex|Sáb) \d{2}\/\d{2})?) · ([\s\S]*)$/.exec(linha);
  return m ? { dia: m[1]!, texto: m[2]! } : { dia: null, texto: linha };
}

/** A equipe ou a composição do começo ("Equipe 1 (ZPT):", "Equipes 1 e 3:", "W61:") em negrito. */
export function comRotulo(texto: string): Trecho[] {
  const m = /^((?:Equipes? |W\d{2})[^:]{0,60}:)\s*([\s\S]*)$/.exec(texto);
  return m ? [{ texto: m[1]!, fonte: 'negrito' }, { texto: m[2]!, fonte: 'normal' }] : [{ texto, fonte: 'normal' }];
}

/** Observação de uma tabela (trilheiros, caminhão): uma linha por dia, com o dia em negrito na frente. */
export function observacaoDaTabela(obs: string, tam: number, maximo: number): LinhaRica[] {
  return obs.split('\n').flatMap((l) => {
    const { dia, texto } = separarDia(l);
    return quebrarRico(dia ? [{ texto: `${dia}:`, fonte: 'negrito' }, { texto, fonte: 'normal' }] : [{ texto, fonte: 'normal' }], tam, maximo);
  });
}

// Temas do sistema. A escolha fica num cookie (e não em localStorage) para o
// servidor já renderizar o <html data-tema="..."> certo — sem "piscar" de tema e
// sem script inline (o CSP com nonce do middleware.ts bloqueia scripts inline).
//
// Dois temas, no visual da Manutenção (app/visual.css). Sem escolha, ou com um tema antigo guardado
// (azul, pastel, vermelho), vale o Escuro.
export const TEMA_COOKIE = 'ct_tema';

export const TEMAS = ['escuro', 'claro'] as const;
export type Tema = (typeof TEMAS)[number];

export const TEMA_PADRAO: Tema = 'escuro';

export const ROTULOS_TEMA: Record<Tema, string> = {
  claro: 'Claro',
  escuro: 'Escuro',
};

export function temaValido(valor: string | undefined | null): Tema | undefined {
  return (TEMAS as readonly string[]).includes(valor ?? '') ? (valor as Tema) : undefined;
}

/** Cor da barra do sistema e do fundo da abertura do app, por tema. */
export const COR_APP: Record<Tema, string> = {
  claro: '#eef1f4',
  escuro: '#0d1014',
};

/** Pasta dos ícones do app (public/icons). O escuro usa a marca azul, a que já está nos aparelhos. */
export const PASTA_ICONES: Record<Tema, string> = { claro: 'claro', escuro: 'azul' };

export function iconesDoTema(tema: Tema) {
  const pasta = `/icons/${PASTA_ICONES[tema]}`;
  return { favicon: `${pasta}/favicon-48.png`, apple: `${pasta}/apple-touch-icon.png` };
}

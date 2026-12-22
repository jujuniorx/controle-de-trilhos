import type { ReactNode } from 'react';

/** Título grande da tela e a frase do que há para fazer. */
export function CabecalhoTela({ sobre, titulo, frase, children }: { sobre?: string; titulo: string; frase?: ReactNode; children?: ReactNode }) {
  return (
    <div className="cabecalho-tela">
      <div className="min-w-0">
        {sobre && <p className="cabecalho-tela-sobre">{sobre}</p>}
        <h1 className="cabecalho-tela-titulo">{titulo}</h1>
        {frase && <p className="cabecalho-tela-frase">{frase}</p>}
      </div>
      {children}
    </div>
  );
}

import type { ReactNode } from 'react';

/** Guarda o que se usa pouco (excluir, exceções) atrás de um "Mais", para não competir com o botão principal. */
export function MaisAcoes({ rotulo = 'Mais', children }: { rotulo?: string; children: ReactNode }) {
  return (
    <details className="mais-acoes">
      <summary>{rotulo}</summary>
      <div className="space-y-2">{children}</div>
    </details>
  );
}

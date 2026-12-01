import type { ReactNode } from 'react';

const CORES = { ok: 'text-ok', warn: 'text-warn', info: 'text-primary', muted: 'text-ink-muted' } as const;

/** Seção da lista da Portaria no mesmo desenho do Pátio: título forte, contagem e uma linha explicando o que fazer. */
export function SecaoLista({ titulo, explicacao, cor, quantidade, children }: { titulo: string; explicacao: string; cor: keyof typeof CORES; quantidade: number; children: ReactNode }) {
  if (quantidade === 0) return null;
  return (
    <section aria-label={titulo} className="space-y-2">
      <div className="space-y-0.5">
        <h2 className={`font-condensed text-xl font-bold uppercase tracking-wide ${CORES[cor]}`}>
          {titulo} <span className="text-ink-muted">({quantidade})</span>
        </h2>
        <p className="text-sm text-ink-muted">{explicacao}</p>
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

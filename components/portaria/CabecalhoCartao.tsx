import type { ReactNode } from 'react';

/** Topo do cartão da Portaria: situação em cima, placa e cidade em linha cheia (não espreme no celular). */
export function CabecalhoCartao({ numero, titulo, cavalo, cidade, semCidade, quem, selos, rodape }: { numero?: string | null; titulo: string; cavalo?: string | null; cidade: string | null; semCidade: string; quem: string; selos: ReactNode; rodape?: string | null }) {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {numero && <span className="badge badge-info">{numero}</span>}
        {selos}
      </div>
      <p className="break-words font-condensed text-2xl font-bold uppercase leading-tight tracking-wide text-ink">{titulo}</p>
      <p className="break-words text-lg font-bold leading-tight text-ink">{cidade ?? <span className="text-warn">{semCidade}</span>}</p>
      {(quem || cavalo) && <p className="break-words text-sm text-ink-muted">{[quem, cavalo ? `Cavalo ${cavalo}` : ''].filter(Boolean).join(' · ')}</p>}
      {rodape && <p className="text-sm text-ink-muted">{rodape}</p>}
    </div>
  );
}

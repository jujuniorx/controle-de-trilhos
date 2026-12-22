/** Topo do cartão da Portaria: placa grande e situação na mesma linha; cidade e motorista embaixo. */
export function CabecalhoCartao({ numero, titulo, cavalo, cidade, semCidade, quem, selo, corSelo, quando, rodape }: { numero?: string | null; titulo: string; cavalo?: string | null; cidade: string | null; semCidade: string; quem: string; selo: string; corSelo: string; quando?: string | null; rodape?: string | null }) {
  return (
    <div className="space-y-1">
      <div className="flex items-start justify-between gap-2">
        <p className="cartao-placa">{titulo}</p>
        <span className={`badge ${corSelo}`}>{selo}</span>
      </div>
      <p className="break-words text-[1.06rem] font-bold leading-tight text-ink">{cidade ?? <span className="text-warn">{semCidade}</span>}</p>
      <p className="break-words text-[.94rem] leading-snug text-ink-muted">{[numero, quem, cavalo ? `Cavalo ${cavalo}` : '', quando, rodape].filter(Boolean).join(' · ')}</p>
    </div>
  );
}

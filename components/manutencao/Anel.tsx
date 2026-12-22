import type { EstadoPrazo } from '@/lib/domain/manutencaoTrilheiro';

const COR: Record<EstadoPrazo, string> = { OK: '#2fb878', PERTO: '#f0a531', ESTOUROU: '#e5534b' };

/** Contagem dos dias na usina: o anel enche até o prazo e muda de cor perto e depois dele. */
export function AnelPrazo({ dia, prazo, estado, tamanho = 104 }: { dia: number | null; prazo: number; estado: EstadoPrazo | null; tamanho?: number }) {
  const r = tamanho / 2 - 8;
  const c = 2 * Math.PI * r;
  const cor = estado ? COR[estado] : '#3a4552';
  const parte = dia ? Math.min(dia / prazo, 1) * c : 0;
  return (
    <div className="mt-anel" style={{ width: tamanho, height: tamanho }}>
      <svg width={tamanho} height={tamanho} viewBox={`0 0 ${tamanho} ${tamanho}`} aria-hidden="true">
        <circle cx={tamanho / 2} cy={tamanho / 2} r={r} fill="none" stroke="var(--anel-fundo, #222a33)" strokeWidth="10" />
        {dia ? <circle cx={tamanho / 2} cy={tamanho / 2} r={r} fill="none" stroke={cor} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${parte} ${c}`} /> : null}
      </svg>
      <div className="mt-anel-meio">
        <b style={{ color: cor }}>{dia ?? '–'}</b>
        <span>{dia ? `de ${prazo} dias` : 'fora'}</span>
      </div>
    </div>
  );
}

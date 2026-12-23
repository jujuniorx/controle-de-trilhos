'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

export function BotaoRestaurarItem({ restaurar }: { restaurar: () => Promise<{ ok: boolean; erro?: string }> }) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  return (
    <div className="flex flex-none flex-col items-end gap-1">
      <button
        type="button"
        className="btn btn-primary btn-sm"
        disabled={pendente}
        onClick={() => {
          setErro(null);
          iniciar(async () => {
            const r = await restaurar();
            if (r.ok) router.refresh();
            else setErro(r.erro ?? 'Não foi possível restaurar.');
          });
        }}
      >
        {pendente ? 'Restaurando…' : 'Restaurar'}
      </button>
      {erro && (
        <p role="alert" className="max-w-xs text-right text-xs text-bad">
          {erro}
        </p>
      )}
    </div>
  );
}

'use client';

import { useEffect, useState, type ReactNode } from 'react';

/** Mostra uma parada por vez: as outras aparecem ao tocar em "Teve outra parada" (ou se já houver algo guardado). */
export function ParadasDaHora({ data, hora, salvas, maximo, children }: { data: string; hora: string; salvas: number; maximo: number; children: ReactNode }) {
  const [mostrar, setMostrar] = useState(Math.max(1, salvas));

  useEffect(() => {
    // Parada digitada e ainda não enviada (guardada no aparelho): a linha dela volta a aparecer.
    try {
      for (let n = maximo; n > 1; n--) {
        const v = JSON.parse(localStorage.getItem(`producao-parada-${data}-${hora}-${n}`) ?? 'null') as { inicio?: string; fim?: string } | null;
        if (v?.inicio || v?.fim) {
          setMostrar((m) => Math.max(m, n));
          break;
        }
      }
    } catch {
      /* sem armazenamento: segue com o que veio do servidor */
    }
  }, [data, hora, maximo]);

  return (
    <div className="paradas-hora" data-mostrar={mostrar}>
      {children}
      {mostrar < maximo && (
        <button type="button" className="btn btn-ghost mt-2 h-11 w-full" onClick={() => setMostrar((m) => m + 1)}>
          Teve outra parada
        </button>
      )}
    </div>
  );
}

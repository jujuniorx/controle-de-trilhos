'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { avisarPortaria } from '@/components/portaria/AbasPortaria';
import { marcarDescarregadoAction } from '@/app/patio/(protegido)/recebimentos/actions';

/** Pátio: descarregou. Caminhão comum libera a saída e mede depois; carga e descarga espera o carregamento. */
export function DescarregadoBotao({ id, cargaDescarga = false }: { id: string; cargaDescarga?: boolean }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState('');
  return (
    <div className="space-y-1">
      <button
        type="button"
        className="btn btn-primary h-12 w-full"
        disabled={pendente}
        onClick={() =>
          iniciar(async () => {
            setErro('');
            try {
              const r = await marcarDescarregadoAction(id);
              if (!r.ok) setErro(r.erro ?? 'Não foi possível concluir.');
              else {
                avisarPortaria({ texto: cargaDescarga ? 'Descarga confirmada. O caminhão está em Carregar.' : 'Descarga confirmada. A carga está em Medir.' });
                router.refresh();
              }
            } catch {
              setErro('Sem conexão. Tente de novo quando houver internet.');
            }
          })
        }
      >
        {pendente ? 'Aguarde...' : 'Confirmar descarga'}
      </button>
      <p className="text-sm text-ink-muted">{cargaDescarga ? 'Em seguida, o caminhão aguarda o carregamento.' : 'A Portaria é avisada de que o caminhão pode sair. A medição fica para depois.'}</p>
      {erro && <p role="alert" className="text-sm text-bad">{erro}</p>}
    </div>
  );
}

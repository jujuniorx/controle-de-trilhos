'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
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
              else router.refresh();
            } catch {
              setErro('Sem conexão. Tente de novo quando houver internet.');
            }
          })
        }
      >
        {pendente ? 'Aguarde...' : 'Já descarreguei'}
      </button>
      <p className="text-sm text-ink-muted">{cargaDescarga ? 'Depois ele fica esperando o carregamento.' : 'A Portaria é avisada que ele pode sair. Você mede depois.'}</p>
      {erro && <p role="alert" className="text-sm text-bad">{erro}</p>}
    </div>
  );
}

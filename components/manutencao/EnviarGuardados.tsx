'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { EVENTO_FILA, enviarGuardados, relatosGuardados } from './filaOffline';

const TELAS_SEM_SINAL = ['/manutencao/relatar'];
const CHAVE_AQUECIDO = 'manut-offline-aquecido-em';

/**
 * Faixa no topo da Manutenção: mostra os relatos guardados no celular (sem sinal) e envia sozinha
 * quando o sinal volta. Também pede ao service worker que guarde a tela de relatar para abrir sem sinal.
 */
export function EnviarGuardados() {
  const router = useRouter();
  const [qtd, setQtd] = useState(0);
  const [msg, setMsg] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const contar = useCallback(async () => setQtd((await relatosGuardados()).length), []);

  const enviar = useCallback(async () => {
    if (!navigator.onLine) return;
    setOcupado(true);
    const r = await enviarGuardados();
    setOcupado(false);
    setQtd(r.restam);
    if (r.enviados || r.recusados) {
      setMsg(
        [
          r.enviados ? `${r.enviados} ${r.enviados === 1 ? 'relato guardado foi enviado' : 'relatos guardados foram enviados'}.` : '',
          r.recusados ? `${r.recusados} não ${r.recusados === 1 ? 'foi aceito' : 'foram aceitos'}, relate de novo. ${r.motivos.join(' ')}` : '',
        ]
          .filter(Boolean)
          .join(' '),
      );
      router.refresh();
    }
  }, [router]);

  useEffect(() => {
    void contar().then(() => void enviar());
    const aoMudar = () => void contar();
    const aoVoltar = () => void enviar();
    window.addEventListener(EVENTO_FILA, aoMudar);
    window.addEventListener('online', aoVoltar);
    // Guarda a tela de relatar no celular (no máximo a cada 30 min), para abrir sem sinal.
    (async () => {
      try {
        if (!('serviceWorker' in navigator) || !navigator.onLine) return;
        if (Date.now() - Number(localStorage.getItem(CHAVE_AQUECIDO) ?? 0) < 30 * 60 * 1000) return;
        const reg = await navigator.serviceWorker.ready;
        reg.active?.postMessage({ tipo: 'aquecer-manutencao', urls: TELAS_SEM_SINAL });
        localStorage.setItem(CHAVE_AQUECIDO, String(Date.now()));
      } catch {
        // Sem service worker: a Manutenção continua funcionando com sinal.
      }
    })();
    return () => {
      window.removeEventListener(EVENTO_FILA, aoMudar);
      window.removeEventListener('online', aoVoltar);
    };
  }, [contar, enviar]);

  if (!qtd && !msg) return null;
  return (
    <div className={`mt-faixa ${qtd ? 'mt-faixa--guardado' : 'mt-faixa--ok'}`} role="status">
      <span>
        {qtd
          ? `${qtd} ${qtd === 1 ? 'relato guardado' : 'relatos guardados'} no celular. ${ocupado ? 'Enviando...' : 'Vai ser enviado quando o sinal voltar.'}`
          : msg}
      </span>
      {qtd > 0 && !ocupado && (
        <button type="button" className="mt-btn mt-btn--sec mt-btn--pequeno" onClick={() => void enviar()}>
          Enviar agora
        </button>
      )}
      {!qtd && msg && (
        <button type="button" className="mt-btn mt-btn--sec mt-btn--pequeno" onClick={() => setMsg('')}>
          Ok
        </button>
      )}
    </div>
  );
}

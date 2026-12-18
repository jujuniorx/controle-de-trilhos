'use client';

import { sairManutencaoAction } from '@/app/manutencao/(protegido)/actions';

/** Sair da conta: também apaga do celular a tela de relatar guardada para uso sem sinal. */
export function SairManutencao() {
  return (
    <form
      action={sairManutencaoAction}
      className="mt-sair"
      onSubmit={() => {
        try {
          navigator.serviceWorker?.controller?.postMessage({ tipo: 'limpar-manutencao' });
          localStorage.removeItem('manut-offline-aquecido-em');
        } catch {
          // Sem service worker: nada guardado.
        }
      }}
    >
      <button type="submit">Sair</button>
    </form>
  );
}

'use client';

import { BotaoSegurar } from '@/components/BotaoSegurar';
import { useRef, useTransition } from 'react';

/**
 * Apaga um registro da usina segurando o botão.
 * O formulário envia os campos ocultos (id ou trilheiro) para a ação do servidor.
 */
export function BotaoApagarRegistro({
  acao,
  campos,
  rotulo = 'Apagar',
  classe,
}: {
  acao: (formData: FormData) => Promise<void>;
  campos: Record<string, string>;
  rotulo?: string;
  classe?: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [ocupado, iniciar] = useTransition();

  return (
    <form ref={formRef} className="inline">
      {Object.entries(campos).map(([nome, valor]) => (
        <input key={nome} type="hidden" name={nome} value={valor} />
      ))}
      <BotaoSegurar
        className={classe}
        disabled={ocupado}
        onConfirmar={() => iniciar(() => { void acao(new FormData(formRef.current ?? undefined)); })}
      >
        {ocupado ? 'Apagando...' : `Segure para ${rotulo.toLowerCase()}`}
      </BotaoSegurar>
    </form>
  );
}

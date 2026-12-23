'use client';

import { BotaoSegurar } from '@/components/BotaoSegurar';
import { useState, useTransition } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { excluirMovimentacaoAction } from '@/app/admin/(protegido)/actions-excluir';

/**
 * Excluir uma movimentação (vai para a Lixeira, restaurável por qualquer admin), com motivo obrigatório.
 * Disponível para qualquer admin.
 */
export function BotaoExcluirMovimentacao({ id, rotulo, aposExcluir }: { id: string; rotulo: string; /** Para onde ir depois de excluir (na tela de detalhe, a lista). */ aposExcluir?: string }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const [pendente, iniciar] = useTransition();

  const falta = motivo.trim().length < 10;
  // A linha (computador) ou o cartão (celular) da movimentação, o que estiver visível: é ele que vira poeira.
  const linha = () => Array.from(document.querySelectorAll<HTMLElement>(`[data-mov-id="${id}"]`)).find((el) => el.offsetParent !== null) ?? null;

  return (
    <>
      <button type="button" className="btn btn-sm border border-bad/40 bg-transparent text-bad" onClick={() => setAberto(true)}>
        Excluir
      </button>
      {aberto &&
        createPortal(
          <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
            <div role="dialog" aria-modal="true" aria-label={`Excluir ${rotulo}`} className="card w-full max-w-md space-y-3 p-5 text-left text-sm">
              <p className="text-ink">
                <b>{rotulo}</b> sai da lista e vai para a Lixeira. Qualquer admin pode restaurar pela Lixeira.
              </p>
              <label className="block">
                <span className="mb-1 block font-semibold text-ink">Motivo *</span>
                <textarea className="w-full" rows={3} autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} disabled={pendente} />
              </label>
              {falta && <p className="text-ink-muted">Escreva o motivo (mínimo 10 letras) para liberar o Excluir.</p>}
              {erro && (
                <p role="alert" className="text-bad">
                  {erro}
                </p>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" className="btn btn-ghost btn-sm" disabled={pendente} onClick={() => setAberto(false)}>
                  Cancelar
                </button>
                <BotaoSegurar
                  className="btn btn-sm border border-bad/40 !text-bad"
                  alvo={linha}
                  disabled={pendente || falta}
                  onConfirmar={() =>
                    iniciar(async () => {
                      setErro('');
                      try {
                        const r = await excluirMovimentacaoAction(id, motivo);
                        if (!r.ok) setErro(r.erro ?? 'Não foi possível excluir.');
                        else if (aposExcluir) router.push(aposExcluir);
                        else router.refresh();
                      } catch {
                        setErro('Sem conexão. Tente de novo.');
                      }
                    })
                  } />
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

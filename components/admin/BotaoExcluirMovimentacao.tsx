'use client';

import { BotaoSegurar } from '@/components/BotaoSegurar';
import { useState, useTransition } from 'react';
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

  if (!aberto) {
    return (
      <button type="button" className="btn btn-sm border border-bad/40 bg-transparent text-bad" onClick={() => setAberto(true)}>
        Excluir
      </button>
    );
  }
  return (
    <div className="flex w-full flex-col gap-2 rounded-lg border border-bad/40 bg-bad/10 p-3 text-sm">
      <p className="text-ink">
        <b>{rotulo}</b> sai da lista e vai para a Lixeira. Qualquer admin pode restaurar pela Lixeira.
      </p>
      <label className="block">
        <span className="mb-1 block font-semibold text-ink">Motivo *</span>
        <textarea className="w-full" rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} disabled={pendente} />
      </label>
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
          disabled={pendente || motivo.trim().length < 10}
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
          }
        >
          {pendente ? 'Excluindo...' : 'Segure para excluir'}
        </BotaoSegurar>
      </div>
    </div>
  );
}

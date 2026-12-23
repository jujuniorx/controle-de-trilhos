'use client';

import { useActionState, useState } from 'react';
import { criarChecklistAction, renomearChecklistAction, type ResultadoPergunta } from '@/app/admin/(protegido)/manutencao/actions';

/** Nome do checklist. Sem `checklist`, cria um novo e abre as perguntas. */
export function FormNomeChecklist({ checklist }: { checklist?: { id: string; nome: string } }) {
  const [estado, acao, enviando] = useActionState<ResultadoPergunta | null, FormData>(checklist ? renomearChecklistAction : criarChecklistAction, null);
  const [nome, setNome] = useState(checklist?.nome ?? '');
  return (
    <form action={acao} className="space-y-3">
      <input type="hidden" name="id" value={checklist?.id ?? ''} />
      <div className="field">
        <label htmlFor="ck-nome">Nome do checklist</label>
        <input id="ck-nome" name="nome" required maxLength={60} value={nome} onChange={(e) => setNome(e.target.value)} className="h-11" placeholder="Ex.: Antes de sair da usina" />
      </div>
      {estado?.erro && (
        <p role="alert" className="text-sm text-bad">
          {estado.erro}
        </p>
      )}
      {estado?.ok && <p className="text-sm text-ok">{estado.mensagem}</p>}
      <button type="submit" className="btn btn-primary h-11" disabled={enviando}>
        {enviando ? 'Salvando...' : checklist ? 'Salvar nome' : 'Criar e escrever as perguntas'}
      </button>
    </form>
  );
}

'use client';

import { useActionState } from 'react';
import { lancarVendaDiretaAction, type ResultadoVendaDireta } from './actions';

interface Props {
  turmas: readonly { codigo: string; nome: string }[];
  hoje: string;
}

export function FormularioVendaDireta({ turmas, hoje }: Props) {
  const [estado, acao, pendente] = useActionState<ResultadoVendaDireta | undefined, FormData>(
    lancarVendaDiretaAction,
    undefined,
  );

  return (
    <form action={acao}>
      <label>
        Data
        <input type="date" name="data" defaultValue={hoje} required />
      </label>
      <label>
        Equipe
        <select name="turma" required defaultValue="">
          <option value="" disabled>Escolha</option>
          {turmas.map((t) => <option key={t.codigo} value={t.codigo}>{t.nome}</option>)}
        </select>
      </label>
      <label>
        Metros
        <input name="metros" inputMode="decimal" required />
      </label>
      <label>
        Observação
        <input name="observacao" placeholder="Ex.: ficou no trecho Guimer" />
      </label>
      <button type="submit" disabled={pendente}>Lançar</button>
      {estado?.erro ? <p role="alert">{estado.erro}</p> : null}
      {estado?.ok ? <p>Lançado.</p> : null}
    </form>
  );
}

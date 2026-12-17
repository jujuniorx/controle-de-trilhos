'use client';

import { useActionState } from 'react';
import { concluirDefeitoAction, type ResultadoManut } from '@/app/manutencao/(protegido)/actions';

/** Registro do serviço: o que foi feito, peças, tempo e quem fez. Concluir avisa a equipe do trilheiro. */
export function ConcluirDefeito({ id, nome, assumidoPor }: { id: string; nome: string; assumidoPor: string | null }) {
  const [estado, acao, enviando] = useActionState<ResultadoManut | null, FormData>(concluirDefeitoAction, null);
  const quem = assumidoPor && assumidoPor !== nome ? `${assumidoPor}, ${nome}` : nome;
  return (
    <details className="mt-card mt-abrir" open={!!assumidoPor}>
      <summary>
        <span className="mt-h2">Registrar o serviço e concluir</span>
      </summary>
      <form action={acao} className="mt-form">
        <input type="hidden" name="id" value={id} />
        <div className="mt-campo">
          <label htmlFor="servico">O que foi feito</label>
          <textarea id="servico" name="servico" required minLength={3} maxLength={1000} placeholder="Ex.: troca do pistão e regulagem. Teste de partida ok." />
        </div>
        <div className="mt-linha-campos">
          <div className="mt-campo">
            <label htmlFor="pecas">Peças trocadas</label>
            <input id="pecas" name="pecas" maxLength={300} placeholder="Ex.: pistão, 1 un" />
          </div>
          <div className="mt-campo">
            <label htmlFor="tempo">Tempo do serviço</label>
            <input id="tempo" name="tempo" maxLength={20} placeholder="Ex.: 2h30" inputMode="text" />
          </div>
        </div>
        <div className="mt-campo">
          <label htmlFor="feitoPor">Quem fez</label>
          <input id="feitoPor" name="feitoPor" required maxLength={120} defaultValue={quem} />
        </div>
        {estado?.erro && (
          <p role="alert" className="mt-erro">
            {estado.erro}
          </p>
        )}
        {estado?.ok && <p className="mt-ok">{estado.mensagem}</p>}
        <button type="submit" className="mt-btn mt-btn--cheio" disabled={enviando}>
          {enviando ? 'Salvando...' : 'Concluir defeito'}
        </button>
      </form>
    </details>
  );
}

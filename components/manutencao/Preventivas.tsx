'use client';

import { useActionState, useState } from 'react';
import { criarPlanoAction, registrarPreventivaAction, type ResultadoManut } from '@/app/manutencao/(protegido)/actions';

/** Marca uma preventiva como feita (data, quem fez, tempo, observação). */
export function RegistrarFeita({ planoId, hoje, nome }: { planoId: string; hoje: string; nome: string }) {
  const [estado, acao, enviando] = useActionState<ResultadoManut | null, FormData>(registrarPreventivaAction, null);
  return (
    <details className="mt-abrir">
      <summary className="mt-btn mt-btn--sec mt-btn--pequeno">Registrar feita</summary>
      <form action={acao} className="mt-form" key={estado?.quando ?? 0}>
        <input type="hidden" name="planoId" value={planoId} />
        <div className="mt-linha-campos">
          <div className="mt-campo">
            <label htmlFor={`data-${planoId}`}>Data</label>
            <input id={`data-${planoId}`} name="data" type="date" required defaultValue={hoje} max={hoje} />
          </div>
          <div className="mt-campo">
            <label htmlFor={`tempo-${planoId}`}>Tempo</label>
            <input id={`tempo-${planoId}`} name="tempo" maxLength={20} placeholder="Ex.: 1h40" />
          </div>
        </div>
        <div className="mt-campo">
          <label htmlFor={`quem-${planoId}`}>Quem fez</label>
          <input id={`quem-${planoId}`} name="feitoPor" required maxLength={120} defaultValue={nome} />
        </div>
        <div className="mt-campo">
          <label htmlFor={`obs-${planoId}`}>Observação, se houver</label>
          <input id={`obs-${planoId}`} name="observacao" maxLength={500} />
        </div>
        {estado?.erro && <p className="mt-erro">{estado.erro}</p>}
        {estado?.ok && <p className="mt-ok">{estado.mensagem}</p>}
        <button type="submit" className="mt-btn" disabled={enviando}>
          {enviando ? 'Salvando...' : 'Salvar'}
        </button>
      </form>
    </details>
  );
}

/** Cadastra uma preventiva do trilheiro: de tantos em tantos dias, ou a cada passagem na usina. */
export function NovoPlano({ trilheiro }: { trilheiro: string }) {
  const [estado, acao, enviando] = useActionState<ResultadoManut | null, FormData>(criarPlanoAction, null);
  const [modo, setModo] = useState<'DIAS' | 'PASSAGEM'>('DIAS');
  return (
    <details className="mt-card mt-abrir">
      <summary>
        <span className="mt-h2">Cadastrar preventiva</span>
      </summary>
      <form action={acao} className="mt-form" key={estado?.quando ?? 0}>
        <input type="hidden" name="trilheiro" value={trilheiro} />
        <input type="hidden" name="modo" value={modo} />
        <div className="mt-campo">
          <label htmlFor="nome-plano">Preventiva</label>
          <input id="nome-plano" name="nome" required maxLength={80} placeholder="Ex.: troca de óleo do motor" />
        </div>
        <div className="mt-opcoes">
          <button type="button" className="mt-opcao" aria-pressed={modo === 'DIAS'} onClick={() => setModo('DIAS')}>
            <b>Por intervalo de dias</b>
            <span>Ex.: a cada 30 dias</span>
          </button>
          <button type="button" className="mt-opcao" aria-pressed={modo === 'PASSAGEM'} onClick={() => setModo('PASSAGEM')}>
            <b>A cada passagem</b>
            <span>Sempre que o trilheiro vem à usina</span>
          </button>
        </div>
        {modo === 'DIAS' && (
          <div className="mt-campo">
            <label htmlFor="dias-plano">Intervalo em dias</label>
            <input id="dias-plano" name="dias" type="number" inputMode="numeric" min={1} max={730} required placeholder="30" />
          </div>
        )}
        {estado?.erro && <p className="mt-erro">{estado.erro}</p>}
        {estado?.ok && <p className="mt-ok">{estado.mensagem}</p>}
        <button type="submit" className="mt-btn" disabled={enviando}>
          {enviando ? 'Salvando...' : 'Cadastrar'}
        </button>
      </form>
    </details>
  );
}

'use client';

import { useActionState, useEffect, useRef } from 'react';
import { registrarRetiradaAction } from '@/app/producao/actions';
import type { SerieAmostra } from '@/lib/domain/farolAmostras';

// Diálogo "Amostra retirada": a produção confirma a solda, o perfil e o código de baixo relevo.
// Ao salvar, o farol passa para a próxima amostra da série (+1.000 soldas).

export function RetiradaAmostra(p: {
  serie: SerieAmostra;
  rotulo: string;
  hoje: string;
  contador: number;
  perfilPadrao: string;
  opcoesPerfil: { valor: string; rotulo: string }[];
  destaque: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [estado, enviar, enviando] = useActionState(registrarRetiradaAction, null);

  useEffect(() => {
    if (estado?.ok) ref.current?.close();
  }, [estado]);

  return (
    <>
      <button type="button" className={`farol-botao${p.destaque ? '' : ' secundario'}`} onClick={() => ref.current?.showModal()}>
        Amostra retirada
      </button>
      <dialog ref={ref} className="farol-dialogo" aria-labelledby={`farol-tit-${p.serie}`}>
        {/* Formulário próprio: não pode ficar dentro do formulário do dia. */}
        <form action={enviar} className="space-y-4">
          <input type="hidden" name="serie" value={p.serie} />
          <h3 id={`farol-tit-${p.serie}`} className="text-lg font-bold">Amostra de {p.rotulo} retirada</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="field"><label htmlFor={`fa-data-${p.serie}`}>Data</label><input id={`fa-data-${p.serie}`} name="data" type="date" defaultValue={p.hoje} required className="h-11" /></div>
            <div className="field"><label htmlFor={`fa-solda-${p.serie}`}>Número da solda</label><input id={`fa-solda-${p.serie}`} name="soldaRetirada" inputMode="numeric" defaultValue={p.contador} key={p.contador} required className="h-11" /></div>
            <div className="field"><label htmlFor={`fa-perfil-${p.serie}`}>Perfil</label>
              <select id={`fa-perfil-${p.serie}`} name="perfil" defaultValue={p.perfilPadrao} className="h-11">
                {p.opcoesPerfil.map((o) => <option key={o.valor} value={o.rotulo}>{o.rotulo}</option>)}
              </select>
            </div>
            <div className="field"><label htmlFor={`fa-dia-${p.serie}`}>Solda do dia, se houver</label><input id={`fa-dia-${p.serie}`} name="soldaDoDia" inputMode="numeric" placeholder="Ex.: 23" className="h-11" /></div>
            <div className="field sm:col-span-2"><label htmlFor={`fa-br-${p.serie}`}>Baixo relevo</label><input id={`fa-br-${p.serie}`} name="baixoRelevo" placeholder="Ex.: P25603005D" maxLength={40} className="h-11 uppercase" /></div>
          </div>
          {estado?.erro && <p role="alert" className="rounded-lg border border-bad/40 bg-bad/10 p-3 text-sm font-semibold text-bad">{estado.erro}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="farol-botao secundario" onClick={() => ref.current?.close()}>Cancelar</button>
            <button type="submit" className="farol-botao" disabled={enviando}>{enviando ? 'Salvando…' : 'Salvar amostra'}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}

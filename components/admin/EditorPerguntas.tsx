'use client';

import { useActionState, useState } from 'react';
import { salvarPerguntaAction, type ResultadoPergunta } from '@/app/admin/(protegido)/manutencao/actions';
import { GRUPOS_CHECKLIST, TIPOS_PERGUNTA } from '@/lib/domain/manutencaoExtras';
import { ITENS_LOBSTER, PARTES_TRILHEIRO } from '@/lib/domain/manutencaoTrilheiro';

export interface PerguntaEditavel {
  id: string;
  texto: string;
  grupo: string;
  tipo: string;
  dica: string | null;
  avisaManutencao: boolean;
  parte: string | null;
  item: string | null;
  obrigatoria: boolean;
}

const VAZIA: PerguntaEditavel = { id: '', texto: '', grupo: 'TRILHEIRO', tipo: 'OK_PROBLEMA', dica: '', avisaManutencao: true, parte: 'OUTRO', item: null, obrigatoria: true };

/** Formulário de uma pergunta do checklist (nova ou editando). */
export function FormPergunta({ pergunta, onFechar, checklistId = 'descarga' }: { pergunta?: PerguntaEditavel; onFechar?: () => void; checklistId?: string }) {
  const p = pergunta ?? VAZIA;
  const [estado, acao, enviando] = useActionState<ResultadoPergunta | null, FormData>(async (a, f) => {
    const r = await salvarPerguntaAction(a, f);
    if (r.ok && pergunta && onFechar) onFechar();
    return r;
  }, null);
  const [tipo, setTipo] = useState(p.tipo);
  const [parte, setParte] = useState(p.parte ?? 'OUTRO');
  const [avisa, setAvisa] = useState(p.avisaManutencao);
  return (
    <form action={acao} className="space-y-3" key={pergunta ? p.id : estado?.quando}>
      <input type="hidden" name="id" value={p.id} />
      <input type="hidden" name="checklistId" value={checklistId} />
      <div className="field">
        <label htmlFor={`texto-${p.id || 'nova'}`}>Pergunta</label>
        <input id={`texto-${p.id || 'nova'}`} name="texto" required maxLength={120} defaultValue={p.texto} className="h-11" placeholder="Ex.: Rodeiros e freios" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="field">
          <label htmlFor={`grupo-${p.id || 'nova'}`}>Sobre</label>
          <select id={`grupo-${p.id || 'nova'}`} name="grupo" defaultValue={p.grupo} className="h-11">
            {GRUPOS_CHECKLIST.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nome}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`tipo-${p.id || 'nova'}`}>Resposta</label>
          <select id={`tipo-${p.id || 'nova'}`} name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className="h-11">
            {TIPOS_PERGUNTA.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor={`dica-${p.id || 'nova'}`}>{tipo === 'OK_PROBLEMA' ? 'Quando tem problema, pedir' : 'Exemplo no campo'}</label>
        <input id={`dica-${p.id || 'nova'}`} name="dica" maxLength={120} defaultValue={p.dica ?? ''} className="h-11" placeholder="Ex.: Qual comporta? Diga o número." />
      </div>
      {tipo === 'OK_PROBLEMA' && (
        <>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="avisaManutencao" checked={avisa} onChange={(e) => setAvisa(e.target.checked)} className="h-5 w-5" />
            Oferecer &ldquo;avisar a manutenção&rdquo;: o problema vira um defeito na fila
          </label>
          {avisa && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="field">
                <label htmlFor={`parte-${p.id || 'nova'}`}>Entra na fila como</label>
                <select id={`parte-${p.id || 'nova'}`} name="parte" value={parte} onChange={(e) => setParte(e.target.value)} className="h-11">
                  {PARTES_TRILHEIRO.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.nome}
                    </option>
                  ))}
                </select>
              </div>
              {parte === 'LOBSTER' && (
                <div className="field">
                  <label htmlFor={`item-${p.id || 'nova'}`}>O que da Lobster</label>
                  <select id={`item-${p.id || 'nova'}`} name="item" defaultValue={p.item ?? 'OUTRO'} className="h-11">
                    {ITENS_LOBSTER.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.nome}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
        </>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="obrigatoria" defaultChecked={p.obrigatoria} className="h-5 w-5" />
        Obrigatória
      </label>
      {estado?.erro && (
        <p role="alert" className="text-sm text-bad">
          {estado.erro}
        </p>
      )}
      {estado?.ok && !pergunta && <p className="text-sm text-ok">{estado.mensagem}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary h-11" disabled={enviando}>
          {enviando ? 'Salvando...' : pergunta ? 'Salvar' : 'Adicionar pergunta'}
        </button>
        {onFechar && (
          <button type="button" className="btn h-11" onClick={onFechar}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}

/** Uma linha da lista: mostra a pergunta e abre o formulário para editar. */
export function LinhaPergunta({ pergunta, resumo, children, checklistId }: { pergunta: PerguntaEditavel; resumo: string; children: React.ReactNode; checklistId?: string }) {
  const [editando, setEditando] = useState(false);
  return (
    <li className="space-y-3 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`badge ${pergunta.grupo === 'LOBSTER' ? '' : 'badge-ok'} !text-xs`}>{pergunta.grupo === 'LOBSTER' ? 'Lobster' : 'Trilheiro'}</span>
        <span className="min-w-0 basis-full sm:flex-1 sm:basis-0">
          <b>{pergunta.texto}</b>
          <span className="block text-xs text-ink-muted">{resumo}</span>
        </span>
        {/* No celular os botões ficam numa fileira própria, para a pergunta usar a largura toda. */}
        <span className="grid w-full grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1.5fr)] gap-1 sm:flex sm:w-auto [&_.btn]:w-full max-sm:[&_.btn]:min-w-0 max-sm:[&_.btn]:px-2">
          {children}
          <button type="button" className="btn h-10" onClick={() => setEditando((v) => !v)} aria-expanded={editando}>
            Editar
          </button>
        </span>
      </div>
      {editando && <FormPergunta checklistId={checklistId} pergunta={pergunta} onFechar={() => setEditando(false)} />}
    </li>
  );
}

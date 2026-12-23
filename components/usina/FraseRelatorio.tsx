'use client';

import { createContext, useContext, useState, useTransition } from 'react';
import { IconeCheck } from '@/components/icones/Icones';
import { fraseDoRelatorio, type FrasesAprendidas, type SetorObs } from '@/lib/domain/aprendizado';
import { chaveObservacao } from '@/lib/domain/fraseGerencial';

type Ensinar = (setor: string, observacao: string, frase: string | null) => Promise<{ ok: boolean; erro?: string }>;

interface Contexto {
  frases: Record<SetorObs, FrasesAprendidas>;
  ensinar: (setor: SetorObs, observacao: string, frase: string | null) => Promise<{ ok: boolean; erro?: string }>;
}

const FrasesContexto = createContext<Contexto | null>(null);

/** Deixa todas as observações da tela mostrarem a frase do relatório e aprenderem com o ajuste. */
export function FrasesProvider({ iniciais, ensinarAcao, children }: { iniciais: Record<SetorObs, FrasesAprendidas>; ensinarAcao: Ensinar; children: React.ReactNode }) {
  const [frases, setFrases] = useState(iniciais);
  async function ensinar(setor: SetorObs, observacao: string, frase: string | null) {
    const r = await ensinarAcao(setor, observacao, frase);
    if (r.ok) {
      setFrases((atual) => {
        const doSetor = { ...atual[setor] };
        if (frase === null) delete doSetor[chaveObservacao(observacao)];
        else doSetor[chaveObservacao(observacao)] = frase;
        return { ...atual, [setor]: doSetor };
      });
    }
    return r;
  }
  return <FrasesContexto.Provider value={{ frases, ensinar }}>{children}</FrasesContexto.Provider>;
}

/** Como a observação sai no relatório, com o ajuste à mão. Fora do FrasesProvider não mostra nada. */
export function FraseRelatorio({ setor, observacao }: { setor: SetorObs; observacao: string }) {
  const ctx = useContext(FrasesContexto);
  const [editando, setEditando] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [pendente, iniciar] = useTransition();
  if (!ctx || !observacao.trim()) return null;
  const { frase, origem } = fraseDoRelatorio(observacao, ctx.frases[setor]);
  const texto = editando ?? '';

  function gravar(valor: string | null) {
    setErro('');
    iniciar(async () => {
      try {
        const r = await ctx!.ensinar(setor, observacao, valor);
        if (r.ok) setEditando(null);
        else setErro(r.erro ?? 'Não foi salvo.');
      } catch {
        setErro('Não foi salvo. Recarregue a página e tente de novo.');
      }
    });
  }

  return (
    <div className={`frase-rel frase-${origem}`}>
      <div className="frase-rel-topo">
        <span className="frase-rel-rotulo">No relatório</span>
        {origem === 'ensinada' && (
          <span className="frase-rel-selo">
            <IconeCheck size={12} aria-hidden="true" /> Aprendida
          </span>
        )}
        {origem === 'original' && <span className="frase-rel-selo conferir">Confira</span>}
      </div>
      {editando === null ? (
        <>
          <p className="frase-rel-texto">{frase ?? <em>Não aparece no relatório.</em>}</p>
          <button type="button" className="frase-rel-link" onClick={() => setEditando(frase ?? '')}>
            Ajustar frase
          </button>
        </>
      ) : (
        <>
          {/* Sem "name": este campo não vai junto com o lançamento. */}
          <textarea value={texto} onChange={(e) => { e.stopPropagation(); setEditando(e.target.value); }} rows={3} maxLength={400} aria-label="Frase do relatório" />
          <p className="frase-rel-ajuda">O sistema usa esta frase sempre que a mesma observação aparecer. Em branco, ela não sai no relatório.</p>
          <div className="frase-rel-acoes">
            <button type="button" className="btn btn-primary h-11" disabled={pendente} onClick={() => gravar(texto.trim())}>
              {pendente ? 'Salvando...' : 'Salvar frase'}
            </button>
            {origem === 'ensinada' && (
              <button type="button" className="btn btn-ghost h-11" disabled={pendente} onClick={() => gravar(null)}>
                Voltar à automática
              </button>
            )}
            <button type="button" className="btn btn-ghost h-11" disabled={pendente} onClick={() => setEditando(null)}>
              Cancelar
            </button>
          </div>
        </>
      )}
      {erro && <p className="text-sm text-bad" role="alert">{erro}</p>}
    </div>
  );
}

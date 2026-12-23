'use client';

import { useState } from 'react';
import Link from 'next/link';
import { enviarChecklistAction } from '@/app/manutencao/(protegido)/actions';
import { IconeAlerta, IconeCheck } from '@/components/icones/Icones';
import { novoClienteId } from './filaOffline';

export interface PerguntaTela {
  id: string;
  texto: string;
  grupo: string;
  tipo: string;
  dica: string | null;
  avisaManutencao: boolean;
  obrigatoria: boolean;
}

interface Resposta {
  valor: string;
  detalhe: string;
  avisar: boolean;
}

/** Checklist da descarga no celular: cada item "Tudo certo" ou "Com problema" (e o que tem). */
export function FormChecklist({ perguntas, trilheiros, inicial, checklistId }: { perguntas: PerguntaTela[]; trilheiros: { cod: string; sub: string }[]; inicial: string | null; checklistId: string }) {
  // Camada e operadores só fazem sentido na descarga.
  const descarga = checklistId === 'descarga';
  const [clienteId] = useState(() => novoClienteId());
  const [trilheiro, setTrilheiro] = useState<string | null>(inicial);
  const [camada, setCamada] = useState('');
  const [opLobster, setOpLobster] = useState('');
  const [opRumo, setOpRumo] = useState('');
  const [obs, setObs] = useState('');
  const [resp, setResp] = useState<Record<string, Resposta>>({});
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [feito, setFeito] = useState<{ problemas: number; defeitos: number } | null>(null);

  const mudar = (id: string, parte: Partial<Resposta>, avisaPadrao: boolean) =>
    setResp((r) => {
      const atual: Resposta = r[id] ?? { valor: '', detalhe: '', avisar: avisaPadrao };
      return { ...r, [id]: { ...atual, ...parte } };
    });

  const problemas = perguntas.filter((p) => p.tipo === 'OK_PROBLEMA' && resp[p.id]?.valor === 'PROBLEMA').length;
  const semResposta = perguntas.filter((p) => p.obrigatoria && !resp[p.id]?.valor.trim());
  const falta = !trilheiro ? 'Escolha o trilheiro.' : semResposta.length ? `Falta responder ${semResposta.length} ${semResposta.length === 1 ? 'item' : 'itens'}.` : null;

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (falta || enviando || !trilheiro) return;
    setErro('');
    setEnviando(true);
    try {
      const r = await enviarChecklistAction({
        clienteId,
        checklistId,
        trilheiro: trilheiro as 'E40' | 'E42' | 'E46',
        camada,
        operadorLobster: opLobster,
        operadorRumo: opRumo,
        observacoes: obs,
        respostas: perguntas
          .filter((p) => resp[p.id]?.valor.trim())
          .map((p) => ({ perguntaId: p.id, valor: resp[p.id].valor, detalhe: resp[p.id].valor === 'PROBLEMA' || p.tipo !== 'OK_PROBLEMA' ? resp[p.id].detalhe : '', avisar: resp[p.id].avisar })),
      });
      if (r.ok) setFeito({ problemas, defeitos: r.defeitos });
      else setErro(r.erro);
    } catch {
      setErro('Sem sinal agora. O checklist continua aqui na tela: tente enviar de novo quando o sinal voltar.');
    } finally {
      setEnviando(false);
    }
  }

  if (feito) {
    return (
      <div className="mt-card mt-form" role="status" style={{ alignItems: 'center', textAlign: 'center' }}>
        <span className="mt-feito-icone">
          <IconeCheck size={40} strokeWidth={2.6} />
        </span>
        <b className="mt-h2">Checklist enviado</b>
        <p className="mt-sub" style={{ margin: 0 }}>
          {feito.problemas
            ? `${feito.problemas} ${feito.problemas === 1 ? 'item com problema' : 'itens com problema'}${feito.defeitos ? `: ${feito.defeitos} ${feito.defeitos === 1 ? 'foi' : 'foram'} para a fila da manutenção` : ''}.`
            : 'Todos os itens sem problema.'}{' '}
          O Administrativo já recebeu.
        </p>
        <Link href="/manutencao" className="mt-btn mt-btn--cheio">
          Voltar ao início
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void enviar(e)} className="mt-form">
      <div>
        <p className="mt-passo">Qual trilheiro?</p>
        <div className="mt-opcoes mt-opcoes--3">
          {trilheiros.map((t) => (
            <button key={t.cod} type="button" className="mt-opcao" aria-pressed={trilheiro === t.cod} onClick={() => setTrilheiro(t.cod)}>
              <b className="mt-opcao-cod">{t.cod}</b>
              <span>{t.sub}</span>
            </button>
          ))}
        </div>
      </div>
      {descarga && (
        <>

      <div className="mt-card mt-ck-dados">
        <div className="mt-campo">
          <label htmlFor="ck-camada">Camada concluída</label>
          <input id="ck-camada" value={camada} onChange={(e) => setCamada(e.target.value)} maxLength={40} placeholder="Ex.: 4ª camada" />
        </div>
        <div className="mt-campo">
          <label htmlFor="ck-lobster">Operador da Lobster</label>
          <input id="ck-lobster" value={opLobster} onChange={(e) => setOpLobster(e.target.value)} maxLength={60} />
        </div>
        <div className="mt-campo">
          <label htmlFor="ck-rumo">Operador Rumo</label>
          <input id="ck-rumo" value={opRumo} onChange={(e) => setOpRumo(e.target.value)} maxLength={60} />
        </div>
      </div>

      <div className="mt-secao-topo">
        <span className="mt-rotulo">Como está cada item</span>
        <span className={problemas ? 'mt-txt--PERTO' : 'mt-meta'} style={{ fontSize: 13, fontWeight: 700 }}>
          {problemas ? `${problemas} com problema` : `${perguntas.length} itens`}
        </span>
      </div>
        </>
      )}
      {perguntas.map((p) => {
        const r = resp[p.id];
        const prob = r?.valor === 'PROBLEMA';
        return (
          <fieldset key={p.id} className={`mt-card mt-ck-item ${prob ? 'mt-ck-item--prob' : ''}`}>
            <legend className="mt-ck-titulo">
              <span className={`mt-ck-grupo mt-ck-grupo--${p.grupo}`}>{p.grupo === 'LOBSTER' ? 'Lobster' : 'Trilheiro'}</span>
              <b>{p.texto}</b>
              {!p.obrigatoria && <span className="mt-meta">não obrigatório</span>}
            </legend>
            {p.tipo === 'OK_PROBLEMA' ? (
              <>
                <div className="mt-ck-respostas">
                  <button type="button" className="mt-ck-resp mt-ck-resp--ok" aria-pressed={r?.valor === 'OK'} onClick={() => mudar(p.id, { valor: 'OK' }, p.avisaManutencao)}>
                    <IconeCheck size={18} strokeWidth={2.8} /> Tudo certo
                  </button>
                  <button type="button" className="mt-ck-resp mt-ck-resp--prob" aria-pressed={prob} onClick={() => mudar(p.id, { valor: 'PROBLEMA' }, p.avisaManutencao)}>
                    <IconeAlerta size={18} strokeWidth={2.4} /> Com problema
                  </button>
                </div>
                {prob && (
                  <>
                    <textarea
                      className="mt-entrada mt-ck-detalhe"
                      aria-label={`Problema em ${p.texto}`}
                      placeholder={p.dica ?? 'Qual é o problema?'}
                      maxLength={500}
                      rows={2}
                      value={r?.detalhe ?? ''}
                      onChange={(e) => mudar(p.id, { detalhe: e.target.value }, p.avisaManutencao)}
                    />
                    {p.avisaManutencao && (
                      <label className="mt-marcar mt-ck-avisar">
                        <input type="checkbox" checked={r?.avisar ?? true} onChange={(e) => mudar(p.id, { avisar: e.target.checked }, p.avisaManutencao)} />
                        Avisar a manutenção
                      </label>
                    )}
                  </>
                )}
              </>
            ) : (
              <input
                className="mt-entrada"
                aria-label={p.texto}
                inputMode={p.tipo === 'NUMERO' ? 'decimal' : 'text'}
                placeholder={p.dica ?? ''}
                maxLength={300}
                value={r?.valor ?? ''}
                onChange={(e) => mudar(p.id, { valor: e.target.value }, false)}
              />
            )}
          </fieldset>
        );
      })}

      <div className="mt-campo">
        <label htmlFor="ck-obs">Observações</label>
        <textarea id="ck-obs" value={obs} onChange={(e) => setObs(e.target.value)} maxLength={1500} placeholder="Ex.: bicas lentas ao abrir e fechar." />
      </div>

      {erro && (
        <p role="alert" className="mt-erro">
          {erro}
        </p>
      )}
      <button type="submit" className="mt-btn mt-btn--cheio" disabled={enviando || !!falta}>
        {enviando ? 'Enviando...' : 'Enviar checklist'}
      </button>
      <p className="mt-meta" style={{ textAlign: 'center', margin: 0 }}>
        {falta ?? 'O checklist vai para o Administrativo. Os itens com problema vão também para a manutenção.'}
      </p>
    </form>
  );
}

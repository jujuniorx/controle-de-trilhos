'use client';

import { useActionState, useEffect, useRef } from 'react';
import { IconeCheck, IconeLocal } from '@/components/icones/Icones';
import type { PainelTrilheiro } from '@/lib/services/usina';

type Resultado = { ok: boolean; erro?: string };

const br = (iso: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
const diasEntre = (de: string, ate: string) =>
  Math.round((Date.UTC(+ate.slice(0, 4), +ate.slice(5, 7) - 1, +ate.slice(8, 10)) - Date.UTC(+de.slice(0, 4), +de.slice(5, 7) - 1, +de.slice(8, 10))) / 86400000);

const ETAPAS = ['Chegada', 'B.O.', 'Partida', 'Descarga'] as const;

/** Etapa em andamento (0 a 3; 4 = todas feitas). As anteriores já aconteceram. */
function etapaAtual(t: PainelTrilheiro): number {
  switch (t.situacao.fase) {
    case 'NA_USINA':
      return 1;
    case 'LIBERADO':
      return 2;
    case 'EM_OPERACAO':
      return 3;
    case 'CONCLUIDO':
      return 4;
    default:
      return 0;
  }
}

function Cartao({ t, data, acao }: { t: PainelTrilheiro; data: string; acao: (e: Resultado | undefined, f: FormData) => Promise<Resultado> }) {
  const [estado, enviar, pendente] = useActionState(async (e: Resultado | undefined, f: FormData) => {
    try {
      return await acao(e, f);
    } catch {
      return { ok: false, erro: 'Não foi salvo. Recarregue a página (F5) e tente de novo.' };
    }
  }, undefined);
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (estado?.ok && campo.current) campo.current.value = '';
  }, [estado]);

  const etapa = etapaAtual(t);
  const datas = [t.chegada, t.bo, t.partida, null];
  const faltam = t.situacao.faltam;
  const temCarga = t.bo !== null;

  return (
    <div className="trp-cartao">
      <div className="trp-topo">
        <span className="trp-nome">{t.trilheiro}</span>
        {t.local && (
          <span className="trp-local">
            <IconeLocal size={14} aria-hidden="true" /> {t.local}
          </span>
        )}
      </div>

      <ol className="trp-etapas" aria-label={`Etapas do ciclo do ${t.trilheiro}`}>
        {ETAPAS.map((nome, k) => {
          const feita = k < etapa;
          const atual = k === etapa;
          return (
            <li key={nome} className={`trp-etapa${feita ? ' feita' : ''}${atual ? ' atual' : ''}`} aria-current={atual ? 'step' : undefined}>
              {nome}
              {datas[k] && <span className="trp-etapa-data">{br(datas[k])}</span>}
            </li>
          );
        })}
      </ol>

      {t.situacao.fase === 'SEM_GIRO' && <p className="trp-texto">Lance a chegada na usina ou o B.O. na tabela da semana.</p>}

      {t.situacao.fase === 'NA_USINA' && t.chegada && (
        <p className="trp-texto">
          Na usina desde <strong>{br(t.chegada)}</strong>
          {diasEntre(t.chegada, data) > 0 ? ` (${diasEntre(t.chegada, data)} ${diasEntre(t.chegada, data) === 1 ? 'dia' : 'dias'})` : ''}, aguardando carregamento e B.O.
        </p>
      )}

      {temCarga && faltam !== null && (
        <>
          <div className="trp-faltam">
            <span className="trp-numero">{faltam}</span>
            <span className="trp-rotulo">{faltam === 1 ? 'barra falta' : 'barras faltam'}</span>
          </div>
          <div className="trp-barras" role="img" aria-label={`${t.descarregadas} de ${t.carregado} barras descarregadas`}>
            {Array.from({ length: t.carregado }, (_, k) => (
              <span key={k} className={k < t.descarregadas ? 'cheia' : ''} />
            ))}
          </div>
          <p className="trp-detalhe">
            {t.descarregadas} de {t.carregado} descarregadas
            {t.diasComDescarga > 0 ? ` · ${t.diasComDescarga} ${t.diasComDescarga === 1 ? 'dia' : 'dias'} com descarga` : ''}
          </p>
          {t.situacao.fase === 'LIBERADO' && <p className="trp-texto">Liberado pela usina, aguardando retirada.</p>}
          {t.situacao.fase === 'CONCLUIDO' ? (
            <p className="trp-concluido">
              <IconeCheck size={16} aria-hidden="true" /> Giro concluído, todas as barras descarregadas
            </p>
          ) : (
            <form action={enviar} className="trp-lancar">
              <input type="hidden" name="trilheiro" value={t.trilheiro} />
              <input type="hidden" name="data" value={data} />
              <input ref={campo} name="barras" type="number" inputMode="numeric" min={1} max={faltam} step={1} className="h-11 w-24" placeholder="Barras" aria-label={`Barras descarregadas em ${br(data)} no ${t.trilheiro}`} />
              <button type="submit" className="btn btn-secondary h-11" disabled={pendente}>
                {pendente ? 'Lançando...' : `Lançar em ${br(data)}`}
              </button>
            </form>
          )}
          {estado && !estado.ok && <p role="alert" className="text-sm text-bad">{estado.erro}</p>}
        </>
      )}
    </div>
  );
}

/** Painel do ciclo de cada trilheiro: etapas, barras que faltam e lançamento rápido do dia. */
export function PainelTrilheiros({ trilheiros, data, acao }: { trilheiros: PainelTrilheiro[]; data: string; acao: (e: Resultado | undefined, f: FormData) => Promise<Resultado> }) {
  return (
    <div className="trp-grade">
      {trilheiros.map((t) => (
        <Cartao key={t.trilheiro} t={t} data={data} acao={acao} />
      ))}
    </div>
  );
}

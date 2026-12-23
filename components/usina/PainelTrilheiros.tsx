'use client';

import { useActionState, useEffect, useMemo, useState } from 'react';
import { IconeCheck, IconeLocal } from '@/components/icones/Icones';
import { SeletorObservacao } from '@/components/usina/CampoObservacaoPadrao';
import { MotivoDoDia } from '@/components/usina/MotivoDoDia';
import { ajustarCiclo, localDoTrilheiro, situacaoTrilheiro } from '@/lib/domain/cicloTrilheiro';
import type { PainelTrilheiro } from '@/lib/services/usina';
import { CampoEstacao } from '@/components/ui/CampoEstacao';

type Resultado = { ok: boolean; erro?: string };

const br = (iso: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
const SIGLA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const sigla = (iso: string) => SIGLA[new Date(`${iso}T12:00:00Z`).getUTCDay()];
const num = (v: string) => (v.trim() === '' ? null : /^\d{1,3}$/.test(v.trim()) ? Number(v.trim()) : NaN);

const ETAPAS = ['Chegada', 'B.O.', 'Partida', 'Descarga'] as const;

/** Etapa em andamento (0 a 3; 4 = todas feitas). As anteriores já aconteceram. */
function etapaDa(fase: string): number {
  return ({ NA_USINA: 1, LIBERADO: 2, EM_OPERACAO: 3, CONCLUIDO: 4 } as Record<string, number>)[fase] ?? 0;
}

function Cartao({ t, data, acao }: { t: PainelTrilheiro; data: string; acao: (e: Resultado | undefined, f: FormData) => Promise<Resultado> }) {
  const [chegada, setChegada] = useState(t.chegada ?? '');
  const [bo, setBo] = useState(t.bo ?? '');
  const [partida, setPartida] = useState(t.partida ?? '');
  const [carregado, setCarregado] = useState(String(t.carregado));
  const [local, setLocal] = useState(t.local ?? '');
  const [obs, setObs] = useState(t.observacao ?? '');
  // Barras de cada dia do giro (texto do campo), mais o dia que está sendo lançado.
  const diasGiro = useMemo(() => {
    const lista = t.descargas.map((d) => d.data);
    return lista.includes(data) ? lista : [...lista, data];
  }, [t.descargas, data]);
  const [barras, setBarras] = useState<Record<string, string>>(() => Object.fromEntries(t.descargas.map((d) => [d.data, String(d.barras)])));
  const [sujo, setSujo] = useState(false);
  const [estado, enviar, pendente] = useActionState(async (e: Resultado | undefined, f: FormData) => {
    try {
      return await acao(e, f);
    } catch {
      return { ok: false, erro: 'Não foi salvo: a tela está desatualizada. Recarregue a página e tente de novo.' };
    }
  }, undefined);
  useEffect(() => {
    if (estado?.ok) setSujo(false);
  }, [estado]);

  // Tudo recalculado enquanto digita: giro novo pela chegada, o que já foi descarregado e o que falta.
  const ciclo = ajustarCiclo({ chegada: chegada || null, bo: bo || null, partida: partida || null });
  const giroNovo = (t.bo ?? null) !== ciclo.bo;
  const total = num(carregado);
  const carga = total !== null && !Number.isNaN(total) ? total : 40;
  const somaBarras = giroNovo ? num(barras[data] ?? '') ?? 0 : diasGiro.reduce((a, d) => a + (Number(num(barras[d] ?? '')) || 0), 0);
  const passou = somaBarras > carga;
  const sit = situacaoTrilheiro({ ...ciclo, carregado: carga, descarregadas: Math.min(somaBarras, carga) });
  const etapa = etapaDa(sit.fase);
  const datas = [ciclo.chegada, ciclo.bo, ciclo.partida, null];

  const mudar = (f: (v: string) => void) => (e: { target: { value: string } }) => {
    f(e.target.value);
    setSujo(true);
  };

  return (
    <form action={enviar} className={`trp-cartao${sujo ? ' sujo' : ''}`}>
      <input type="hidden" name="item" value={t.trilheiro} />
      <input type="hidden" name="data" value={data} />
      <input type="hidden" name="obs" value={obs} />

      <div className="trp-topo">
        <span className="trp-nome">{t.trilheiro}</span>
        <span className={`lan-status${t.observacao || estado?.ok || t.descargas.some((d) => d.data === data) ? ' ok' : ''}`}>
          {t.observacao || estado?.ok || t.descargas.some((d) => d.data === data) ? (
            <>
              <IconeCheck size={13} aria-hidden="true" /> Lançado
            </>
          ) : (
            'Não lançado'
          )}
        </span>
      </div>

      <ol className="trp-etapas" aria-label={`Etapas do ciclo do ${t.trilheiro}`}>
        {ETAPAS.map((nome, k) => (
          <li key={nome} className={`trp-etapa${k < etapa ? ' feita' : ''}${k === etapa ? ' atual' : ''}`} aria-current={k === etapa ? 'step' : undefined}>
            {nome}
            {datas[k] && <span className="trp-etapa-data">{br(datas[k])}</span>}
          </li>
        ))}
      </ol>

      <div className="trp-datas">
        <label className="lan-campo">
          <span>Chegada na usina</span>
          <input type="date" name="chegada" value={chegada} onChange={mudar(setChegada)} className="h-11 w-full" />
        </label>
        <label className="lan-campo">
          <span>B.O.</span>
          <input type="date" name="bo" value={bo} onChange={mudar(setBo)} className="h-11 w-full" />
        </label>
        <label className="lan-campo">
          <span>Partida</span>
          <input type="date" name="partida" value={partida} onChange={mudar(setPartida)} className="h-11 w-full" />
        </label>
        <label className="lan-campo">
          <span>Carregado</span>
          <input name="carregado" inputMode="numeric" value={carregado} onChange={mudar(setCarregado)} className="h-11 w-full" placeholder="40" />
        </label>
        <div className="lan-campo">
          <label htmlFor={`trp-local-${t.trilheiro}`}>
            <IconeLocal size={12} aria-hidden="true" /> Local
          </label>
          <CampoEstacao id={`trp-local-${t.trilheiro}`} name="local" value={local} onChange={(v) => { setLocal(v); setSujo(true); }} placeholder="ZTP" deslocamento />
        </div>
      </div>
      {chegada && giroNovo && t.bo && <p className="trp-aviso">Chegada nova: ao salvar, abre um giro novo (o B.O. de {br(t.bo)} fica no giro anterior).</p>}

      {sit.fase === 'NA_USINA' && <p className="trp-texto">Na usina desde <strong>{br(ciclo.chegada)}</strong>, aguardando carregamento e B.O.</p>}
      {sit.fase === 'SEM_GIRO' && <p className="trp-texto">Lance a chegada na usina ou o B.O.</p>}

      {ciclo.bo && (
        <>
          <div className="trp-faltam">
            <span className="trp-numero">{Math.max(0, carga - somaBarras)}</span>
            <span className="trp-rotulo">{carga - somaBarras === 1 ? 'barra falta' : 'barras faltam'}</span>
          </div>
          <div className="trp-barras" role="img" aria-label={`${Math.min(somaBarras, carga)} de ${carga} barras descarregadas`}>
            {Array.from({ length: carga }, (_, k) => (
              <span key={k} className={k < somaBarras ? 'cheia' : ''} />
            ))}
          </div>
          {sit.fase === 'CONCLUIDO' && (
            <p className="trp-concluido">
              <IconeCheck size={16} aria-hidden="true" /> Giro concluído, todas as barras descarregadas
            </p>
          )}

          <div className="trp-descargas" role="group" aria-label={`Barras descarregadas por dia no ${t.trilheiro}`}>
            <p className="trp-descargas-tit">Barras descarregadas por dia</p>
            {(giroNovo ? [data] : diasGiro).map((d) => (
              <label key={d} className={`trp-dia${d === data ? ' hoje' : ''}`}>
                <span>
                  {sigla(d)} {br(d)}
                  {d === data ? ' · este dia' : ''}
                </span>
                <input
                  name={`d_${d}`}
                  inputMode="numeric"
                  value={barras[d] ?? ''}
                  onChange={mudar((v) => setBarras((x) => ({ ...x, [d]: v })))}
                  className="h-11 w-20 text-right"
                  placeholder="0"
                  aria-label={`Barras descarregadas em ${br(d)}`}
                />
              </label>
            ))}
            {passou && <p className="text-sm text-bad">Passou das {carga} barras carregadas.</p>}
          </div>
        </>
      )}

      <div className="lan-obs">
        <span>Observação do dia</span>
        <SeletorObservacao setor="trilheiro" valor={t.observacao ?? ''} aoMudar={(v) => { setObs(v); setSujo(true); }} rotulo={`Observação ${t.trilheiro}`} largura="w-full" />
      </div>

      <MotivoDoDia
        trilheiro={t.trilheiro}
        data={data}
        observacao={obs}
        local={localDoTrilheiro(local)}
        liberado={!!ciclo.bo && !ciclo.partida}
        barrasDoDia={(() => { const n = num(barras[data] ?? ''); return n !== null && !Number.isNaN(n) ? n : null; })()}
        inicial={{ motivo: t.motivo, fatores: t.fatores, auto: t.motivoAuto }}
        aoMudar={() => setSujo(true)}
      />

      <div className="lan-acoes">
        <button type="submit" className="btn btn-primary h-11" disabled={pendente || passou}>
          {pendente ? 'Salvando...' : `Salvar ${t.trilheiro}`}
        </button>
      </div>
      {sujo && !pendente && <p className="lan-aviso" role="status">Alterações ainda não salvas</p>}
      {estado?.ok && !sujo && <p className="text-sm text-ok" role="status">Salvo.</p>}
      {estado && !estado.ok && <p className="text-sm text-bad" role="alert">{estado.erro}</p>}
    </form>
  );
}

/** Cartões dos trilheiros no dia: ciclo, barras que faltam e as descargas do giro, tudo editável. */
export function PainelTrilheiros({ trilheiros, data, acao }: { trilheiros: PainelTrilheiro[]; data: string; acao: (e: Resultado | undefined, f: FormData) => Promise<Resultado> }) {
  return (
    <div className="trp-grade">
      {trilheiros.map((t) => (
        <Cartao key={`${t.trilheiro}|${data}`} t={t} data={data} acao={acao} />
      ))}
    </div>
  );
}

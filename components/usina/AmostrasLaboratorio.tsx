'use client';

import { useActionState } from 'react';
import { IconeCheck } from '@/components/icones/Icones';
import { ETAPAS, ROTULO_SERIE, type EtapaAmostra } from '@/lib/domain/farolAmostras';
import type { AmostraLista } from '@/lib/services/farolAmostras';
import { desfazerRetiradaAmostraAction, marcarEtapaAmostraAction } from '@/app/admin/(protegido)/usina/actions';

// Escritório: andamento de cada amostra no laboratório (envio, laudo, validação, armazenamento) e o histórico.

const n = (v: number | null) => (v == null ? '—' : v.toLocaleString('pt-BR'));
const br = (iso: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '—');
const CAMPO: Record<EtapaAmostra, keyof AmostraLista> = { enviada: 'enviadaEm', laudo: 'laudoEm', validada: 'validadaEm', armazenada: 'armazenadaEm' };

function proximaEtapa(a: AmostraLista): EtapaAmostra | null {
  return ETAPAS.find((e) => !a[CAMPO[e.etapa]])?.etapa ?? null;
}

function MarcarEtapa({ a, etapa, hoje }: { a: AmostraLista; etapa: EtapaAmostra; hoje: string }) {
  const [estado, enviar, enviando] = useActionState(marcarEtapaAmostraAction, null);
  const rotulo = ETAPAS.find((e) => e.etapa === etapa)?.rotulo ?? '';
  return (
    <form action={enviar} className="amostra-marcar">
      <input type="hidden" name="id" value={a.id} />
      <input type="hidden" name="etapa" value={etapa} />
      <input type="date" name="data" defaultValue={hoje} aria-label={`Data: ${rotulo}`} className="h-10" />
      {etapa === 'enviada' && (
        <select name="laboratorio" defaultValue={a.laboratorio ?? 'MIB'} aria-label="Laboratório" className="h-10">
          <option value="MIB">MIB</option>
          <option value="IEME">IEME</option>
        </select>
      )}
      {etapa === 'laudo' && <input name="numeroLaudo" placeholder="Nº do laudo" aria-label="Número do laudo" className="h-10" maxLength={40} />}
      <button type="submit" className="farol-botao" disabled={enviando}>{enviando ? 'Salvando…' : `Marcar: ${rotulo.toLowerCase()}`}</button>
      {estado?.erro && <p role="alert" className="w-full text-sm font-semibold text-bad">{estado.erro}</p>}
    </form>
  );
}

export function AmostrasLaboratorio({ amostras, hoje }: { amostras: AmostraLista[]; hoje: string }) {
  const emAndamento = amostras.filter((a) => !a.naoRetirada && proximaEtapa(a) !== null);
  const concluidas = amostras.filter((a) => a.naoRetirada || proximaEtapa(a) === null);
  const porAno = new Map<string, AmostraLista[]>();
  for (const a of concluidas) {
    const ano = (a.retiradaEm ?? '—').slice(0, 4);
    porAno.set(ano, [...(porAno.get(ano) ?? []), a]);
  }

  return (
    <div className="space-y-4">
      <h3 className="section-title">Amostras no laboratório</h3>
      {emAndamento.length === 0 && <p className="text-sm text-ink-muted">Nenhuma amostra aguardando o laboratório.</p>}
      <div className="grid gap-3 lg:grid-cols-2">
        {emAndamento.map((a) => {
          const prox = proximaEtapa(a);
          return (
            <article key={a.id} className="card amostra-cartao">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="farol-nome">Amostra <span>{ROTULO_SERIE[a.serie]}</span></p>
                  <p className="mt-1 text-sm text-ink-muted">Solda <b className="text-ink">{n(a.soldaRetirada)}</b> · ponto {n(a.alvo)} · retirada em {br(a.retiradaEm)}</p>
                  <p className="text-sm text-ink-muted">{[a.perfil, a.baixoRelevo, a.laboratorio, a.numeroLaudo && `laudo ${a.numeroLaudo}`].filter(Boolean).join(' · ')}</p>
                </div>
                {!a.enviadaEm && (
                  <form action={desfazerRetiradaAmostraAction}>
                    <input type="hidden" name="id" value={a.id} />
                    <button type="submit" className="text-sm font-semibold text-ink-muted underline">Desfazer retirada</button>
                  </form>
                )}
              </div>
              <ol className="amostra-etapas">
                <li className="feita"><span className="amostra-ponto"><IconeCheck width={14} height={14} /></span><span>Retirada<small>{br(a.retiradaEm)}</small></span></li>
                {ETAPAS.map((e) => {
                  const feita = a[CAMPO[e.etapa]] as string | null;
                  return (
                    <li key={e.etapa} className={feita ? 'feita' : e.etapa === prox ? 'atual' : ''}>
                      <span className="amostra-ponto">{feita ? <IconeCheck width={14} height={14} /> : null}</span>
                      <span>{e.rotulo}<small>{feita ? br(feita) : e.etapa === prox ? 'próxima' : ''}</small></span>
                    </li>
                  );
                })}
              </ol>
              {prox && <MarcarEtapa a={a} etapa={prox} hoje={hoje} />}
            </article>
          );
        })}
      </div>
      {concluidas.length > 0 && (
        <details className="card">
          <summary className="cursor-pointer font-semibold">Histórico ({concluidas.length} amostras)</summary>
          <div className="space-y-4 pt-3">
            {[...porAno.entries()].map(([ano, lista]) => (
              <div key={ano}>
                <p className="mb-2 text-sm font-bold text-ink-muted">{ano === '—' ? 'Sem data' : ano}</p>
                <div className="tbl-wrap">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-ink-muted"><th className="py-1.5">Retirada</th><th>Amostra</th><th className="text-right">Solda</th><th>Laboratório</th><th>Laudo</th><th>Perfil</th></tr></thead>
                    <tbody>
                      {lista.map((a) => (
                        <tr key={a.id} className="border-t border-line">
                          <td className="py-1.5">{a.naoRetirada ? 'Não retirada' : br(a.retiradaEm)}</td>
                          <td>{ROTULO_SERIE[a.serie]}</td>
                          <td className="text-right tabular-nums">{n(a.soldaRetirada)}</td>
                          <td>{a.laboratorio ?? '—'}</td>
                          <td>{a.numeroLaudo ?? '—'}</td>
                          <td>{a.perfil ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

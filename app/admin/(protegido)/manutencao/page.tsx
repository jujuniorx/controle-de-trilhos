import Link from 'next/link';
import { AtualizarAuto } from '@/components/AtualizarAuto';
import { quandoFoi } from '@/components/manutencao/formato';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { defeitosAtuais, filaOrdenada, preventivas, situacaoDosTrilheiros, type Defeito } from '@/lib/services/manutencaoTrilheiro';
import { tempoParadoDoMes } from '@/lib/services/manutencaoExtras';
import { ehLobster, nomeDoDefeito, rotuloGravidade, type Gravidade } from '@/lib/domain/manutencaoTrilheiro';

export const dynamic = 'force-dynamic';

const COR_PRAZO = { OK: 'text-ok', PERTO: 'text-warn', ESTOUROU: 'text-bad' } as const;

/** Manutenção dos trilheiros, só para acompanhar: o Administrativo vê a situação, quem atende é a Manutenção. */
export default async function ManutencaoAdminPage() {
  await requireAdmin();
  const situacoes = await situacaoDosTrilheiros();
  const [defeitos, prevs, parado] = await Promise.all([defeitosAtuais({ diasConcluidos: 3 }), preventivas(situacoes), tempoParadoDoMes()]);
  const filaToda = filaOrdenada(defeitos, situacoes);
  const fila = filaToda.filter((d) => !ehLobster(d));
  const filaLobster = filaToda.filter(ehLobster);
  const abertos = (cod: string) => defeitos.filter((d) => d.trilheiro === cod && d.status !== 'CONCLUIDO' && !ehLobster(d)).length;
  const abertosLobster = (cod: string) => defeitos.filter((d) => d.trilheiro === cod && d.status !== 'CONCLUIDO' && ehLobster(d)).length;
  const pendentes = (cod: string) => prevs.filter((p) => p.trilheiro === cod && p.situacao.estado !== 'EM_DIA').length;

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6">
      <AtualizarAuto segundos={30} />
      <div className="flex flex-wrap justify-end gap-2">
        <Link href="/admin/manutencao/checklists" className="btn h-11">
          Checklists da descarga
        </Link>
      </div>
      <div>
        <h1 className="font-condensed text-2xl font-bold uppercase tracking-wide text-ink">Manutenção dos trilheiros</h1>
        <p className="text-sm text-ink-muted">
          Para acompanhar. Quem assume e conclui os defeitos é a equipe da Manutenção. O prazo na usina conta só dia útil
          ({situacoes[0]?.prazo ?? 6} dias, sem sábado, domingo e feriado de Bauru).
        </p>
      </div>

      <div className="card tbl-cards overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="p-3 text-left">Trilheiro</th>
              <th className="p-3 text-left">Situação</th>
              <th className="p-3 text-left">Dia na usina</th>
              <th className="p-3 text-left">Defeitos abertos</th>
              <th className="p-3 text-left">Lobster</th>
              <th className="p-3 text-left">Preventivas pendentes</th>
              <th className="p-3 text-left">Parado em {parado.mes}</th>
            </tr>
          </thead>
          <tbody>
            {situacoes.map((s) => (
              <tr key={s.trilheiro}>
                <td data-label="Trilheiro" className="p-3 font-semibold">{s.trilheiro}</td>
                <td data-label="Situação" className="p-3">{s.frase}{s.local ? ` · ${s.local}` : ''}</td>
                <td data-label="Dia na usina" className={`p-3 font-mono font-semibold ${s.estado ? COR_PRAZO[s.estado] : ''}`}>
                  {s.dia ? `${s.dia} de ${s.prazo}` : '—'}
                </td>
                <td data-label="Defeitos abertos" className="p-3 font-mono">{abertos(s.trilheiro)}</td>
                <td data-label="Lobster" className="p-3 font-mono">{abertosLobster(s.trilheiro)}</td>
                <td data-label="Preventivas pendentes" className="p-3 font-mono">{pendentes(s.trilheiro)}</td>
                <td data-label={`Parado em ${parado.mes}`} className="p-3">
                  {(() => {
                    const p = parado.trilheiros.find((x) => x.trilheiro === s.trilheiro);
                    if (!p || p.ms === 0) return '—';
                    return (
                      <span>
                        <b className={p.aindaParado ? 'text-bad' : ''}>{p.texto}</b>
                        {p.principal && <span className="block text-xs text-ink-muted">{p.aindaParado ? 'parado agora' : p.principal}</span>}
                      </span>
                    );
                  })()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="space-y-3" aria-labelledby="defeitos">
        <h2 id="defeitos" className="section-title">Defeitos do trilheiro</h2>
        <TabelaDefeitos lista={fila} vazio="Nenhum defeito aberto nem concluído nos últimos 3 dias." />
      </section>

      <section className="space-y-3" aria-labelledby="lobster">
        <h2 id="lobster" className="section-title">Lobster</h2>
        <TabelaDefeitos lista={filaLobster} vazio="Nenhum problema da Lobster aberto nem concluído nos últimos 3 dias." />
      </section>

      <section className="space-y-3" aria-labelledby="preventivas">
        <h2 id="preventivas" className="section-title">Preventivas</h2>
        <div className="card tbl-cards overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className="p-3 text-left">Trilheiro</th>
                <th className="p-3 text-left">Preventiva</th>
                <th className="p-3 text-left">Última</th>
                <th className="p-3 text-left">Situação</th>
              </tr>
            </thead>
            <tbody>
              {prevs.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-4 text-ink-muted">A Manutenção ainda não cadastrou preventivas.</td>
                </tr>
              )}
              {prevs.map((p) => (
                <tr key={p.id}>
                  <td data-label="Trilheiro" className="p-3 font-semibold">{p.trilheiro}</td>
                  <td data-label="Preventiva" className="p-3">{p.nome}</td>
                  <td data-label="Última" className="p-3 font-mono">{p.ultima ? `${p.ultima.slice(8, 10)}/${p.ultima.slice(5, 7)}${p.ultimaPor ? ` · ${p.ultimaPor}` : ''}` : 'Nunca'}</td>
                  <td data-label="Situação" className={`p-3 font-semibold ${p.situacao.estado === 'VENCIDA' ? 'text-bad' : p.situacao.estado === 'NESTA_PASSAGEM' ? 'text-warn' : ''}`}>
                    {p.situacao.texto}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <p className="text-xs text-ink-muted">
        <Link href="/admin" className="underline">Voltar ao início</Link>
      </p>
    </main>
  );
}

function TabelaDefeitos({ lista, vazio }: { lista: Defeito[]; vazio: string }) {
  return (
<div className="card tbl-cards overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className="p-3 text-left">Trilheiro</th>
                <th className="p-3 text-left">Parte</th>
                <th className="p-3 text-left">Gravidade</th>
                <th className="p-3 text-left">O que é</th>
                <th className="p-3 text-left">Lançado</th>
                <th className="p-3 text-left">Situação</th>
              </tr>
            </thead>
            <tbody>
              {lista.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-4 text-ink-muted">{vazio}</td>
                </tr>
              )}
              {lista.map((d) => (
                <tr key={d.id}>
                  <td data-label="Trilheiro" className="p-3 font-semibold">{d.trilheiro}</td>
                  <td data-label="Parte" className="p-3">{nomeDoDefeito(d.parte, d.item)}</td>
                  <td data-label="Gravidade" className={`p-3 font-semibold ${(d.gravidade as Gravidade) === 'PAROU' ? 'text-bad' : ''}`}>
                    {rotuloGravidade(d.gravidade as Gravidade)}
                  </td>
                  <td data-label="O que é" className="p-3">{d.descricao}</td>
                  <td data-label="Lançado" className="p-3">{d.lancadoPorNome}, {quandoFoi(d.lancadoEm)}</td>
                  <td data-label="Situação" className="p-3">
                    {d.status === 'ABERTO' && 'Na fila'}
                    {d.status === 'ASSUMIDO' && `Em atendimento${d.assumidoPorNome ? ` (${d.assumidoPorNome})` : ''}`}
                    {d.status === 'AGUARDANDO_PECA' && `Aguardando peça${d.assumidoPorNome ? ` (${d.assumidoPorNome})` : ''}`}
                    {d.status === 'CONCLUIDO' && `Concluído${d.feitoPor ? ` por ${d.feitoPor}` : ''}, ${quandoFoi(d.concluidoEm)}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
  );
}

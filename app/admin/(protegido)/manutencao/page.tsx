import Link from 'next/link';
import { AtualizarAuto } from '@/components/AtualizarAuto';
import { quandoFoi } from '@/components/manutencao/formato';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { defeitosAtuais, filaOrdenada, preventivas, situacaoDosTrilheiros, type Defeito, type SituacaoTrilheiro } from '@/lib/services/manutencaoTrilheiro';
import { resumoManutencaoDoMes, tempoParadoDoMes } from '@/lib/services/manutencaoExtras';
import { formatarDuracao } from '@/lib/domain/manutencaoExtras';
import { ehLobster, formatarQuantidade, nomeDoDefeito, rotuloGravidade, type Gravidade } from '@/lib/domain/manutencaoTrilheiro';

export const dynamic = 'force-dynamic';

const COR_PRAZO = { OK: 'text-ok', PERTO: 'text-warn', ESTOUROU: 'text-bad' } as const;
const BARRA_PRAZO = { OK: 'var(--ok)', PERTO: 'var(--warn)', ESTOUROU: 'var(--bad)' } as const;
const BADGE_GRAVIDADE: Record<string, string> = { PAROU: 'badge-err', RESTRICAO: 'badge-warn', AVISO: 'badge-info' };

function diaMes(iso: string | null): string {
  return iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '—';
}

/** Manutenção dos trilheiros, para o Administrativo acompanhar: números do mês, cada trilheiro e cada defeito com detalhe. */
export default async function ManutencaoAdminPage({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  await requireAdmin();
  const { ver } = await searchParams;
  const verArrumados = ver === 'arrumados';
  const situacoes = await situacaoDosTrilheiros();
  const [defeitos, prevs, parado, resumo] = await Promise.all([defeitosAtuais({ diasConcluidos: 31 }), preventivas(situacoes), tempoParadoDoMes(), resumoManutencaoDoMes()]);
  const abertos = filaOrdenada(
    defeitos.filter((d) => d.status !== 'CONCLUIDO'),
    situacoes,
  );
  const arrumados = defeitos.filter((d) => d.status === 'CONCLUIDO').sort((a, b) => (b.concluidoEm?.getTime() ?? 0) - (a.concluidoEm?.getTime() ?? 0));
  const lista = verArrumados ? arrumados : abertos;
  const paradoTotal = parado.trilheiros.reduce((t, x) => t + x.ms, 0);
  const prevPendentes = prevs.filter((p) => p.situacao.estado !== 'EM_DIA');

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6">
      <AtualizarAuto segundos={30} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-condensed text-2xl font-bold uppercase tracking-wide text-ink">Manutenção dos trilheiros</h1>
          <p className="text-sm text-ink-muted">
            Acompanhamento. Os defeitos são atendidos pela equipe da Manutenção. Prazo na usina: {situacoes[0]?.prazo ?? 6} dias úteis.
          </p>
        </div>
        <Link href="/admin/manutencao/checklists?c=descarga" className="btn h-11">
          Checklist de descarga
        </Link>
      </div>

      <section aria-labelledby="numeros" className="space-y-3">
        <h2 id="numeros" className="section-title">
          Números de {resumo.mes}
        </h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Numero rotulo="Defeitos relatados" valor={String(resumo.relatados)} detalhe={resumo.relatadosParou ? `${resumo.relatadosParou} ${resumo.relatadosParou === 1 ? 'parou' : 'pararam'} o trilheiro` : 'nenhum parou o trilheiro'} />
          <Numero rotulo="Concluídos" valor={String(resumo.arrumados)} detalhe="no mês" />
          <Numero rotulo="Abertos agora" valor={String(resumo.abertos)} detalhe={abertos.filter((d) => d.gravidade === 'PAROU').length ? `${abertos.filter((d) => d.gravidade === 'PAROU').length} com trilheiro parado` : 'nenhum com trilheiro parado'} alerta={abertos.some((d) => d.gravidade === 'PAROU')} />
          <Numero rotulo="Tempo para assumir" valor={resumo.mediaPegarMs == null ? '—' : formatarDuracao(resumo.mediaPegarMs)} detalhe="média, do relato até ser assumido" />
          <Numero rotulo="Tempo para concluir" valor={resumo.mediaArrumarMs == null ? '—' : formatarDuracao(resumo.mediaArrumarMs)} detalhe="média, do relato até a conclusão" />
          <Numero rotulo="Tempo parado" valor={formatarDuracao(paradoTotal)} detalhe="somando os três trilheiros" alerta={parado.trilheiros.some((t) => t.aindaParado)} />
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="card space-y-2">
            <h3 className="card-title">Partes com mais defeitos</h3>
            {resumo.partes.length === 0 ? (
              <p className="text-sm text-ink-muted">Nenhum defeito relatado no mês.</p>
            ) : (
              <ul className="space-y-2">
                {resumo.partes.map((p) => (
                  <li key={p.nome} className="text-sm">
                    <div className="flex justify-between gap-3">
                      <span>{p.nome}</span>
                      <b className="font-mono">{p.n}</b>
                    </div>
                    <div className="mt-1 h-1.5 rounded bg-surface-2">
                      <div className="h-1.5 rounded" style={{ width: `${(p.n / resumo.partes[0].n) * 100}%`, background: 'var(--b4)' }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="card space-y-2">
            <h3 className="card-title">Peças usadas no mês</h3>
            {resumo.pecas.length === 0 ? (
              <p className="text-sm text-ink-muted">Nenhuma peça registrada nos serviços do mês.</p>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {resumo.pecas.map((p) => (
                  <li key={`${p.nome}-${p.unidade}`} className="flex justify-between gap-3 py-1.5">
                    <span>{p.nome}</span>
                    <b className="font-mono">
                      {formatarQuantidade(p.quantidade)} {p.unidade}
                    </b>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="trilheiros" className="space-y-3">
        <h2 id="trilheiros" className="section-title">
          Trilheiros
        </h2>
        <div className="grid gap-3 md:grid-cols-3">
          {situacoes.map((s) => (
            <CartaoTrilheiro
              key={s.trilheiro}
              s={s}
              defeitos={defeitos.filter((d) => d.trilheiro === s.trilheiro && d.status !== 'CONCLUIDO')}
              prevPendentes={prevs.filter((p) => p.trilheiro === s.trilheiro && p.situacao.estado !== 'EM_DIA').length}
              parado={parado.trilheiros.find((t) => t.trilheiro === s.trilheiro)}
            />
          ))}
        </div>
      </section>

      <section aria-labelledby="defeitos" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="defeitos" className="section-title">
            Defeitos
          </h2>
          <div className="flex gap-2">
            <Link href="/admin/manutencao" className="chip-filtro" aria-current={!verArrumados ? 'true' : undefined}>
              Abertos · {abertos.length}
            </Link>
            <Link href="/admin/manutencao?ver=arrumados" className="chip-filtro" aria-current={verArrumados ? 'true' : undefined}>
              Concluídos nos últimos 30 dias · {arrumados.length}
            </Link>
          </div>
        </div>
        {lista.length === 0 ? (
          <p className="card text-sm text-ink-muted">{verArrumados ? 'Nenhum defeito concluído nos últimos 30 dias.' : 'Nenhum defeito aberto.'}</p>
        ) : (
          <div className="card divide-y divide-line p-0">
            {lista.map((d) => (
              <LinhaDefeito key={d.id} d={d} />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="preventivas" className="space-y-3">
        <h2 id="preventivas" className="section-title">
          Preventivas {prevPendentes.length > 0 && <span className="badge badge-warn ml-2">{prevPendentes.length} pendentes</span>}
        </h2>
        {prevs.length === 0 ? (
          <p className="card text-sm text-ink-muted">A Manutenção ainda não cadastrou preventivas.</p>
        ) : (
          <div className="card divide-y divide-line p-0">
            {[...prevPendentes, ...prevs.filter((p) => p.situacao.estado === 'EM_DIA')].map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <span>
                  <b>{p.trilheiro}</b> · {p.nome}
                  <span className="block text-xs text-ink-muted">{p.ultima ? `Última em ${diaMes(p.ultima)}${p.ultimaPor ? ` por ${p.ultimaPor}` : ''}` : 'Nunca registrada'}</span>
                </span>
                <span className={`font-semibold ${p.situacao.estado === 'VENCIDA' ? 'text-bad' : p.situacao.estado === 'NESTA_PASSAGEM' ? 'text-warn' : 'text-ink-muted'}`}>{p.situacao.texto}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function Numero({ rotulo, valor, detalhe, alerta }: { rotulo: string; valor: string; detalhe: string; alerta?: boolean }) {
  return (
    <div className="stat-tile">
      <div className="stat-label">{rotulo}</div>
      <div className={`stat-value ${alerta ? 'text-bad' : ''}`}>{valor}</div>
      <div className="stat-unit">{detalhe}</div>
    </div>
  );
}

function CartaoTrilheiro({
  s,
  defeitos,
  prevPendentes,
  parado,
}: {
  s: SituacaoTrilheiro;
  defeitos: Defeito[];
  prevPendentes: number;
  parado?: { texto: string; ms: number; aindaParado: boolean; principal: string | null };
}) {
  const doTrilheiro = defeitos.filter((d) => !ehLobster(d));
  const daLobster = defeitos.filter(ehLobster);
  const parouAgora = defeitos.some((d) => d.gravidade === 'PAROU');
  const pct = s.dia ? Math.min(100, (s.dia / s.prazo) * 100) : 0;
  return (
    <div className={`card space-y-3 ${parouAgora ? 'border-bad' : ''}`} style={parouAgora ? { borderColor: 'var(--bad)' } : undefined}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-condensed text-3xl font-bold leading-none text-ink">{s.trilheiro}</div>
          <div className={`mt-1 text-sm font-semibold ${s.estado ? COR_PRAZO[s.estado] : 'text-ink-muted'}`}>{s.frase}</div>
        </div>
        {parouAgora ? <span className="badge badge-err">Parado agora</span> : s.naUsina ? <span className="badge badge-ok">Na usina</span> : <span className="badge badge-muted">{s.local ?? 'Fora da usina'}</span>}
      </div>
      {s.naUsina && (
        <div>
          <div className="flex justify-between text-xs text-ink-muted">
            <span>
              Dia {s.dia} de {s.prazo}
            </span>
            <span>dias úteis</span>
          </div>
          <div className="mt-1 h-2 rounded bg-surface-2">
            <div className="h-2 rounded" style={{ width: `${pct}%`, background: s.estado ? BARRA_PRAZO[s.estado] : 'var(--b4)' }} />
          </div>
        </div>
      )}
      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
        <div>
          <dt className="text-xs text-ink-muted">Chegada</dt>
          <dd className="font-mono">{diaMes(s.chegada)}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">Saída prevista</dt>
          <dd className="font-mono">{s.naUsina ? diaMes(s.saidaPrevista) : '—'}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">Defeitos abertos</dt>
          <dd>
            <b className={doTrilheiro.length ? 'text-warn' : ''}>{doTrilheiro.length}</b>
            {doTrilheiro.length > 0 && <span className="text-xs text-ink-muted"> · {doTrilheiro.map((d) => nomeDoDefeito(d.parte, d.item)).slice(0, 2).join(', ')}</span>}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">Lobster</dt>
          <dd>{daLobster.length ? <b className="text-warn">{daLobster.length} aberto{daLobster.length > 1 ? 's' : ''}</b> : 'Sem defeito'}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">Preventivas pendentes</dt>
          <dd>{prevPendentes ? <b className="text-warn">{prevPendentes}</b> : 'em dia'}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">Parado no mês</dt>
          <dd>
            {parado && parado.ms > 0 ? <b className={parado.aindaParado ? 'text-bad' : ''}>{parado.texto}</b> : '—'}
            {parado?.principal && <span className="block text-xs text-ink-muted">{parado.principal}</span>}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function LinhaDefeito({ d }: { d: Defeito }) {
  const agora = Date.now();
  const concluido = d.status === 'CONCLUIDO';
  const esperouPegar = d.assumidoEm ? d.assumidoEm.getTime() - d.lancadoEm.getTime() : agora - d.lancadoEm.getTime();
  const total = (concluido && d.concluidoEm ? d.concluidoEm.getTime() : agora) - d.lancadoEm.getTime();
  const situacao = concluido
    ? `Concluído por ${d.feitoPor ?? d.concluidoPorNome ?? '—'}, ${quandoFoi(d.concluidoEm)}`
    : d.status === 'AGUARDANDO_PECA'
      ? `Aguardando peça · com ${d.assumidoPorNome ?? '—'}`
      : d.status === 'ASSUMIDO'
        ? `Em andamento · com ${d.assumidoPorNome}`
        : 'Aguardando a manutenção';
  return (
    <Link href={`/admin/manutencao/defeito/${d.id}`} className="grid gap-2 px-4 py-3 hover:bg-surface-2 md:grid-cols-[64px_1fr_250px_110px] md:items-center">
      <div className="font-condensed text-2xl font-bold leading-none text-ink">{d.trilheiro}</div>
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <b className="text-ink">{nomeDoDefeito(d.parte, d.item)}</b>
          <span className={`badge ${concluido ? 'badge-ok' : (BADGE_GRAVIDADE[d.gravidade] ?? 'badge-muted')}`}>{concluido ? 'Concluído' : rotuloGravidade(d.gravidade as Gravidade)}</span>
          {d.audios.length > 0 && <span className="text-xs text-ink-muted">áudio</span>}
          {d.fotos.length > 0 && <span className="text-xs text-ink-muted">{d.fotos.length === 1 ? 'foto' : `${d.fotos.length} fotos`}</span>}
        </div>
        <div className="break-words text-sm text-ink-muted">{d.descricao}</div>
        <div className="text-xs text-ink-muted">
          Relatado por {d.lancadoPorNome}, {quandoFoi(d.lancadoEm)}
        </div>
      </div>
      <div className="text-sm">
        <div className={concluido ? 'text-ok' : d.status === 'ABERTO' ? 'text-warn' : 'text-ink'}>{situacao}</div>
        <div className="text-xs text-ink-muted">
          {d.assumidoEm ? `Assumido em ${formatarDuracao(esperouPegar)}` : `Aguardando há ${formatarDuracao(esperouPegar)}`}
          {concluido ? ` · levou ${formatarDuracao(total)} no total` : ` · aberto há ${formatarDuracao(total)}`}
        </div>
      </div>
      <span className="btn h-9 justify-self-start text-sm md:justify-self-end">Ver ficha</span>
    </Link>
  );
}

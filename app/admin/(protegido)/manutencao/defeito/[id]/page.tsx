import Link from 'next/link';
import { notFound } from 'next/navigation';
import { diaHora } from '@/components/manutencao/formato';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { defeitoPorId, historicoDaParte, servicosDoDefeito } from '@/lib/services/manutencaoTrilheiro';
import { formatarDuracao } from '@/lib/domain/manutencaoExtras';
import { RESULTADOS, formatarMinutos, formatarQuantidade, nomeDaCausa, nomeDaOrigem, nomeDoDefeito, rotuloGravidade, type Gravidade, type TrilheiroManut } from '@/lib/domain/manutencaoTrilheiro';

export const dynamic = 'force-dynamic';

const BADGE_RESULTADO: Record<string, string> = { RESOLVIDO: 'badge-ok', PARCIAL: 'badge-warn', AGUARDANDO_PECA: 'badge-info' };

/** Ficha do defeito para o Administrativo: o relato, o caminho até arrumar, cada serviço com peças e quem fez. */
export default async function FichaDefeitoAdmin({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const d = await defeitoPorId(id);
  if (!d) notFound();
  const [servicos, hist] = await Promise.all([servicosDoDefeito(d.id), historicoDaParte(d.trilheiro as TrilheiroManut, d.parte, d.id, d.item)]);
  const concluido = d.status === 'CONCLUIDO';
  const agora = Date.now();
  const passos: { quando: Date | null; texto: string; detalhe?: string }[] = [
    { quando: d.lancadoEm, texto: `Relatado por ${d.lancadoPorNome}`, detalhe: rotuloGravidade(d.gravidade as Gravidade) },
    {
      quando: d.assumidoEm,
      texto: d.assumidoEm ? `${d.assumidoPorNome} pegou para arrumar` : 'Ninguém pegou ainda',
      detalhe: d.assumidoEm ? `${formatarDuracao(d.assumidoEm.getTime() - d.lancadoEm.getTime())} depois do relato` : `esperando há ${formatarDuracao(agora - d.lancadoEm.getTime())}`,
    },
    ...servicos.map((s) => ({
      quando: s.feitoEm,
      texto: `${RESULTADOS.find((r) => r.id === s.resultado)?.nome ?? s.resultado}: registrado por ${s.lancadoPorNome}`,
      detalhe: s.minutos ? `${formatarMinutos(s.minutos)} de serviço` : undefined,
    })),
  ];
  if (concluido) passos.push({ quando: d.concluidoEm, texto: `Fechado por ${d.concluidoPorNome ?? d.feitoPor}`, detalhe: d.concluidoEm ? `${formatarDuracao(d.concluidoEm.getTime() - d.lancadoEm.getTime())} do relato até fechar` : undefined });

  return (
    <main className="mx-auto w-full max-w-4xl space-y-5">
      <Link href="/admin/manutencao" className="text-sm text-ink-muted underline">
        ← Manutenção dos trilheiros
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-widest text-ink-muted">Defeito · {d.trilheiro}</div>
          <h1 className="font-condensed text-3xl font-bold uppercase tracking-wide text-ink">{nomeDoDefeito(d.parte, d.item)}</h1>
        </div>
        <span className={`badge ${concluido ? 'badge-ok' : d.status === 'AGUARDANDO_PECA' ? 'badge-info' : d.status === 'ASSUMIDO' ? 'badge-warn' : 'badge-err'}`}>
          {concluido ? 'Arrumado' : d.status === 'AGUARDANDO_PECA' ? 'Esperando peça' : d.status === 'ASSUMIDO' ? 'Em serviço' : 'Ninguém pegou ainda'}
        </span>
      </div>

      <section className="card space-y-3">
        <h2 className="card-title">O que relataram</h2>
        <p className="text-lg text-ink">&ldquo;{d.descricao}&rdquo;</p>
        <p className="text-sm text-ink-muted">
          {d.lancadoPorNome} · {diaHora(d.lancadoEm)} · {rotuloGravidade(d.gravidade as Gravidade)}
        </p>
        {d.audios.map((a) => (
          <audio key={a.id} controls preload="metadata" src={`/manutencao/audio/${a.id}`} className="w-full" aria-label={`Áudio do relato, ${a.segundos} segundos`} />
        ))}
        {d.fotos.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2">
            {d.fotos.map((f) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={f.id} src={`/manutencao/foto/${f.id}`} alt={`Foto do defeito no ${nomeDoDefeito(d.parte, d.item)}`} className="w-full rounded-lg" />
            ))}
          </div>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="card-title">Caminho até arrumar</h2>
        <ol className="space-y-3">
          {passos.map((p, i) => (
            <li key={i} className="flex gap-3 text-sm">
              <span className="w-28 shrink-0 font-mono text-ink-muted">{p.quando ? diaHora(p.quando) : '—'}</span>
              <span>
                <b className="text-ink">{p.texto}</b>
                {p.detalhe && <span className="block text-xs text-ink-muted">{p.detalhe}</span>}
              </span>
            </li>
          ))}
        </ol>
      </section>

      {servicos.length > 0 ? (
        <section className="space-y-3">
          <h2 className="section-title">{servicos.length === 1 ? 'Serviço feito' : `Serviços feitos (${servicos.length})`}</h2>
          {servicos.map((s) => (
            <article key={s.id} className="card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`badge ${BADGE_RESULTADO[s.resultado] ?? 'badge-muted'}`}>{RESULTADOS.find((r) => r.id === s.resultado)?.nome ?? s.resultado}</span>
                <span className="text-sm text-ink-muted">
                  {diaHora(s.feitoEm)}
                  {s.minutos ? ` · ${formatarMinutos(s.minutos)}` : ''}
                  {s.inicio && s.fim ? ` (${s.inicio} às ${s.fim})` : ''}
                </span>
              </div>
              <p className="text-ink">{s.servico}</p>
              {s.audios.map((a) => (
                <audio key={a.id} controls preload="metadata" src={`/manutencao/audio/${a.id}`} className="w-full" aria-label={`Áudio de quem arrumou, ${a.segundos} segundos`} />
              ))}
              <dl className="grid gap-2 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-ink-muted">Quem fez</dt>
                  <dd className="font-semibold">{s.pessoas.join(', ')}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">Causa</dt>
                  <dd>{s.causa ? nomeDaCausa(s.causa) : 'não informada'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">Registrado por</dt>
                  <dd>{s.lancadoPorNome}</dd>
                </div>
              </dl>
              {s.pecas.length > 0 && (
                <div className="tbl-cards overflow-hidden rounded-lg">
                  <table className="w-full text-sm">
                    <thead>
                      <tr>
                        <th className="p-2 text-left">Peça</th>
                        <th className="p-2 text-left">Quantidade</th>
                        <th className="p-2 text-left">De onde veio</th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.pecas.map((p) => (
                        <tr key={p.id}>
                          <td data-label="Peça" className="p-2">{p.nome}</td>
                          <td data-label="Quantidade" className="p-2 font-mono">
                            {formatarQuantidade(p.quantidade)} {p.unidade}
                          </td>
                          <td data-label="De onde veio" className="p-2">{nomeDaOrigem(p.origem)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {s.fotos.length > 0 && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {s.fotos.map((f) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={f.id} src={`/manutencao/foto/${f.id}`} alt="Foto do serviço feito" className="w-full rounded-lg" />
                  ))}
                </div>
              )}
            </article>
          ))}
        </section>
      ) : (
        concluido &&
        d.servico && (
          <section className="card space-y-2">
            <h2 className="card-title">O que foi feito</h2>
            <p className="text-ink">{d.servico}</p>
            {d.pecas && <p className="text-sm text-ink-muted">Peças: {d.pecas}</p>}
          </section>
        )
      )}

      <section className="card text-sm">
        <b>
          {nomeDoDefeito(d.parte, d.item)} do {d.trilheiro}:
        </b>{' '}
        {hist.total} {hist.total === 1 ? 'defeito' : 'defeitos'} em {hist.ano}.
        {hist.ultimo ? ` Antes deste: ${diaHora(hist.ultimo.lancadoEm)}, "${hist.ultimo.descricao.slice(0, 100)}"${hist.ultimo.feitoPor ? `, feito por ${hist.ultimo.feitoPor}` : ''}.` : ' É o primeiro registro desta parte.'}
      </section>
    </main>
  );
}

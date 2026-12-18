import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AtualizarAuto } from '@/components/AtualizarAuto';
import { IconeCheck, IconeVoltar } from '@/components/icones/Icones';
import { diaHora, quandoFoi } from '@/components/manutencao/formato';
import { ConcluirDefeito } from '@/components/manutencao/ConcluirDefeito';
import { requireManutencao, podeAtender, podeTudo } from '@/lib/services/requireManutencao';
import { defeitoPorId, historicoDaParte } from '@/lib/services/manutencaoTrilheiro';
import { formatarMinutos, nomeDoDefeito, rotuloGravidade, type Gravidade, type TrilheiroManut } from '@/lib/domain/manutencaoTrilheiro';
import { apagarDefeitoAction, assumirDefeitoAction } from '../../actions';

export const dynamic = 'force-dynamic';

export default async function PaginaDefeito({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ novo?: string }> }) {
  const sessao = await requireManutencao();
  const { id } = await params;
  const { novo } = await searchParams;
  const d = await defeitoPorId(id);
  if (!d) notFound();
  const atende = podeAtender(sessao.role);
  const hist = atende ? await historicoDaParte(d.trilheiro as TrilheiroManut, d.parte, d.id, d.item) : null;
  const concluido = d.status === 'CONCLUIDO';
  const podeApagar = sessao.role === 'DONO' || (d.status === 'ABERTO' && (podeTudo(sessao.role) || d.lancadoPorId === sessao.userId));

  return (
    <main className="mt-corpo mt-corpo--estreito">
      {!concluido && <AtualizarAuto segundos={30} />}
      <div className="mt-cabeca">
        <div className="mt-cabeca-esq">
          <Link href={`/manutencao/trilheiro/${d.trilheiro}`} className="mt-voltar" aria-label={`Voltar para o ${d.trilheiro}`}>
            <IconeVoltar size={20} strokeWidth={2.4} />
          </Link>
          <div>
            <span className={`mt-kicker ${atende ? 'mt-kicker--roxo' : ''}`}>Defeito · {d.trilheiro}</span>
            <h1 className="mt-titulo">{nomeDoDefeito(d.parte, d.item)}</h1>
          </div>
        </div>
        <span className={`mt-pill mt-pill--${concluido ? 'CONCLUIDO' : d.gravidade}`}>{concluido ? 'Resolvido' : rotuloGravidade(d.gravidade as Gravidade)}</span>
      </div>

      {novo && (
        <div className="mt-aviso mt-aviso--OK" role="status">
          <IconeCheck size={20} strokeWidth={2.6} /> Enviado para a manutenção. Você recebe aviso quando alguém assumir e quando resolver.
        </div>
      )}

      <section className="mt-card mt-defeito-card">
        <p className="mt-citacao">&ldquo;{d.descricao}&rdquo;</p>
        <span className="mt-meta">
          {d.lancadoPorNome} · {diaHora(d.lancadoEm)}
          {d.fotos.length > 0 && ` · ${d.fotos.length} ${d.fotos.length === 1 ? 'foto' : 'fotos'}`}
        </span>
        {d.fotos.map((f) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={f.id} className="mt-foto" src={`/manutencao/foto/${f.id}`} alt={`Foto do defeito no ${nomeDoDefeito(d.parte, d.item)}`} style={{ marginTop: 10 }} />
        ))}
        <div className="mt-tempo">
          <div className="mt-tempo-passo">
            <div className="mt-tempo-trilho">
              <span className="mt-tempo-bola" />
              <span className={`mt-tempo-linha ${d.assumidoEm ? '' : 'mt-tempo-linha--cinza'}`} />
            </div>
            <span>
              Recebido <span className="mt-txt--suave">· {quandoFoi(d.lancadoEm)}</span>
            </span>
          </div>
          <div className="mt-tempo-passo">
            <div className="mt-tempo-trilho">
              <span className={`mt-tempo-bola ${d.assumidoEm ? '' : 'mt-tempo-bola--cinza'}`} />
              <span className={`mt-tempo-linha ${concluido ? '' : 'mt-tempo-linha--cinza'}`} />
            </div>
            <span className={d.assumidoEm ? '' : 'mt-txt--suave'}>
              {d.assumidoEm ? (
                <>
                  Assumido por <b>{d.assumidoPorNome}</b> <span className="mt-txt--suave">· {quandoFoi(d.assumidoEm)}</span>
                </>
              ) : (
                'Ninguém assumiu ainda'
              )}
            </span>
          </div>
          <div className="mt-tempo-passo">
            <div className="mt-tempo-trilho">
              <span className={`mt-tempo-bola ${concluido ? '' : d.assumidoEm ? 'mt-tempo-bola--vazia' : 'mt-tempo-bola--cinza'}`} />
            </div>
            <span className={concluido ? '' : d.assumidoEm ? 'mt-txt--PERTO' : 'mt-txt--suave'}>
              {concluido ? (
                <>
                  Resolvido por <b>{d.feitoPor}</b> <span className="mt-txt--suave">· {quandoFoi(d.concluidoEm)}</span>
                </>
              ) : d.assumidoEm ? (
                'Em serviço'
              ) : (
                'Resolvido'
              )}
            </span>
          </div>
        </div>
      </section>

      {concluido && (
        <section className="mt-card mt-form" style={{ gap: 10 }}>
          <span className="mt-secao-rotulo">O que foi feito</span>
          <p className="mt-citacao">{d.servico}</p>
          {d.pecas && (
            <p className="mt-sub">
              <b className="mt-txt--OK">Peças:</b> {d.pecas}
            </p>
          )}
          <div className="mt-stats" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            <div className="mt-stat">
              <b>{formatarMinutos(d.minutos)}</b>
              <span>tempo</span>
            </div>
            <div className="mt-stat">
              <b>{d.concluidoPorNome}</b>
              <span>registrou</span>
            </div>
          </div>
        </section>
      )}

      {hist && (
        <div className="mt-aviso mt-aviso--roxo">
          <span>
            <b>{nomeDoDefeito(d.parte, d.item)} do {d.trilheiro}:</b> {hist.total} {hist.total === 1 ? 'defeito' : 'defeitos'} em {hist.ano}.
            {hist.ultimo
              ? ` Antes deste: ${diaHora(hist.ultimo.lancadoEm)}, "${hist.ultimo.descricao.slice(0, 80)}"${hist.ultimo.feitoPor ? `, feito por ${hist.ultimo.feitoPor}` : ''}.`
              : ' É o primeiro registro desta parte.'}
          </span>
        </div>
      )}

      {atende && d.status === 'ABERTO' && (
        <form action={assumirDefeitoAction}>
          <input type="hidden" name="id" value={d.id} />
          <button type="submit" className="mt-btn mt-btn--roxo mt-btn--cheio">
            Assumir este defeito
          </button>
        </form>
      )}

      {atende && !concluido && <ConcluirDefeito id={d.id} nome={sessao.nome} assumidoPor={d.assumidoPorNome} />}

      {podeApagar && (
        <form action={apagarDefeitoAction}>
          <input type="hidden" name="id" value={d.id} />
          <button type="submit" className="mt-btn mt-btn--perigo mt-btn--pequeno">
            Apagar (lancei errado)
          </button>
        </form>
      )}
    </main>
  );
}

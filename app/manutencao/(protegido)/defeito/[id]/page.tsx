import { BotaoSegurar } from '@/components/BotaoSegurar';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AtualizarAuto } from '@/components/AtualizarAuto';
import { IconeCheck, IconeVoltar } from '@/components/icones/Icones';
import { diaHora, quandoFoi } from '@/components/manutencao/formato';
import { TerminarServico } from '@/components/manutencao/TerminarServico';
import { requireManutencao, podeAtender, podeTudo } from '@/lib/services/requireManutencao';
import { defeitoPorId, historicoDaParte, pecasSugeridas, pessoasDaManutencao, servicosDoDefeito } from '@/lib/services/manutencaoTrilheiro';
import { RESULTADOS, formatarMinutos, formatarQuantidade, nomeDaCausa, nomeDaOrigem, nomeDoDefeito, rotuloGravidade, tempoSugerido, type Gravidade, type TrilheiroManut } from '@/lib/domain/manutencaoTrilheiro';
import { apagarDefeitoAction, assumirDefeitoAction, devolverDefeitoAction, pecaChegouAction } from '../../actions';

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
  const aguardando = d.status === 'AGUARDANDO_PECA';
  const [servicos, pessoas, sugestoes] = await Promise.all([
    servicosDoDefeito(d.id),
    atende && !concluido ? pessoasDaManutencao() : Promise.resolve([] as string[]),
    atende && !concluido ? pecasSugeridas() : Promise.resolve([] as string[]),
  ]);
  // O tempo do serviço conta de quando pegou, ou de quando registrou a última parte do serviço.
  const ultimoInicio = servicos.length ? servicos[servicos.length - 1].feitoEm : d.assumidoEm;
  const podeApagar = sessao.role === 'DONO' || (d.status === 'ABERTO' && (podeTudo(sessao.role) || d.lancadoPorId === sessao.userId));

  const podeDevolver = atende && d.status === 'ASSUMIDO' && servicos.length === 0 && (d.assumidoPorId === sessao.userId || podeTudo(sessao.role));

  return (
    <main className="mt-corpo mt-corpo--estreito">
      {!concluido && <AtualizarAuto segundos={30} />}
      <div className="mt-cabeca">
        <div className="mt-cabeca-esq">
          <Link href={atende ? '/manutencao' : `/manutencao/trilheiro/${d.trilheiro}`} className="mt-voltar" aria-label="Voltar">
            <IconeVoltar size={20} strokeWidth={2.4} />
          </Link>
          <div>
            <span className={`mt-kicker ${atende ? 'mt-kicker--roxo' : ''}`}>Defeito · {d.trilheiro}</span>
            <h1 className="mt-titulo">{nomeDoDefeito(d.parte, d.item)}</h1>
          </div>
        </div>
        <span className={`mt-pill mt-pill--${concluido ? 'CONCLUIDO' : aguardando ? 'AVISO' : d.gravidade}`}>{concluido ? 'Concluído' : aguardando ? 'Aguardando peça' : rotuloGravidade(d.gravidade as Gravidade)}</span>
      </div>

      {novo && (
        <div className="mt-aviso mt-aviso--OK" role="status">
          <IconeCheck size={20} strokeWidth={2.6} /> Enviado para a manutenção. Você recebe aviso quando o serviço for assumido e concluído.
        </div>
      )}

      <section className="mt-card mt-defeito-card">
        <p className="mt-citacao">&ldquo;{d.descricao}&rdquo;</p>
        <span className="mt-meta">
          {d.lancadoPorNome} · {diaHora(d.lancadoEm)}
          {d.fotos.length > 0 && ` · ${d.fotos.length} ${d.fotos.length === 1 ? 'foto' : 'fotos'}`}
        </span>
        {d.audios.map((a) => (
          <div key={a.id} className="mt-audio" style={{ marginTop: 10 }}>
            <audio controls preload="metadata" src={`/manutencao/audio/${a.id}`} aria-label={`Áudio do relato, ${a.segundos} segundos`} />
            <span className="mt-meta">Áudio · {a.segundos < 60 ? `${a.segundos} s` : `${Math.floor(a.segundos / 60)} min ${a.segundos % 60} s`}</span>
          </div>
        ))}
        {d.fotos.map((f) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={f.id} className="mt-foto" src={`/manutencao/foto/${f.id}`} alt={`Foto do defeito no ${nomeDoDefeito(d.parte, d.item)}`} style={{ marginTop: 10 }} />
        ))}
        <LinhaDoTempo d={d} servicos={servicos} />
      </section>

      {servicos.length > 0 && (
        <section className="mt-form" style={{ gap: 10 }} aria-labelledby="servicos">
          <span id="servicos" className="mt-secao-rotulo">
            {servicos.length === 1 ? 'Serviço feito' : `Serviços feitos: ${servicos.length}`}
          </span>
          {servicos.map((sv) => (
            <article key={sv.id} className="mt-servico">
              <div className="mt-servico-topo">
                <span className={`mt-pill mt-pill--${sv.resultado === 'RESOLVIDO' ? 'CONCLUIDO' : sv.resultado === 'AGUARDANDO_PECA' ? 'AVISO' : 'RESTRICAO'}`}>
                  {RESULTADOS.find((r) => r.id === sv.resultado)?.nome ?? sv.resultado}
                </span>
                <span className="mt-meta">
                  {diaHora(sv.feitoEm)}
                  {sv.minutos ? ` · ${formatarMinutos(sv.minutos)}` : ''}
                  {sv.inicio && sv.fim ? ` (${sv.inicio} às ${sv.fim})` : ''}
                </span>
              </div>
              <p className="mt-citacao" style={{ margin: 0 }}>{sv.servico}</p>
              {sv.audios.map((a) => (
                <div key={a.id} className="mt-audio">
                  <audio controls preload="metadata" src={`/manutencao/audio/${a.id}`} aria-label={`Áudio de quem fez o serviço, ${a.segundos} segundos`} />
                </div>
              ))}
              <span className="mt-meta">
                Feito por <b className="mt-txt--OK">{sv.pessoas.join(', ')}</b>
                {sv.causa ? ` · Causa: ${nomeDaCausa(sv.causa)}` : ''} · registrado por {sv.lancadoPorNome}
              </span>
              {sv.pecas.length > 0 && (
                <table className="mt-tabela-pecas">
                  <thead>
                    <tr>
                      <th>Peça</th>
                      <th>Qtd.</th>
                      <th>Origem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sv.pecas.map((pc) => (
                      <tr key={pc.id}>
                        <td>{pc.nome}</td>
                        <td className="num">
                          {formatarQuantidade(pc.quantidade)} {pc.unidade}
                        </td>
                        <td>{nomeDaOrigem(pc.origem)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {sv.fotos.map((f) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={f.id} className="mt-foto" src={`/manutencao/foto/${f.id}`} alt="Foto do serviço feito" />
              ))}
            </article>
          ))}
        </section>
      )}

      {concluido && servicos.length === 0 && (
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
        <form action={assumirDefeitoAction} className="mt-proximo">
          <input type="hidden" name="id" value={d.id} />
          <button type="submit" className="mt-btn mt-btn--cheio">
            Assumir serviço
          </button>
          <span className="mt-meta" style={{ textAlign: 'center' }}>
            Quem relatou é avisado de que você assumiu.
          </span>
        </form>
      )}

      {atende && aguardando && (
        <form action={pecaChegouAction} className="mt-proximo">
          <input type="hidden" name="id" value={d.id} />
          <button type="submit" className="mt-btn mt-btn--cheio">
            Peça recebida
          </button>
          <span className="mt-meta" style={{ textAlign: 'center' }}>
            O serviço volta para “Em andamento”.
          </span>
        </form>
      )}

      {atende && d.status === 'ASSUMIDO' && (
        <TerminarServico
          id={d.id}
          parte={d.parte}
          item={d.item}
          nome={sessao.nome}
          assumidoPor={d.assumidoPorNome}
          pessoas={pessoas}
          pecasSugeridas={sugestoes}
          tempo={tempoSugerido(ultimoInicio, new Date())}
        />
      )}

      {podeDevolver && (
        <form action={devolverDefeitoAction} className="mt-form" style={{ gap: 6 }}>
          <input type="hidden" name="id" value={d.id} />
          <button type="submit" className="mt-btn mt-btn--sec mt-btn--cheio">
            {d.assumidoPorId === sessao.userId ? 'Devolver para a fila' : `Retirar de ${d.assumidoPorNome}`}
          </button>
          <span className="mt-meta" style={{ textAlign: 'center' }}>
            Use se assumiu por engano. O defeito volta para &ldquo;Pendentes&rdquo;.
          </span>
        </form>
      )}

      {podeApagar && (
        <form action={apagarDefeitoAction}>
          <input type="hidden" name="id" value={d.id} />
          <BotaoSegurar className="mt-btn mt-btn--perigo mt-btn--pequeno">Segure para excluir relato</BotaoSegurar>
        </form>
      )}
    </main>
  );
}

type Servicos = Awaited<ReturnType<typeof servicosDoDefeito>>;
type DefeitoTela = NonNullable<Awaited<ReturnType<typeof defeitoPorId>>>;

/** O caminho do defeito: quem relatou, quem pegou, se está esperando peça e quem arrumou. */
function LinhaDoTempo({ d, servicos }: { d: DefeitoTela; servicos: Servicos }) {
  const concluido = d.status === 'CONCLUIDO';
  const esperando = d.status === 'AGUARDANDO_PECA' ? [...servicos].reverse().find((s) => s.resultado === 'AGUARDANDO_PECA') : undefined;
  const passos: { titulo: React.ReactNode; quando?: string; estado: 'feito' | 'agora' | 'depois' }[] = [
    { titulo: <>Relatado por <b>{d.lancadoPorNome}</b></>, quando: quandoFoi(d.lancadoEm), estado: 'feito' },
    d.assumidoEm
      ? { titulo: <><b>{d.assumidoPorNome}</b> assumiu o serviço</>, quando: quandoFoi(d.assumidoEm), estado: 'feito' }
      : { titulo: 'Aguardando a manutenção assumir', estado: 'agora' },
  ];
  if (d.status === 'AGUARDANDO_PECA') passos.push({ titulo: 'Aguardando peça', quando: esperando ? `desde ${quandoFoi(esperando.feitoEm)}` : undefined, estado: 'agora' });
  else if (d.status === 'ASSUMIDO') passos.push({ titulo: 'Em andamento', quando: servicos.length ? `${servicos.length} ${servicos.length === 1 ? 'registro' : 'registros'} até agora` : undefined, estado: 'agora' });
  passos.push(concluido ? { titulo: <>Concluído por <b>{d.feitoPor ?? d.concluidoPorNome}</b></>, quando: quandoFoi(d.concluidoEm), estado: 'feito' } : { titulo: 'Concluído', estado: 'depois' });
  return (
    <div className="mt-linha-tempo">
      {passos.map((p, i) => (
        <div key={i} className="mt-lt-passo">
          <div className="mt-lt-trilho">
            <span className={`mt-lt-bola ${p.estado === 'agora' ? 'mt-lt-bola--agora' : p.estado === 'depois' ? 'mt-lt-bola--depois' : ''}`} />
            {i < passos.length - 1 && <span className={`mt-lt-linha ${passos[i + 1].estado === 'feito' ? '' : 'mt-lt-linha--cinza'}`} />}
          </div>
          <div className={`mt-lt-texto ${p.estado === 'depois' ? 'mt-txt--suave' : p.estado === 'agora' ? 'mt-txt--RESTRICAO' : ''}`}>
            <div>{p.titulo}</div>
            {p.quando && <span>{p.quando}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

import { BotaoSegurar } from '@/components/BotaoSegurar';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AtualizarAuto } from '@/components/AtualizarAuto';
import { IconeCheck, IconeMais, IconeRelogio, IconeVoltar } from '@/components/icones/Icones';
import { diaCurto, diaHora, quandoFoi } from '@/components/manutencao/formato';
import { NovoPlano, RegistrarFeita } from '@/components/manutencao/Preventivas';
import { requireManutencao, podeAtender } from '@/lib/services/requireManutencao';
import { hojeSP } from '@/lib/services/relatorioSetor';
import { defeitosAtuais, ehTrilheiro, fichaDoTrilheiro, preventivas, situacaoDosTrilheiros, type Defeito } from '@/lib/services/manutencaoTrilheiro';
import { formatarMinutos, nomeDoDefeito, regraDoPlano, rotuloGravidade, type Gravidade } from '@/lib/domain/manutencaoTrilheiro';
import { desativarPlanoAction } from '../../actions';

export const dynamic = 'force-dynamic';

export default async function PaginaTrilheiro({ params }: { params: Promise<{ cod: string }> }) {
  const sessao = await requireManutencao();
  const { cod } = await params;
  if (!ehTrilheiro(cod)) notFound();
  const atende = podeAtender(sessao.role);
  const situacoes = await situacaoDosTrilheiros();
  const s = situacoes.find((x) => x.trilheiro === cod);
  if (!s) notFound();
  const [defeitos, prevs, ficha] = await Promise.all([
    defeitosAtuais({ trilheiro: cod, diasConcluidos: 7 }),
    atende ? preventivas(situacoes, cod) : Promise.resolve([]),
    atende ? fichaDoTrilheiro(cod) : Promise.resolve(null),
  ]);
  const abertos = defeitos.filter((d) => d.status !== 'CONCLUIDO');
  const resolvidos = defeitos.filter((d) => d.status === 'CONCLUIDO');
  const hoje = hojeSP();

  return (
    <main className={`mt-corpo ${atende ? '' : 'mt-corpo--estreito'}`}>
      <AtualizarAuto segundos={30} />
      <div className="mt-cabeca">
        <div className="mt-cabeca-esq">
          <Link href="/manutencao" className="mt-voltar" aria-label="Voltar">
            <IconeVoltar size={20} strokeWidth={2.4} />
          </Link>
          <div>
            <span className="mt-kicker">{atende ? 'Ficha do trilheiro' : 'Acompanhar'}</span>
            <h1 className="mt-titulo mt-titulo--grande">{cod}</h1>
          </div>
        </div>
        <span className={`mt-pill mt-pill--${s.estado ?? 'neutro'}`}>{s.naUsina ? `Na usina · dia ${s.dia} de ${s.prazo} · ${s.frase.toLowerCase()}` : s.frase}</span>
      </div>

      {s.naUsina && s.estado !== 'OK' && (
        <div className={`mt-aviso mt-aviso--${s.estado}`}>
          <IconeRelogio size={22} strokeWidth={2.2} />
          <span>
            <b>
              Dia {s.dia} de {s.prazo} na usina.
            </b>{' '}
            Chegou em {diaCurto(s.chegada)}. {s.frase}.
          </span>
        </div>
      )}

      <div className={atende ? 'mt-colunas' : 'mt-form'}>
        <section className={atende ? 'mt-painel mt-col-grande' : 'mt-form'} aria-labelledby="abertos">
          <div className="mt-cabeca">
            <h2 id="abertos" className="mt-h2">
              {abertos.length === 0 ? 'Nenhum defeito aberto' : `${abertos.length} ${abertos.length === 1 ? 'defeito aberto' : 'defeitos abertos'}`}
            </h2>
            <div className="mt-chips">
              <Link href={`/manutencao/relatar?t=${cod}`} className="mt-btn mt-btn--pequeno">
                <IconeMais size={16} strokeWidth={2.6} /> Relatar defeito
              </Link>
              <Link href={`/manutencao/relatar?t=${cod}&p=LOBSTER`} className="mt-btn mt-btn--sec mt-btn--pequeno">
                <IconeMais size={16} strokeWidth={2.6} /> Lobster
              </Link>
            </div>
          </div>
          {abertos.length === 0 && <p className="mt-vazio">Nenhum defeito aberto no {cod}. Se encontrar um problema, toque em Relatar defeito.</p>}
          {abertos.map((d) => (
            <CartaoDefeito key={d.id} d={d} />
          ))}
          {resolvidos.length > 0 && (
            <>
              <span className="mt-secao-rotulo" style={{ marginTop: 6 }}>
                Resolvidos nos últimos 7 dias
              </span>
              {resolvidos.map((d) => (
                <Link key={d.id} href={`/manutencao/defeito/${d.id}`} className="mt-aviso mt-aviso--OK" style={{ color: 'inherit' }}>
                  <IconeCheck size={20} strokeWidth={2.6} className="mt-txt--OK" />
                  <span style={{ display: 'flex', flexDirection: 'column' }}>
                    <b>{d.descricao}</b>
                    <span className="mt-meta">
                      {nomeDoDefeito(d.parte, d.item)} · feito por {d.feitoPor} em {diaHora(d.concluidoEm)}
                      {d.minutos ? ` · ${formatarMinutos(d.minutos)}` : ''}
                    </span>
                  </span>
                </Link>
              ))}
            </>
          )}
        </section>

        {atende && (
          <section className="mt-painel mt-col-lado" id="preventivas" aria-labelledby="titulo-prev">
            <h2 id="titulo-prev" className="mt-h2">
              Preventivas do {cod}
            </h2>
            <span className="mt-meta">Por dias, sem horímetro. &quot;Nesta passagem&quot; vence antes do trilheiro sair da usina.</span>
            {prevs.length === 0 && <p className="mt-vazio">Nenhuma preventiva cadastrada para o {cod}. Cadastre abaixo: troca de óleo, filtros, revisão do gerador, conferência de mangueiras.</p>}
            {prevs.map((p) => (
              <div key={p.id} className="mt-card mt-form" style={{ gap: 8, padding: 12 }}>
                <div className="mt-prev-linha" style={{ padding: 0, background: 'transparent' }}>
                  <span className={`mt-ponto mt-cor--${p.situacao.estado}`} />
                  <span className="mt-prev-texto">
                    <b>{p.nome}</b>
                    <span>
                      {regraDoPlano(p.intervaloDias)}
                      {p.ultima ? ` · última ${diaCurto(p.ultima)}${p.ultimaPor ? ` por ${p.ultimaPor}` : ''}` : ''}
                    </span>
                  </span>
                  <span className={`mt-prev-quando mt-txt--${p.situacao.estado}`}>{p.situacao.texto}</span>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <RegistrarFeita planoId={p.id} hoje={hoje} nome={sessao.nome} />
                  </div>
                  <form action={desativarPlanoAction}>
                    <input type="hidden" name="id" value={p.id} />
                    <BotaoSegurar className="mt-btn mt-btn--perigo mt-btn--pequeno" rotuloAcessivel={`Remover a preventiva ${p.nome}`}>
                      Segure para remover
                    </BotaoSegurar>
                  </form>
                </div>
              </div>
            ))}
            <NovoPlano trilheiro={cod} />
          </section>
        )}
      </div>

      {ficha && (
        <>
          <section className="mt-painel" aria-labelledby="partes">
            <h2 id="partes" className="mt-h2">
              Estado das partes
            </h2>
            <div className="mt-partes">
              {ficha.partes.map((p) => (
                <div key={p.id} className={`mt-parte ${p.pior ? `mt-parte--${p.pior}` : ''}`}>
                  <span className="mt-parte-nome">
                    <span className={`mt-ponto mt-cor--${p.pior ?? 'OK'}`} />
                    {p.nome}
                  </span>
                  <span className={`mt-parte-estado mt-txt--${p.pior ?? 'OK'}`}>{p.pior ? `${rotuloGravidade(p.pior as Gravidade, true)} · ${p.texto}` : p.texto}</span>
                  <span className="mt-parte-ano">
                    {p.noAno} {p.noAno === 1 ? 'defeito' : 'defeitos'} em {ficha.ano}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <div className="mt-numeros">
            <div className="mt-numero">
              <b>{ficha.numeros.defeitosAno}</b>
              <span>defeitos em {ficha.ano}</span>
            </div>
            <div className="mt-numero">
              <b className={ficha.numeros.parteMaisProblema ? 'mt-txt--PAROU' : 'mt-txt--suave'}>{ficha.numeros.parteMaisProblema?.nome ?? '—'}</b>
              <span>{ficha.numeros.parteMaisProblema ? `parte com mais defeitos · ${ficha.numeros.parteMaisProblema.vezes}` : 'parte com mais defeitos'}</span>
            </div>
            <div className="mt-numero">
              <b className="mt-txt--roxo">{ficha.numeros.preventivasAno}</b>
              <span>preventivas feitas no ano</span>
            </div>
            <div className="mt-numero">
              <b className="mt-txt--OK">{formatarMinutos(ficha.numeros.minutosAno || null)}</b>
              <span>tempo de serviço no ano</span>
            </div>
          </div>

          <section className="mt-painel" aria-labelledby="historico">
            <div className="mt-cabeca">
              <h2 id="historico" className="mt-h2">
                Histórico do {cod}
              </h2>
              <span className="mt-meta">Quem lançou e quem fez, em cada registro</span>
            </div>
            {ficha.historico.length === 0 ? (
              <p className="mt-vazio">Ainda não há registros. Os defeitos e as preventivas aparecem aqui conforme forem lançados.</p>
            ) : (
              <div className="mt-tabela-caixa">
                <table className="mt-tabela">
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Tipo</th>
                      <th>O que</th>
                      <th>Lançou</th>
                      <th>Fez</th>
                      <th>Tempo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ficha.historico.map((h, i) => (
                      <tr key={i}>
                        <td className="mt-txt--suave">{diaCurto(h.quando)}</td>
                        <td>
                          <b className={h.tipo === 'PREVENTIVA' ? 'mt-txt--roxo' : 'mt-txt--PAROU'}>{h.tipo === 'PREVENTIVA' ? 'Preventiva' : 'Defeito'}</b>
                        </td>
                        <td>
                          {h.href ? <Link href={h.href}>{h.oque}</Link> : h.oque}
                          {h.status === 'ABERTO' && <span className="mt-txt--suave"> · pendente</span>}
                          {h.status === 'ASSUMIDO' && <span className="mt-txt--suave"> · em andamento</span>}
                          {h.status === 'AGUARDANDO_PECA' && <span className="mt-txt--suave"> · aguardando peça</span>}
                        </td>
                        <td>{h.lancou}</td>
                        <td>{h.fez ?? '—'}</td>
                        <td className="mt-txt--suave">{formatarMinutos(h.minutos)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}

function CartaoDefeito({ d }: { d: Defeito }) {
  const g = d.gravidade as Gravidade;
  return (
    <Link href={`/manutencao/defeito/${d.id}`} className={`mt-card mt-card-link mt-defeito-card ${g === 'PAROU' ? 'mt-card--parou' : ''}`}>
      <div className="mt-defeito-topo">
        <span className="mt-defeito-titulo">{d.descricao}</span>
        <span className={`mt-pill mt-pill--${g}`}>{rotuloGravidade(g, true)}</span>
      </div>
      <span className="mt-meta">
        {nomeDoDefeito(d.parte, d.item)} · lançado por {d.lancadoPorNome}, {quandoFoi(d.lancadoEm)}
        {d.fotos.length > 0 ? ' · com foto' : ''}
      </span>
      <span className={`mt-parte-estado ${d.status === 'ASSUMIDO' ? 'mt-txt--roxo' : d.status === 'AGUARDANDO_PECA' ? 'mt-txt--AVISO' : 'mt-txt--suave'}`} style={{ marginTop: 4 }}>
        {d.status === 'ASSUMIDO' ? `Em andamento · ${d.assumidoPorNome}` : d.status === 'AGUARDANDO_PECA' ? `Aguardando peça · ${d.assumidoPorNome ?? ''}` : 'Aguardando a manutenção'}
      </span>
    </Link>
  );
}

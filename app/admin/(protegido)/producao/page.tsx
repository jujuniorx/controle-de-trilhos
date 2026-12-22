import { requireAdmin } from '@/lib/services/requireAdmin';
import Link from 'next/link';
import { TrilhoTls } from '@/components/producao/TrilhoTls';
import { conjuntoFeriados, quandoProximoDiaUtil } from '@/lib/usina/diasUteis';
import { contarTls } from '@/lib/producaoTls';
import { FormularioUsina } from '@/components/usina/FormularioUsina';
import { ajustarBarrasAction } from './actions';
import { SobraProximoDia } from '@/components/producao/SobraProximoDia';
import { FABRICANTE_REEMPREGO, SOLDAS_POR_TLS, buscarDia, resumoPeriodo, sobraAnteriorCom, horasDoDia, paradasDaLinha, paradasEmAndamento, respostaTlsDaLinha } from '@/lib/services/producao';
import { PeriodoProducao } from './PeriodoProducao';
import { AoVivo } from '@/components/producao/AoVivo';
import { BotaoImprimirPagina } from '@/components/producao/BotaoImprimirPagina';
import { BotaoBaixarImagem, type DadosImagemProducao } from '@/components/producao/BotaoBaixarImagem';

export const dynamic = 'force-dynamic';

function hojeSP(): string {
  return new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Hora em que a parada terminou: início mais o tempo de parada. */
function fimDaParada(inicio: string, minutos: number): string {
  const [h, m] = inicio.split(':').map(Number);
  const t = (h * 60 + m + minutos) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

const fimDaHora = (hora: string) => `${String(Number(hora.slice(0, 2)) + 1).padStart(2, '0')}:00`;

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "ontem", "sexta", "sábado"... para o último dia trabalhado antes de hoje. */
function diaAnteriorEmTexto(anterior: Date, hojeIso: string): string {
  const iso = anterior.toISOString().slice(0, 10);
  const [a, m, d] = hojeIso.split('-').map(Number);
  const ontem = new Date(Date.UTC(a, m - 1, d - 1)).toISOString().slice(0, 10);
  if (iso === ontem) return 'ontem';
  return ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][anterior.getUTCDay()];
}

function dataExtensa(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number);
  const dia = DIAS[new Date(Date.UTC(a, m - 1, d)).getUTCDay()];
  return `${dia}, ${d} de ${MESES[m - 1]} de ${a}`;
}

function diaVizinho(iso: string, passo: number): string {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + passo)).toISOString().slice(0, 10);
}

function Indicador({ rotulo, valor, detalhe }: { rotulo: string; valor: string | number; detalhe?: string }) {
  return (
    <div className="doc-indicador card space-y-1 p-4">
      <p className="doc-rotulo kv-label">{rotulo}</p>
      <p className="doc-valor text-2xl font-semibold tabular-nums">{valor}</p>
      {detalhe && <p className="doc-detalhe text-xs text-ink-muted">{detalhe}</p>}
    </div>
  );
}

/** Producao do dia no Administrativo: resumo, ritmo por hora, a tabela completa e impressao. */
export default async function ProducaoAdminPage({ searchParams }: { searchParams: Promise<{ data?: string; de?: string; ate?: string }> }) {
  await requireAdmin(); // a trava do layout não cobre pedidos só do miolo da página
  const params = await searchParams;
  // Período: com "de" (e "até", ou hoje), mostra a soma dia a dia da faixa, na ordem certa mesmo se vier invertida.
  const isoValido = (v?: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? '') ? (v as string) : null);
  const deIso = isoValido(params.de);
  if (deIso) {
    const ateIso = isoValido(params.ate) ?? hojeSP();
    const [inicio, fim] = deIso <= ateIso ? [deIso, ateIso] : [ateIso, deIso];
    const resumo = await resumoPeriodo(new Date(`${inicio}T00:00:00Z`), new Date(`${fim}T00:00:00Z`));
    return <PeriodoProducao de={inicio} ate={fim} resumo={resumo} hoje={hojeSP()} />;
  }
  const dataTexto = /^\d{4}-\d{2}-\d{2}$/.test(params.data ?? '') ? (params.data as string) : hojeSP();
  const data = new Date(`${dataTexto}T00:00:00Z`);
  const [dia, anterior] = await Promise.all([buscarDia(data), sobraAnteriorCom(data)]);
  const porHora = new Map((dia?.linhas ?? []).map((l) => [l.hora, l]));
  const horas = horasDoDia(data);

  const totalSoldas = dia?.totalSoldas ?? 0;
  const totalCortes = horas.reduce((t, h) => t + (porHora.get(h)?.cortes ?? 0), 0);
  const totalParadaMin = horas.reduce((t, h) => t + paradasDaLinha(porHora.get(h)?.paradas).reduce((s, p) => s + p.minutos, 0), 0);
  const maiorHora = Math.max(1, ...horas.map((h) => porHora.get(h)?.soldas ?? 0));

  const emitidoEm = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 16).split('T');
  const emitido = `${emitidoEm[0].split('-').reverse().join('/')} às ${emitidoEm[1]}`;
  const tempoParada = totalParadaMin ? `${Math.floor(totalParadaMin / 60)}h${String(totalParadaMin % 60).padStart(2, '0')}` : '—';

  const temReemprego = (dia?.linhas ?? []).some((l) => l.fabricante === FABRICANTE_REEMPREGO);
  const terminouEmReemprego = dia?.linhas.at(-1)?.fabricante === FABRICANTE_REEMPREGO;

  let acumulado = 0;
  const linhas = horas.map((hora) => {
    const l = porHora.get(hora);
    acumulado += l?.soldas ?? 0;
    // Reemprego: o TLS fecha na hora em que o soldador respondeu que encerrou.
    const fechou = l?.fabricante === FABRICANTE_REEMPREGO ? /^sim:(\d+)$/.exec(respostaTlsDaLinha(l.paradas)) : null;
    return { hora, l, acumulado, tlsCom: fechou ? Number(fechou[1]) : 0 };
  });

  // Ao vivo (só no dia de hoje): o que o soldador preenche chega aqui sozinho, sem esperar o "Salvar o dia".
  const aoVivo = dataTexto === hojeSP();
  const agora = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(11, 16);
  const horaAgora = `${agora.slice(0, 2)}:00`;
  const ultima = dia?.linhas.at(-1);
  const horasComSolda = (dia?.linhas ?? []).filter((l) => l.soldas > 0).length;
  const media = horasComSolda ? (totalSoldas / horasComSolda).toFixed(1).replace('.', ',') : null;
  const paradaAberta = (dia?.linhas ?? []).flatMap((l) => paradasEmAndamento(l.paradas)).at(-1);
  const atualizado = dia ? new Date(dia.atualizadoEm.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(11, 16) : null;
  // Antes do primeiro lançamento do dia, o TLS em aberto é o que sobrou do último dia trabalhado.
  const sobra = dia ? dia.sobraSaida : anterior.sobra;
  // Soldas do TLS em aberto que vieram do último dia (só enquanto nenhum TLS fechou hoje).
  // O TLS que veio do último dia fecha hoje mas conta para aquele dia (tlsFormados de hoje fica 0).
  // Por isso a conta é refeita aqui: se algum TLS fechou hoje, as soldas de antes já foram nele.
  const fechouHoje = dia ? contarTls(dia.sobraEntrada, dia.linhas.map((l) => ({ soldas: l.soldas, fabricante: l.fabricante, perfil: l.perfil, resposta: respostaTlsDaLinha(l.paradas) }))).tls > 0 : false;
  const fechouOAnterior = fechouHoje && (dia?.sobraEntrada ?? 0) > 0;
  const deAntes = fechouHoje ? 0 : Math.min(anterior.sobra, sobra);
  const deHoje = sobra - deAntes;
  // Sem a data de início gravada (dias antigos, antes do recálculo), a frase fica genérica.
  const quandoAntes = anterior.data ? diaAnteriorEmTexto(anterior.data, dataTexto) : 'dia anterior';
  // Próximo dia de trabalho (pula fim de semana e feriado de Bauru): é quando o TLS aberto continua.
  const quando = quandoProximoDiaUtil(dataTexto, conjuntoFeriados());
  const noDia = quando === 'amanhã' ? 'amanhã' : `na ${quando}`;

  // Os mesmos números da folha impressa, prontos para virar imagem no navegador.
  const dataBr = dataTexto.split('-').reverse().join('/');
  const dadosImagem: DadosImagemProducao = {
    trilho: terminouEmReemprego ? undefined : { feitas: sobra, total: SOLDAS_POR_TLS, quando },
    arquivo: `producao-${dataTexto}.png`,
    dataExtensa: dataExtensa(dataTexto),
    soldador: dia?.soldadores || '—',
    perfil: dia?.perfil ?? '—',
    fabricante: dia?.fabricante ?? '—',
    indicadores: [
      { rotulo: 'Soldas no dia', valor: String(totalSoldas) },
      { rotulo: 'TLS formados', valor: String(dia?.tlsFormados ?? 0), detalhe: temReemprego ? 'reemprego: quando o soldador encerra' : `a cada ${SOLDAS_POR_TLS} soldas` },
      terminouEmReemprego
        ? { rotulo: 'TLS em aberto', valor: String(sobra), detalhe: 'soldas no TLS de reemprego' }
        : { rotulo: `Continua ${noDia}`, valor: sobra ? `${sobra} de ${SOLDAS_POR_TLS}` : '0', detalhe: sobra ? `faltam ${SOLDAS_POR_TLS - sobra} para fechar o TLS` : 'nenhum TLS em aberto' },
      { rotulo: 'Cortes', valor: String(totalCortes), detalhe: totalParadaMin ? `${totalParadaMin} min de parada` : 'sem paradas' },
    ],
    linhas: linhas.map(({ hora, l, acumulado: acc, tlsCom }) => ({
      hora,
      faixa: `${hora} às ${fimDaHora(hora)}`,
      lancada: Boolean(l),
      soldas: l?.soldas ?? 0,
      acumulado: acc,
      perfil: l?.perfil ?? '—',
      fabricante: l?.fabricante ?? '—',
      cortes: l?.cortes ?? 0,
      paradas: [
        ...(tlsCom > 0 ? [{ forte: 'TLS encerrado', resto: ` com ${tlsCom} soldas` }] : []),
        ...paradasDaLinha(l?.paradas).map((p) => ({
          forte: p.inicio ? `${p.inicio}–${fimDaParada(p.inicio, p.minutos)}` : 'Sem horário',
          resto: ` · ${p.minutos} min${p.descricao ? ` · ${p.descricao}` : ''}`,
        })),
        ...(l?.justificativaCorte ? [{ forte: '', resto: `Corte: ${l.justificativaCorte}` }] : []),
      ],
    })),
    totalSoldas,
    totalCortes,
    totalParada: totalParadaMin ? `${tempoParada} parado no dia` : 'Sem paradas',
    rodape: `Controle de Trilhos · Produção do dia ${dataBr}`,
    emitido,
  };

  return (
    <main className="planilha-producao mx-auto w-full max-w-5xl space-y-6 px-4 py-6">
      <header className="so-tela no-print space-y-4">
        <div className="space-y-1">
          <h1 className="font-condensed text-3xl font-bold uppercase tracking-wide">{aoVivo ? 'Produção de hoje' : 'Produção'}</h1>
          <p className="text-sm text-ink-muted">
            {dataExtensa(dataTexto)}
            {dia ? <> · soldador <strong className="text-ink">{dia.soldadores}</strong> · {dia.perfil} · {dia.fabricante}</> : ' · nada lançado neste dia'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/admin/producao?data=${diaVizinho(dataTexto, -1)}`} className="btn btn-ghost h-11">← Dia anterior</Link>
          {!aoVivo && <Link href={`/admin/producao?data=${diaVizinho(dataTexto, 1)}`} className="btn btn-ghost h-11">Dia seguinte →</Link>}
          {!aoVivo && <Link href="/admin/producao" className="btn btn-ghost h-11">Hoje</Link>}
          <Link href={`/producao?data=${dataTexto}`} className="btn btn-primary h-11">Lançar ou corrigir</Link>
        </div>
        <details className="prod-mais">
          <summary>Outro dia, período ou baixar arquivo</summary>
          <div className="grid gap-3 sm:grid-cols-2">
        <form action="/admin/producao" className="card flex flex-col gap-3 p-4">
          <p className="kv-label">Ver um dia</p>
          <div className="flex flex-wrap items-end gap-2">
            <div className="field"><label htmlFor="data-producao">Dia</label><input id="data-producao" name="data" type="date" defaultValue={dataTexto} className="h-11" /></div>
            <button type="submit" className="btn btn-ghost h-11">Ver dia</button>
          </div>
        </form>
        <form action="/admin/producao" className="card flex flex-col gap-3 p-4">
          <p className="kv-label">Ver um período</p>
          <div className="flex flex-wrap items-end gap-2">
            <div className="field"><label htmlFor="periodo-de-dia">De</label><input id="periodo-de-dia" name="de" type="date" defaultValue={dataTexto} className="h-11" /></div>
            <div className="field"><label htmlFor="periodo-ate-dia">Até</label><input id="periodo-ate-dia" name="ate" type="date" defaultValue={hojeSP()} className="h-11" /></div>
            <button type="submit" className="btn btn-ghost h-11">Ver período</button>
          </div>
        </form>
        <div className="card flex flex-col gap-3 p-4 sm:col-span-2">
          <p className="kv-label">Arquivo do dia mostrado</p>
          <div className="flex flex-wrap items-center gap-2">
            <BotaoBaixarImagem dados={dadosImagem} />
            <BotaoImprimirPagina />
          </div>
        </div>
          </div>
        </details>
      </header>

      {/* Cabeçalho do documento impresso (na tela vale o de cima). */}
      <div className="so-impressao doc-topo">
        <div>
          <p className="doc-topo-sistema doc-topo-marca">
            <span>Controle de Trilhos</span>
            <span aria-hidden>-</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-rumo-relatorio.png" alt="Rumo" />
          </p>
          <p className="doc-topo-titulo">Relatório de produção</p>
          <p className="doc-topo-sub">Estaleiro de soldas - Bauru · {dataExtensa(dataTexto)}</p>
        </div>
        <dl className="doc-ficha">
          <div><dt>Soldador</dt><dd>{dia?.soldadores ?? '—'}</dd></div>
          <div><dt>Trilho do dia</dt><dd>{dia?.perfil ?? '—'}</dd></div>
          <div><dt>Fabricante</dt><dd>{dia?.fabricante ?? '—'}</dd></div>
        </dl>
      </div>

      {aoVivo && (
        <section className="so-tela turno" aria-label="Produção de hoje, atualizada sozinha">
          <AoVivo atualizado={atualizado} />
          <dl className="turno-linhas">
            <div className="turno-linha turno-soldas">
              <dt>Soldas</dt>
              <dd>
                <b>{totalSoldas}</b>
                <span>
                  {dia
                    ? `${porHora.get(horaAgora)?.soldas ?? 0} na hora das ${horaAgora}${media ? ` · média de ${media} por hora` : ''}`
                    : 'A Produção ainda não lançou nada hoje.'}
                </span>
              </dd>
            </div>
            <div className="turno-linha">
              <dt>TLS</dt>
              <dd>
                <b>{dia?.tlsFormados ?? 0}</b>
                <span>{(dia?.tlsFormados ?? 0) === 1 ? 'formado' : 'formados'}</span>
                {terminouEmReemprego ? (
                  <span className="turno-quebra">TLS de reemprego em aberto com {sobra} soldas</span>
                ) : (
                  <>
                    {/* O trilho do TLS em montagem: cada solda emenda mais uma barra (12 fecham um TLS). */}
                    <TrilhoTls feitas={sobra} total={SOLDAS_POR_TLS} deOntem={deAntes} completo={sobra === 0 && (dia?.tlsFormados ?? 0) > 0} />
                    <span className="turno-quebra">{sobra} de {SOLDAS_POR_TLS} soldas no próximo TLS</span>
                    {fechouOAnterior && quandoAntes && (
                      <span className="turno-quebra turno-origem">
                        <span className="turno-origem-antes">1 TLS que veio de {quandoAntes} fechou hoje</span>
                        <span aria-hidden="true">·</span>
                        <span>conta para {quandoAntes}</span>
                      </span>
                    )}
                    {deAntes > 0 && (
                      <span className="turno-quebra turno-origem">
                        <span className="turno-origem-antes">{deAntes} {deAntes === 1 ? 'veio' : 'vieram'} de {quandoAntes}</span>
                        <span aria-hidden="true">·</span>
                        <span>{deHoje} de hoje</span>
                        <span aria-hidden="true">·</span>
                        <span>faltam {SOLDAS_POR_TLS - sobra}</span>
                      </span>
                    )}
                  </>
                )}
              </dd>
            </div>
            {paradaAberta ? (
              <div className="turno-linha" data-parada="true">
                <dt>Parado</dt>
                <dd><span>desde as {paradaAberta.inicio}{paradaAberta.descricao ? ` · ${paradaAberta.descricao}` : ''}</span></dd>
              </div>
            ) : (
              <div className="turno-linha">
                <dt>Trilho</dt>
                <dd><span className="turno-forte">{ultima ? `${ultima.perfil} · ${ultima.fabricante}` : 'Sem lançamento'}</span>{dia?.soldadores ? <span>soldador {dia.soldadores}</span> : null}</dd>
              </div>
            )}
            <div className="turno-linha">
              <dt>Paradas</dt>
              <dd><span>{totalParadaMin ? `${tempoParada} parado` : 'sem paradas encerradas'} · {totalCortes} {totalCortes === 1 ? 'corte' : 'cortes'}</span></dd>
            </div>
          </dl>
        </section>
      )}


      <section className="doc-indicadores grid grid-cols-2 gap-3 md:grid-cols-4">
        <Indicador rotulo="Soldas no dia" valor={totalSoldas} />
        <Indicador rotulo="TLS formados" valor={dia?.tlsFormados ?? 0} detalhe={temReemprego ? 'reemprego: quando o soldador encerra' : `a cada ${SOLDAS_POR_TLS} soldas`} />
        {terminouEmReemprego ? (
          <Indicador rotulo="TLS em aberto" valor={sobra} detalhe="soldas no TLS de reemprego" />
        ) : (
          <SobraProximoDia feitas={sobra} total={SOLDAS_POR_TLS} quando={quando} deAntes={deAntes} quandoAntes={quandoAntes} />
        )}
        <Indicador rotulo="Cortes" valor={totalCortes} detalhe={totalParadaMin ? `${totalParadaMin} min de parada` : 'sem paradas'} />
      </section>

      <section className="doc-bloco doc-ritmo card space-y-3 p-4">
        <h2 className="section-title">Ritmo por hora</h2>
        <ul className="space-y-2">
          {linhas.map(({ hora, l }) => {
            const pct = Math.round(((l?.soldas ?? 0) / maiorHora) * 100);
            return (
              <li key={hora} className="doc-ritmo-linha grid grid-cols-[auto_minmax(0,1fr)_2.5rem] items-center gap-3 text-sm">
                <span className="whitespace-nowrap text-ink-muted">{hora} às {fimDaHora(hora)}</span>
                <span className="barra-trilho h-3 overflow-hidden rounded-full bg-surface-2">
                  <span className="barra-fill block h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                </span>
                <span className="text-right font-semibold tabular-nums">{l?.soldas || '—'}</span>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Na tela: uma linha por hora, sem rolagem para o lado. A tabela completa fica só para a impressão. */}
      <section className="so-tela card space-y-3 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="section-title">Detalhe por hora</h2>
          <p className="text-sm text-ink-muted">
            {totalSoldas} soldas · {totalCortes} {totalCortes === 1 ? 'corte' : 'cortes'} · {totalParadaMin ? `${tempoParada} parado` : 'sem paradas'}
          </p>
        </div>
        <ol className="hora-lista">
          {linhas.map(({ hora, l, acumulado: acc, tlsCom }, i) => {
            const paradas = paradasDaLinha(l?.paradas);
            const abertas = paradasEmAndamento(l?.paradas);
            const anterior = linhas.slice(0, i).reverse().find((x) => x.l)?.l;
            const trocou = Boolean(l && anterior && (l.perfil !== anterior.perfil || l.fabricante !== anterior.fabricante));
            const almoco = hora === '12:00' && !l;
            return (
              <li key={hora} className="hora-item" data-vazia={l ? undefined : 'true'}>
                <div className="hora-cabeca">
                  <div className="hora-quando">
                    <p className="hora-faixa">{hora} às {fimDaHora(hora)}</p>
                    {l && (
                      <p className="hora-trilho" data-trocou={trocou ? 'true' : undefined}>
                        {trocou ? 'Trocou para ' : ''}{l.perfil} · {l.fabricante}
                      </p>
                    )}
                    {tlsCom > 0 && <p className="hora-trilho" data-trocou="true">TLS encerrado com {tlsCom} soldas</p>}
                    {!l && <p className="hora-trilho">{almoco ? 'Almoço' : 'Sem lançamento'}</p>}
                  </div>
                  {l && (
                    <div className="hora-numeros">
                      {l.cortes > 0 && <span className="hora-cortes">{l.cortes} {l.cortes === 1 ? 'corte' : 'cortes'}</span>}
                      <p className="hora-soldas"><b>{l.soldas}</b> {l.soldas === 1 ? 'solda' : 'soldas'}</p>
                      <p className="hora-acum">acumulado {acc}</p>
                    </div>
                  )}
                </div>
                {(paradas.length > 0 || abertas.length > 0 || l?.justificativaCorte) && (
                  <ul className="hora-paradas">
                    {abertas.map((p, j) => (
                      <li key={`a${j}`} className="hora-parada">
                        <span className="hora-parada-quando">
                          <b>{p.inicio} – em andamento</b>
                        </span>
                        <span className="hora-motivos">
                          {(p.descricao ?? '').split(';').map((m) => m.trim()).filter(Boolean).map((m) => <span key={m} className="hora-motivo">{m}</span>)}
                          {!p.descricao && <span className="hora-sem-motivo">Sem motivo informado</span>}
                        </span>
                      </li>
                    ))}
                    {paradas.map((p, j) => (
                      <li key={j} className="hora-parada">
                        <span className="hora-parada-quando">
                          <b>{p.inicio ? `${p.inicio} – ${fimDaParada(p.inicio, p.minutos)}` : 'Sem horário'}</b>
                          <span className="hora-parada-min">{p.minutos} min</span>
                        </span>
                        <span className="hora-motivos">
                          {(p.descricao ?? '').split(';').map((m) => m.trim()).filter(Boolean).map((m) => <span key={m} className="hora-motivo">{m}</span>)}
                          {!p.descricao && <span className="hora-sem-motivo">Sem motivo informado</span>}
                        </span>
                      </li>
                    ))}
                    {l?.justificativaCorte && <li className="hora-parada"><span className="hora-motivos"><span className="hora-motivo">Corte: {l.justificativaCorte}</span></span></li>}
                  </ul>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <section className="so-impressao-bloco doc-bloco card tabela-impressao overflow-x-auto p-4">
        <h2 className="section-title mb-3">Detalhe por hora</h2>
        <table className="doc-tabela w-full min-w-[640px] text-left text-sm">
          <colgroup><col className="c-hora" /><col className="c-num" /><col className="c-num" /><col className="c-txt" /><col className="c-fab" /><col className="c-num" /><col /></colgroup>
          <thead className="text-xs uppercase text-ink-muted">
            <tr className="border-b border-line">
              <th className="py-2 pr-2">Hora</th>
              <th className="py-2 pr-2 text-right">Soldas</th>
              <th className="py-2 pr-2 text-right" title="Acumulado">Acum.</th>
              <th className="py-2 pr-2">Trilho</th>
              <th className="py-2 pr-2">Fabricante</th>
              <th className="py-2 pr-2 text-right">Cortes</th>
              <th className="py-2">Paradas (horário, tempo e motivo)</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map(({ hora, l, acumulado: acc, tlsCom }) => (
              <tr key={hora} className="border-b border-line align-top">
                <td className="py-2 pr-2 whitespace-nowrap">{hora}</td>
                <td className="py-2 pr-2 text-right tabular-nums font-semibold">{l?.soldas || '—'}</td>
                <td className="py-2 pr-2 text-right tabular-nums">{l ? acc : '—'}</td>
                <td className="py-2 pr-2">{l?.perfil ?? '—'}</td>
                <td className="py-2 pr-2">{l?.fabricante ?? '—'}</td>
                <td className="py-2 pr-2 text-right tabular-nums">{l?.cortes || '—'}</td>
                <td className="py-2 doc-paradas">
                  {paradasDaLinha(l?.paradas).length === 0 && !l?.justificativaCorte && !tlsCom ? '—' : (
                    <>
                      {tlsCom > 0 && <span className="doc-parada"><b>TLS encerrado</b>{` com ${tlsCom} soldas`}</span>}
                      {paradasDaLinha(l?.paradas).map((p, i) => (
                        <span key={i} className="doc-parada">
                          <b>{p.inicio ? `${p.inicio}–${fimDaParada(p.inicio, p.minutos)}` : 'Sem horário'}</b>
                          {` · ${p.minutos} min`}
                          {p.descricao ? ` · ${p.descricao}` : ''}
                        </span>
                      ))}
                      {l?.justificativaCorte && <span className="doc-parada">Corte: {l.justificativaCorte}</span>}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <td className="py-2 pr-2">Total</td>
              <td className="py-2 pr-2 text-right tabular-nums">{totalSoldas}</td>
              <td className="py-2 pr-2" />
              <td className="py-2 pr-2" />
              <td className="py-2 pr-2" />
              <td className="py-2 pr-2 text-right tabular-nums">{totalCortes || '—'}</td>
              <td className="py-2">{totalParadaMin ? `${tempoParada} parado no dia` : 'Sem paradas'}</td>
            </tr>
          </tfoot>
        </table>
      </section>

      {dia && (
        <details className="prod-mais so-tela no-print">
          <summary>Ajustar barras do TLS</summary>
          <div className="card space-y-2">
          <p className="text-xs text-ink-muted">Barra a mais: soldaram e ela foi cortada depois; sai da conta do TLS. Barra a menos: soldada e não contada; entra na conta do TLS. As soldas do dia continuam as mesmas.</p>
          <FormularioUsina acao={ajustarBarrasAction} rotuloBotao="Salvar ajuste">
            <input type="hidden" name="data" value={dataTexto} />
            <div className="grid gap-3 sm:grid-cols-[8rem_8rem_1fr]">
              <label className="space-y-1 text-sm">
                <span className="text-ink-muted">Barras a mais</span>
                <input name="mais" inputMode="numeric" defaultValue={dia.ajusteTls > 0 ? dia.ajusteTls : ''} placeholder="0" className="h-11 w-full" />
              </label>
              <label className="space-y-1 text-sm">
                <span className="text-ink-muted">Barras a menos</span>
                <input name="menos" inputMode="numeric" defaultValue={dia.ajusteTls < 0 ? -dia.ajusteTls : ''} placeholder="0" className="h-11 w-full" />
              </label>
              <label className="space-y-1 text-sm">
                <span className="text-ink-muted">Motivo</span>
                <input name="motivo" defaultValue={dia.ajusteTlsMotivo ?? ''} maxLength={200} placeholder="Ex.: soldaram 1 barra a menos, não contada" className="h-11 w-full" />
              </label>
            </div>
          </FormularioUsina>
          </div>
        </details>
      )}

      <p className="so-impressao doc-rodape">
        <span>Controle de Trilhos · Produção do dia {dataTexto.split('-').reverse().join('/')}</span>
        <span>Emitido em {emitido}</span>
      </p>
    </main>
  );
}

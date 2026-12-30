import { Paradas } from '@/components/relatorios/Paradas';
import { paradasDoAno } from '@/lib/services/paradasEstaleiro';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/services/requireAdmin';
import {
  ehSetor,
  hojeSP,
  periodoDoRelatorio,
  montarRelatorioSetor,
  MESES_LONGOS,
  nomeSetor,
} from '@/lib/services/relatorioSetor';
import { GraficoSetor, formatarNumero } from '@/components/relatorios/GraficoSetor';
import { RelatorioTrilheirosSvg } from '@/components/relatorios/RelatorioTrilheiros';
import { montarRelatorioTrilheiros } from '@/lib/domain/relatorioTrilheiros';
import { girosDoRelatorio } from '@/lib/services/relatorioTrilheiros';
import { justificativasDoPeriodo } from '@/lib/services/motivosTrilheiro';
import { estaleiroDoPeriodo } from '@/lib/services/relatorioEstaleiro';
import { geracaoDoPeriodo } from '@/lib/services/relatorioGeracao';
import { caminhoesDoPeriodo } from '@/lib/services/relatorioCaminhoes';
import { RelatorioCaminhoesSvg } from '@/components/relatorios/RelatorioCaminhoes';
import { RelatorioGeracaoSvg } from '@/components/relatorios/RelatorioGeracao';
import { RelatorioEstaleiroSvg } from '@/components/relatorios/RelatorioEstaleiro';
import { BaixarImagemSerra } from '@/components/relatorios/BaixarImagemSerra';
import { alertasDoSetor } from '@/lib/services/alertasSetor';
import { buscarObservacaoRelatorio } from '@/lib/services/observacaoRelatorio';
import { ObservacaoRelatorioPainel } from './ObservacaoRelatorioPainel';
import { MotivosCaminhaoPainel } from './MotivosCaminhaoPainel';
import { MotivosGeracaoPainel } from './MotivosGeracaoPainel';
import { CausasEstaleiroPainel } from './CausasEstaleiroPainel';
import { FiltroPeriodoRelatorio } from './FiltroPeriodoRelatorio';
import { SoldasPorHora } from '@/components/relatorios/SoldasPorHora';
import { diasDeSoldaDoAno } from '@/lib/services/soldasPorHora';

export const dynamic = 'force-dynamic';

/** Relatório de um setor por ano inteiro ou por mês, com imagem (PNG) para mandar a quem precisa. */
export default async function RelatorioSetorPage({
  params,
  searchParams,
}: {
  params: Promise<{ setor: string }>;
  searchParams: Promise<{ ano?: string; mes?: string; ate?: string }>;
}) {
  await requireAdmin();
  const { setor } = await params;
  if (!ehSetor(setor)) notFound();

  const { ano: anoPedido, mes: mesPedido, ate: atePedido } = await searchParams;
  const hoje = hojeSP();
  const periodo = periodoDoRelatorio(anoPedido, mesPedido, hoje, atePedido);
  const r = await montarRelatorioSetor(setor, periodo);
  const alertas = await alertasDoSetor(r, hoje);
  // Trilheiros têm visual próprio (linha do tempo dos giros); os outros setores usam o modelo compartilhado.
  const trilheiros = setor === 'trilheiros' ? montarRelatorioTrilheiros(await girosDoRelatorio(periodo), periodo) : null;
  const justificativas = setor === 'trilheiros' ? await justificativasDoPeriodo(periodo.inicio, periodo.fim) : null;
  // Estaleiro: relatório gerencial com as causas lidas dos lançamentos (sem meta no ano, vale o modelo simples).
  const estaleiro = setor === 'estaleiro' ? await estaleiroDoPeriodo(periodo, hoje) : null;
  // O quadro de soldas por hora tem os próprios filtros; recebe o ano inteiro.
  const paradas = setor === 'estaleiro' ? await paradasDoAno(periodo.ano, hoje) : [];
  const diasDeSolda = setor === 'estaleiro' ? await diasDeSoldaDoAno(periodo.ano, hoje) : null;
  const geracao = setor === 'geracao' ? await geracaoDoPeriodo(periodo, hoje) : null;
  const caminhoes = setor === 'caminhoes' ? await caminhoesDoPeriodo(periodo, hoje) : null;
  // Só a imagem dos caminhões de solda tem a faixa de observação.
  const temObservacao = setor === 'caminhoes';
  const observacao = temObservacao ? await buscarObservacaoRelatorio(setor, periodo.ano) : null;
  const anoAtual = Number(hoje.slice(0, 4));
  const anos = [anoAtual, anoAtual - 1, anoAtual - 2];
  const sufixoMes = periodo.mes ? `-${String(periodo.mes).padStart(2, '0')}` : periodo.ate ? `-ate-${String(periodo.ate).padStart(2, '0')}` : '';
  const nomeArquivo = `relatorio-${setor}-${periodo.ano}${sufixoMes}.png`;

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">{nomeSetor(setor)}</h1>
          <p className="page-sub">Relatório do setor por ano ou por mês. Baixe a imagem para mandar ao gerente.</p>
        </div>
        <Link href="/admin/relatorios" className="btn btn-secondary">Voltar aos relatórios</Link>
      </div>

      <div className="card flex flex-wrap items-end justify-between gap-4">
        <FiltroPeriodoRelatorio
          anos={anos}
          anoAtual={anoAtual}
          ano={periodo.ano}
          mes={periodo.mes}
          ate={periodo.ate}
          meses={[...MESES_LONGOS]}
        />
        <div className="flex flex-wrap items-center gap-2">
          <BaixarImagemSerra svgId="grafico-setor" nomeArquivo={nomeArquivo} />
          {temObservacao && (
            <a href={`/api/relatorios/caminhoes/exportar?ano=${periodo.ano}${periodo.mes ? `&mes=${periodo.mes}` : periodo.ate ? `&ate=${periodo.ate}` : ''}`} className="btn btn-secondary h-11">
              Baixar Excel
            </a>
          )}
        </div>
      </div>

      <p className="text-sm text-ink-muted">
        {periodo.rotulo}
        {periodo.parcial && !periodo.ate && ' · período em andamento, ainda não fechado'}
      </p>

      {alertas.length > 0 && (
        <section className="card space-y-3" aria-label="Conferir antes de gerar">
          <h2 className="card-title">Conferir antes de gerar</h2>
          {alertas.map((a) => (
            <div
              key={a.titulo}
              className="rounded-lg px-3 py-2"
              style={{ borderLeft: `4px solid ${a.nivel === 'forte' ? '#e5484d' : '#e8b923'}`, background: 'var(--surface-3)' }}
            >
              <p className="font-semibold">{a.titulo}</p>
              <p className="text-sm text-ink-muted">{a.detalhe}</p>
            </div>
          ))}
        </section>
      )}

      {estaleiro && (
        <CausasEstaleiroPainel
          dias={estaleiro.causas.map(({ data, soldas, meta, lancado, observacao, motivo, origem }) => ({ data, soldas, meta, lancado, observacao, motivo, origem }))}
        />
      )}

      {caminhoes && <MotivosCaminhaoPainel dias={caminhoes.dias} />}
      {geracao && <MotivosGeracaoPainel dias={geracao.dias} semEquipe={geracao.semEquipe} />}

      {r.linhas.length === 0 ? (
        <div className="card">Período ainda não começou.</div>
      ) : (
        <div className="card overflow-x-auto p-0" style={{ background: '#ffffff' }}>
          <div style={{ minWidth: 720 }}>
            {estaleiro ? (
              <RelatorioEstaleiroSvg r={estaleiro.relatorio} id="grafico-setor" geradoEm={`${hoje.slice(8, 10)}/${hoje.slice(5, 7)}/${hoje.slice(0, 4)}`} />
            ) : caminhoes ? (
              <RelatorioCaminhoesSvg r={caminhoes.relatorio} id="grafico-setor" geradoEm={`${hoje.slice(8, 10)}/${hoje.slice(5, 7)}/${hoje.slice(0, 4)}`} />
            ) : geracao ? (
              <RelatorioGeracaoSvg r={geracao.relatorio} perdas={geracao.perdas} id="grafico-setor" geradoEm={`${hoje.slice(8, 10)}/${hoje.slice(5, 7)}/${hoje.slice(0, 4)}`} />
            ) : trilheiros ? (
              <RelatorioTrilheirosSvg m={trilheiros} justificativas={justificativas} id="grafico-setor" geradoEm={`${hoje.slice(8, 10)}/${hoje.slice(5, 7)}/${hoje.slice(0, 4)}`} />
            ) : (
              <GraficoSetor r={r} id="grafico-setor" observacao={observacao} />
            )}
          </div>
        </div>
      )}

      {temObservacao && <ObservacaoRelatorioPainel key={`${setor}-${periodo.ano}`} setor={setor} ano={periodo.ano} inicial={observacao ?? ''} />}

      {diasDeSolda && (diasDeSolda.some((d) => d.soldas > 0) || paradas.length > 0) && (
        <SoldasPorHora key={`${periodo.ano}-${periodo.mes ?? 0}`} dias={diasDeSolda} eventos={paradas} ano={periodo.ano} mesInicial={periodo.mes ?? 0} />
      )}

      {diasDeSolda && <div id="paradas-estaleiro-detalhadas" className="scroll-mt-20"><Paradas key={'paradas-'+periodo.ano+'-'+periodo.mes} eventos={paradas} dias={diasDeSolda.map(d => d.somenteTestes ? { ...d, soldas: 0, horas: null } : d)} ano={periodo.ano} mes={periodo.mes ?? 0} /></div>}

      <p className="text-xs text-ink-dim">
        Total do período: {r.colunas.map((c, i) => `${c.rotulo} ${formatarNumero(r.totais[i] ?? 0, c.casas)} ${c.unidade}`).join(' · ')}
      </p>
    </main>
  );
}


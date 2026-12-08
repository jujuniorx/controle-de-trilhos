import Link from 'next/link';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { hojeSP } from '@/lib/services/relatorioSetor';
import { escalaDoMes, sugestaoDoMes, versaoDoMes } from '@/lib/services/usina';
import { mesValido, outroMes, rotuloMes, nomeDoMes, estiloSituacao, codigosDoMes, linhasDoMes } from '@/lib/usina/escala';
import { listarLinhas, linhasEmUso } from '@/lib/services/linhasEscala';
import { listarSituacoes, codigosEmUso } from '@/lib/services/situacoesEscala';
import { EscalaMesGrade } from '@/components/usina/EscalaMesGrade';
import { IconeBaixar, IconeSeta } from '@/components/icones/Icones';
import { salvarEscalaAction, salvarSituacaoAction, mudarAtivaSituacaoAction, apagarSituacaoAction, editarLinhasAction } from './actions';

export const dynamic = 'force-dynamic';

export default async function EscalaPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  await requireAdmin();
  const params = await searchParams;
  const hoje = hojeSP();
  const mesAtual = hoje.slice(0, 7);
  const mes = mesValido(params.mes) ? params.mes : mesAtual;
  const linhas = await listarLinhas();
  const gruposAtivos = new Set(linhas.grupos.filter((g) => g.ativo).map((g) => g.id));
  const ativas = linhas.itens.filter((i) => i.ativo && gruposAtivos.has(i.grupoId)).map((i) => i.id);
  const [escala, situacoes, emUso, sugestao, usadas, versao] = await Promise.all([
    escalaDoMes(mes),
    listarSituacoes(),
    codigosEmUso(),
    sugestaoDoMes(mes, mesAtual, ativas),
    linhasEmUso(),
    versaoDoMes(mes),
  ]);
  // Linhas do mês: as ativas e as desativadas que têm dia marcado neste mês.
  const grupos = linhasDoMes(linhas, escala.celulas);
  const temSugestao = !!sugestao && (sugestao.dias > 0 || Object.keys(sugestao.responsaveis).length > 0);
  // Legenda: as ativas e as desativadas que aparecem neste mês (ex.: Confraternização em dezembro).
  const doMes = codigosDoMes(escala);
  const naLegenda = situacoes.filter((x) => x.ativa || doMes.has(x.codigo));
  const anterior = outroMes(mes, -1);
  const seguinte = outroMes(mes, 1);

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5">
      <header className="page-header">
        <div>
          <h1 className="page-title">Escala</h1>
          <p className="text-sm text-ink-muted">Quem está em operação, de folga ou em deslocamento em cada dia do mês.</p>
        </div>
        <a href={`/api/usina/escala/pdf?mes=${mes}`} className="btn btn-secondary h-11 inline-flex items-center gap-2">
          <IconeBaixar /> Baixar PDF
        </a>
      </header>

      <nav className="flex flex-wrap items-center gap-2" aria-label="Escolher o mês">
        <Link href={`?mes=${anterior}`} className="btn btn-ghost h-11 inline-flex items-center gap-1">
          <IconeSeta style={{ transform: 'rotate(90deg)' }} /> {nomeDoMes(anterior)}
        </Link>
        <h2 className="min-w-[12rem] text-center text-lg font-bold">{rotuloMes(mes)}</h2>
        <Link href={`?mes=${seguinte}`} className="btn btn-ghost h-11 inline-flex items-center gap-1">
          {nomeDoMes(seguinte)} <IconeSeta style={{ transform: 'rotate(-90deg)' }} />
        </Link>
        {mes !== mesAtual && (
          <Link href="?" className="btn btn-ghost h-11">
            Voltar para o mês atual
          </Link>
        )}
      </nav>

      <div className="escala-legenda" aria-label="Legenda">
        {naLegenda.map((x) => {
          const est = estiloSituacao(x);
          return (
            <span key={x.codigo}>
              <span className="escala-amostra" style={est.style}>{est.letra}</span>
              {x.nome}
            </span>
          );
        })}
      </div>

      <EscalaMesGrade
        key={mes}
        escala={escala}
        versao={versao}
        sugestao={temSugestao ? sugestao! : undefined}
        hoje={hoje}
        acao={salvarEscalaAction}
        situacoes={situacoes}
        emUso={[...emUso]}
        acoesSituacoes={{ salvar: salvarSituacaoAction, mudarAtiva: mudarAtivaSituacaoAction, apagar: apagarSituacaoAction }}
        grupos={grupos}
        linhas={linhas}
        linhasUsadas={[...usadas]}
        acaoLinhas={editarLinhasAction}
      />
    </main>
  );
}

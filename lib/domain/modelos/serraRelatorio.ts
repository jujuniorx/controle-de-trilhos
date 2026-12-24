/**
 * "Trilhos 2026" (relatório da serra enviado ao gerente) no modelo compartilhado: mesmas informações
 * de antes (meta, recolhido W61 e W62 em barras e metros, pendente, barras por mês), no desenho padrão.
 */
import type { RelatorioSerra } from '@/lib/domain/relatorioSerra';
import { MESES_LONGOS_CAP } from '@/lib/domain/tokensRelatorio';
import { dataBr, diaDoAno, diasDoAno, fimDoMes, formatarNumero, type ModeloRelatorio, type PontoCurva } from '@/lib/domain/modeloRelatorio';
import { LEGENDA_SO_AZUL, eixoDaCurva, calorDeVolumeGenerico, type ContextoModelo } from '@/lib/domain/modelos/comum';

export function modeloRelatorioSerra(r: RelatorioSerra, id: string, ctx: ContextoModelo): ModeloRelatorio {
  const barrasTexto = (v: number) => v.toLocaleString('pt-BR');
  const somaW61 = r.meses.filter((m) => m.w61 > 0).map((m) => barrasTexto(m.w61)).join(' + ');
  const somaW62 = r.meses.filter((m) => m.w62 > 0).map((m) => barrasTexto(m.w62)).join(' + ');
  const somaInfra = r.meses.filter((m) => m.infra > 0).map((m) => barrasTexto(m.infra)).join(' + ');
  const linhaSomas = [somaW61 && `W61 ${somaW61}`, somaW62 && `W62 ${somaW62}`, somaInfra && `Trilho infra ${somaInfra}`].filter(Boolean).join(' · ') + ` barras${r.parcialAte ? ` (${r.parcialAte})` : ''}.`;
  const [anoAte, mesAte, diaAte] = r.ate.split('-').map(Number);

  // Curva: metros recolhidos acumulados; o último mês vai até a data de corte, não até o fim dele.
  const real: PontoCurva[] = [{ dia: 0, valor: 0 }];
  const primeiro = r.meses.length ? Number(r.meses[0].mes.slice(5, 7)) : 1;
  if (primeiro > 1) real.push({ dia: fimDoMes(r.ano, primeiro - 1), valor: 0 });
  let acum = 0;
  r.meses.forEach((m) => {
    const mes = Number(m.mes.slice(5, 7));
    acum += (m.w61 + m.w62) * r.metrosPorBarra + m.infraM;
    real.push({ dia: mes === mesAte && anoAte === r.ano ? diaDoAno(r.ano, mes, diaAte) : fimDoMes(r.ano, mes), valor: acum });
  });
  const { topo, passo } = eixoDaCurva(Math.max(r.metaM, r.metros.total), 10000);

  const composicoes = [
    { nome: 'W61', valor: (i: number) => r.meses[i].w61, barras: r.totalBarras.w61, m: r.metros.w61, periodo: r.periodo.w61 },
    { nome: 'W62', valor: (i: number) => r.meses[i].w62, barras: r.totalBarras.w62, m: r.metros.w62, periodo: r.periodo.w62 },
    ...(r.totalBarras.infra > 0 ? [{ nome: 'Trilho infra', valor: (i: number) => r.meses[i].infra, barras: r.totalBarras.infra, m: r.metros.infra, periodo: r.periodo.infra }] : []),
  ];
  const linhas = r.meses.map((m) => ({ rotulo: MESES_LONGOS_CAP[Number(m.mes.slice(5, 7)) - 1], curto: m.rotulo }));

  return {
    id,
    titulo: `Trilhos ${r.ano}`,
    subtitulo: `Ano de ${r.ano} (até ${dataBr(r.ate)})`,
    destaques: [
      { rotulo: 'Meta de recolhimento', valor: formatarNumero(r.metaM, 0), unidade: 'm', detalhe: 'Serra (ZEV e ZPT)' },
      { rotulo: 'Recolhido', valor: formatarNumero(r.metros.total, 1), unidade: 'm', detalhe: `${formatarNumero(r.percentualMeta, 1)}% da meta` },
      { rotulo: 'Pendente', valor: formatarNumero(r.pendenteM, 1), unidade: 'm', detalhe: 'meta menos recolhido' },
    ],
    notaDestaques: r.totalBarras.infra > 0 ? '1 barra = 10,5 m; trilho infra pela metragem medida' : '1 barra = 10,5 m',
    secao: {
      titulo: 'Barras recolhidas por composição',
      legenda: LEGENDA_SO_AZUL('Barras'),
      unidades: composicoes.map((c) => ({
        nome: c.nome,
        resumo: `${barrasTexto(c.barras)} barras · ${formatarNumero(c.m, 1)} m${c.periodo ? ` (${c.periodo})` : ''}`,
        barras: linhas.map((l, i) => ({ ...l, bom: c.valor(i), ruim: 0 })),
      })),
      notaEscala: 'Cada composição tem sua escala.',
      casas: 0,
    },
    observacao: linhaSomas,
    calor: calorDeVolumeGenerico(
      'Barras por mês',
      linhas.map((l) => l.curto),
      composicoes.map((c) => ({ nome: c.nome, valores: r.meses.map((_, i) => c.valor(i)) })),
      'barras',
    ),
    curva: {
      titulo: 'Curva do ano: recolhido x meta',
      ano: r.ano,
      real,
      meta: [{ dia: 0, valor: r.metaM }, { dia: diasDoAno(r.ano), valor: r.metaM }],
      topo,
      passo,
      casas: 0,
      legendaMeta: `Meta do ano: ${formatarNumero(r.metaM, 0)} m`,
      rotuloMeta: `Meta ${formatarNumero(r.metaM, 0)}`,
    },
    porMes: true,
    fonte: 'Relatório da usina, recolhimento serra (W61, W62 e trilho infra), Controle de Trilhos',
    geradoEm: dataBr(ctx.hoje),
  };
}

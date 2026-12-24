/**
 * Adaptadores dos setores para o modelo compartilhado: pegam o RelatorioSetor (dados já somados, sem
 * mudar nenhuma conta) e entregam o ModeloRelatorio. Colunas: ver DEFINICOES em lib/services/relatorioSetor.ts.
 */
import type { RelatorioSetor } from '@/lib/services/relatorioSetor';
import { META_RECOLHIMENTO_M as META_PADRAO_SERRA } from '@/lib/domain/informativo';
import { TURMAS_GERACAO } from '@/lib/domain/geracaoTurmas';
import { diasDoAno, formatarNumero, type Calor, type Destaque, type ModeloRelatorio } from '@/lib/domain/modeloRelatorio';
import {
  calorDeVolume,
  eixoDaCurva,
  geradoEmDe,
  LEGENDA_SO_AZUL,
  mediaPorPeriodo,
  melhorDaSerie,
  nomeCurtoDaLinha,
  nomeDoMelhor,
  porMesDe,
  porPeriodo,
  serieAteOCorte,
  serieNoFimDoMes,
  subtituloDoPeriodo,
  unidadeSimples,
  type ContextoModelo,
} from '@/lib/domain/modelos/comum';

const soma = (r: RelatorioSetor, de: number, ate: number) => r.totais.slice(de, ate + 1).reduce((t, v) => t + v, 0);
const doIntervalo = (r: RelatorioSetor, i: number, de: number, ate: number) => r.linhas[i].valores.slice(de, ate + 1).reduce((t, v) => t + v, 0);

function base(r: RelatorioSetor, id: string, ctx: ContextoModelo, fonte: string) {
  return { id, titulo: r.titulo, subtitulo: subtituloDoPeriodo(r), porMes: porMesDe(r), fonte, geradoEm: geradoEmDe(ctx) };
}

// ─── Pátio ───────────────────────────────────────────────────────────────────────────────────────
// Colunas: 3 toneladas movimentadas; 4-6 recebido (Novo, Reemprego, Sucata); 7-9 enviado (idem).
const MATERIAIS = ['Novo', 'Reemprego', 'Sucata'];

export function modeloPatio(r: RelatorioSetor, id: string, ctx: ContextoModelo): ModeloRelatorio {
  const rec = (i: number) => doIntervalo(r, i, 4, 6);
  const env = (i: number) => doIntervalo(r, i, 7, 9);
  const totRec = soma(r, 4, 6);
  const totEnv = soma(r, 7, 9);
  const media = mediaPorPeriodo(r);
  const unidadeDe = (k: number) => (i: number) => r.linhas[i].valores[4 + k] ?? 0;
  const destaques: Destaque[] = [
    { rotulo: 'Recebido no período', valor: formatarNumero(totRec, 1), unidade: 't', detalhe: `média de ${formatarNumero(media(totRec), 1)} t por ${porPeriodo(r)}` },
    { rotulo: 'Enviado no período', valor: formatarNumero(totEnv, 1), unidade: 't', detalhe: totRec > 0 ? `${formatarNumero((totEnv / totRec) * 100, 1)}% do recebido` : 'sem recebimento' },
    { rotulo: 'Saldo no período', valor: formatarNumero(totRec - totEnv, 1), unidade: 't', detalhe: 'recebido menos enviado' },
  ];
  const porMes = porMesDe(r);
  const { topo, passo } = eixoDaCurva(Math.max(totRec, totEnv));
  return {
    ...base(r, id, ctx, 'Controle de Trilhos, recebimentos e remessas do pátio'),
    destaques,
    secao: {
      titulo: 'Recebido por material',
      legenda: LEGENDA_SO_AZUL('Recebido (t)'),
      unidades: MATERIAIS.map((nome, k) => unidadeSimples(r, nome, `${formatarNumero(r.totais[4 + k] ?? 0, 1)} t recebidas · enviadas ${formatarNumero(r.totais[7 + k] ?? 0, 1)} t`, unidadeDe(k))),
      notaEscala: 'Cada material tem sua escala.',
      casas: 0,
    },
    observacao: ctx.observacao,
    calor: calorDeVolume(r, porMes ? 'Recebido por mês (t)' : 'Recebido por dia (t)', MATERIAIS.map((nome, k) => ({ nome, valor: unidadeDe(k) })), 'toneladas'),
    curva: porMes
      ? {
          titulo: 'Curva do ano: recebido x enviado',
          ano: r.periodo.ano,
          real: serieAteOCorte(r, rec),
          meta: serieAteOCorte(r, env),
          topo,
          passo,
          casas: 0,
          legendaReal: 'Recebido',
          legendaMeta: 'Enviado',
          rotuloMeta: `Enviado ${formatarNumero(totEnv, 0)}`,
        }
      : undefined,
  };
}

// ─── Serra ───────────────────────────────────────────────────────────────────────────────────────
// Colunas: 0 barras; 1 metros; 2 barras W61; 3 barras W62; 4 barras de trilho infra.
export function modeloSerra(r: RelatorioSetor, id: string, ctx: ContextoModelo): ModeloRelatorio {
  const porMes = porMesDe(r);
  const metros = (i: number) => r.linhas[i].valores[1] ?? 0;
  const totM = r.totais[1] ?? 0;
  const melhor = melhorDaSerie(r, metros);
  const META_RECOLHIMENTO_M = r.metas?.serra.metaAnoM ?? META_PADRAO_SERRA;
  const falta = Math.max(META_RECOLHIMENTO_M - totM, 0);
  const destaques: Destaque[] = [
    {
      rotulo: 'Recolhido no período',
      valor: formatarNumero(totM, 1),
      unidade: porMes ? `de ${formatarNumero(META_RECOLHIMENTO_M, 0)} m` : 'm',
      detalhe: porMes ? `${formatarNumero((totM / META_RECOLHIMENTO_M) * 100, 1)}% da meta do ano` : `média de ${formatarNumero(mediaPorPeriodo(r)(totM), 1)} m por dia`,
    },
    porMes
      ? { rotulo: 'Falta chegar', valor: formatarNumero(falta, 1), unidade: 'm', detalhe: 'meta menos recolhido' }
      : { rotulo: 'Barras no período', valor: formatarNumero(r.totais[0] ?? 0, 0), unidade: 'und', detalhe: `1 barra = ${formatarNumero(r.parametros?.metrosPorBarra ?? 10.5, 1)} m` },
    { rotulo: 'Melhor período', valor: nomeDoMelhor(r, melhor?.i), detalhe: melhor ? `${formatarNumero(melhor.v, 1)} m` : 'sem recolhimento' },
  ];
  const composicoes = [{ nome: 'W61', col: 2 }, { nome: 'W62', col: 3 }, ...((r.totais[4] ?? 0) > 0 ? [{ nome: 'Trilho infra', col: 4 }] : [])];
  const { topo, passo } = eixoDaCurva(Math.max(META_RECOLHIMENTO_M, totM), 10000);
  const ano = r.periodo.ano;
  return {
    ...base(r, id, ctx, `Controle de Trilhos, recolhimento da serra lançado na Usina (W61${composicoes.length > 2 ? ', W62 e trilho infra' : ' e W62'})`),
    destaques,
    secao: {
      titulo: 'Barras recolhidas por composição',
      legenda: LEGENDA_SO_AZUL('Barras'),
      unidades: composicoes.map((c) => unidadeSimples(r, c.nome, `${formatarNumero(r.totais[c.col] ?? 0, 0)} barras · ${formatarNumero((r.totais[c.col] ?? 0) * 10.5, 1)} m`, (i) => r.linhas[i].valores[c.col] ?? 0)),
      notaEscala: 'Cada composição tem sua escala.',
      casas: 0,
    },
    observacao: ctx.observacao,
    calor: calorDeVolume(r, porMes ? 'Barras por mês' : 'Barras por dia', composicoes.map((c) => ({ nome: c.col === 4 ? 'Infra' : c.nome, valor: (i) => r.linhas[i].valores[c.col] ?? 0 })), 'barras'),
    curva: porMes
      ? {
          titulo: 'Curva do ano: recolhido x meta',
          ano,
          real: serieAteOCorte(r, metros),
          meta: [{ dia: 0, valor: META_RECOLHIMENTO_M }, { dia: diasDoAno(ano), valor: META_RECOLHIMENTO_M }],
          topo,
          passo,
          casas: 0,
          legendaMeta: `Meta do ano: ${formatarNumero(META_RECOLHIMENTO_M, 0)} m`,
          rotuloMeta: `Meta ${formatarNumero(META_RECOLHIMENTO_M, 0)}`,
        }
      : undefined,
  };
}

// ─── Geração de trilho ───────────────────────────────────────────────────────────────────────────
// Colunas: 0-4 plano por equipe; 5-9 real por equipe (ordem de TURMAS_GERACAO).
const N = TURMAS_GERACAO.length;

export function modeloGeracao(r: RelatorioSetor, id: string, ctx: ContextoModelo): ModeloRelatorio {
  const porMes = porMesDe(r);
  const plano = (i: number) => doIntervalo(r, i, 0, N - 1);
  const real = (i: number) => doIntervalo(r, i, N, 2 * N - 1);
  const totPlano = soma(r, 0, N - 1);
  const totReal = soma(r, N, 2 * N - 1);
  const pct = totPlano > 0 ? (totReal / totPlano) * 100 : 0;
  const dif = totReal - totPlano;
  const equipeMelhor = TURMAS_GERACAO.map((t, k) => ({ nome: t.nome, v: r.totais[N + k] ?? 0 })).reduce((a, b) => (b.v > a.v ? b : a), { nome: '—', v: 0 });
  const destaques: Destaque[] = [
    {
      rotulo: 'Real no período',
      valor: formatarNumero(totReal, 1),
      unidade: `de ${formatarNumero(totPlano, 1)} m`,
      detalhe: totPlano > 0 ? `${formatarNumero(Math.abs(dif), 1)} m ${dif >= 0 ? 'acima' : 'abaixo'} do plano` : 'sem plano no período',
      tom: totPlano > 0 ? (dif >= 0 ? 'bom' : 'ruim') : 'neutro',
      negrito: totPlano > 0,
    },
    { rotulo: '% do plano', valor: formatarNumero(pct, 1), unidade: '%', detalhe: `média real de ${formatarNumero(mediaPorPeriodo(r)(totReal), 1)} m por ${porPeriodo(r)}` },
    { rotulo: 'Melhor equipe', valor: equipeMelhor.v > 0 ? equipeMelhor.nome : '—', detalhe: `${formatarNumero(equipeMelhor.v, 1)} m de real` },
  ];

  const fracao = (i: number, k: number) => {
    const p = r.linhas[i].valores[k] ?? 0;
    return p > 0 ? (r.linhas[i].valores[N + k] ?? 0) / p : null;
  };
  const intens = [0, 0.2, 0.4, 0.6, 0.8, 1];
  const calor: Calor = {
    titulo: porMes ? '% do plano por mês' : '% do plano por dia',
    colunas: r.linhas.map((l) => nomeCurtoDaLinha(l, porMes)),
    linhas: TURMAS_GERACAO.map((t, k) => ({
      nome: t.nome,
      celulas: r.linhas.map((_, i) => {
        const f = fracao(i, k);
        if (f === null) return null;
        const intensidade = Math.min(Math.max((1 - f) / 0.5, 0), 1);
        const pctTxt = formatarNumero(Math.round(f * 100), 0);
        // Por dia as células são estreitas: sem o "%" (o título já diz "% do plano").
        return { texto: porMes ? `${pctTxt}%` : pctTxt, intensidade, escuro: intensidade >= 0.55 };
      }),
    })),
    escala: 'ruim',
    legenda: { intensidades: intens, rotulos: ['100%+', '90%', '80%', '70%', '60%', '50%-'], texto: 'quanto mais vermelho, mais abaixo do plano' },
  };

  const { topo, passo } = eixoDaCurva(Math.max(totPlano, totReal));
  return {
    ...base(r, id, ctx, 'Controle de Trilhos, plano e real da geração (usina, vendas diretas e recebimentos do pátio)'),
    destaques,
    secao: {
      titulo: 'Real por equipe',
      legenda: LEGENDA_SO_AZUL('Real (m)'),
      unidades: TURMAS_GERACAO.map((t, k) => {
        const p = r.totais[k] ?? 0;
        const re = r.totais[N + k] ?? 0;
        return unidadeSimples(r, t.nome, `${formatarNumero(re, 1)} m · ${p > 0 ? `${formatarNumero((re / p) * 100, 1)}% do plano` : 'sem plano'}`, (i) => r.linhas[i].valores[N + k] ?? 0);
      }),
      notaEscala: 'Cada equipe tem sua escala.',
      casas: 0,
    },
    observacao: ctx.observacao,
    calor,
    curva: porMes
      ? {
          titulo: 'Curva do ano: real x plano acumulado',
          ano: r.periodo.ano,
          real: serieAteOCorte(r, real),
          meta: serieNoFimDoMes(r, plano),
          topo,
          passo,
          casas: 0,
          legendaMeta: `Plano: ${formatarNumero(totPlano, 0)} m`,
          rotuloMeta: `Plano ${formatarNumero(totPlano, 0)}`,
        }
      : undefined,
  };
}

// ─── Estaleiro de solda ──────────────────────────────────────────────────────────────────────────
// Colunas: 0 soldas; 1 cortes. Não há retrabalho lançado. A meta por dia vem da tela Configurações (0 = sem meta).
function destaqueSoldasEstaleiro(r: RelatorioSetor, porMes: boolean, soldas: (i: number) => number): Destaque {
  const total = r.totais[0] ?? 0;
  const metaDia = r.metas?.estaleiro.soldasDia ?? 0;
  const desafio = r.metas?.estaleiro.desafioDia ?? 0;
  const base = { rotulo: 'Soldas no período', valor: formatarNumero(total, 0), unidade: 'und' };
  if (!metaDia) return { ...base, detalhe: `média de ${formatarNumero(mediaPorPeriodo(r)(total), 0)} por ${porPeriodo(r)}` };
  const textoMeta = `meta ${formatarNumero(metaDia, 0)}/dia${desafio ? ` · desafio ${formatarNumero(desafio, 0)}` : ''}`;
  if (porMes) return { ...base, detalhe: textoMeta };
  // No mês: média dos dias em que houve solda, comparada com a meta do dia.
  const dias = r.linhas.filter((_, i) => soldas(i) > 0).length;
  const media = dias ? total / dias : 0;
  return { ...base, detalhe: `média ${formatarNumero(media, 0)} por dia trabalhado · ${textoMeta}`, tom: dias ? (media >= metaDia ? 'bom' : 'ruim') : 'neutro' };
}

export function modeloEstaleiro(r: RelatorioSetor, id: string, ctx: ContextoModelo): ModeloRelatorio {
  const porMes = porMesDe(r);
  const soldas = (i: number) => r.linhas[i].valores[0] ?? 0;
  const cortes = (i: number) => r.linhas[i].valores[1] ?? 0;
  const melhor = melhorDaSerie(r, soldas);
  const { topo, passo } = eixoDaCurva(r.totais[0] ?? 0);
  const destaques: Destaque[] = [
    destaqueSoldasEstaleiro(r, porMes, soldas),
    { rotulo: 'Melhor período', valor: nomeDoMelhor(r, melhor?.i), detalhe: melhor ? `${formatarNumero(melhor.v, 0)} soldas` : 'sem produção' },
    { rotulo: 'Cortes no período', valor: formatarNumero(r.totais[1] ?? 0, 0), unidade: 'und', detalhe: 'no período' },
  ];
  return {
    ...base(r, id, ctx, 'Controle de Trilhos, produção do estaleiro de solda lançada na Usina'),
    destaques,
    secao: {
      titulo: 'Soldas e cortes',
      legenda: LEGENDA_SO_AZUL('Quantidade'),
      unidades: [
        unidadeSimples(r, 'Soldas', `${formatarNumero(r.totais[0] ?? 0, 0)} und`, soldas),
        unidadeSimples(r, 'Cortes', `${formatarNumero(r.totais[1] ?? 0, 0)} und`, cortes),
      ],
      notaEscala: 'Soldas e cortes têm escalas próprias.',
      casas: 0,
    },
    observacao: ctx.observacao,
    calor: calorDeVolume(r, porMes ? 'Produção por mês' : 'Produção por dia', [{ nome: 'Soldas', valor: soldas }, { nome: 'Cortes', valor: cortes }], 'unidades'),
    curva: porMes ? { titulo: 'Curva do ano: soldas acumuladas', ano: r.periodo.ano, real: serieAteOCorte(r, soldas), topo, passo, casas: 0 } : undefined,
  };
}

// ─── Trilheiros ──────────────────────────────────────────────────────────────────────────────────
// Colunas: 0 giros; 1 carregados; 2 descarregados; 3-5 descarregados de E40, E42, E46. Não há cancelamentos lançados.
const TRILHEIROS_COD = ['E40', 'E42', 'E46'];

export function modeloTrilheiros(r: RelatorioSetor, id: string, ctx: ContextoModelo): ModeloRelatorio {
  const porMes = porMesDe(r);
  const desc = (i: number) => r.linhas[i].valores[2] ?? 0;
  const melhor = melhorDaSerie(r, desc);
  const { topo, passo } = eixoDaCurva(r.totais[2] ?? 0);
  const destaques: Destaque[] = [
    { rotulo: 'Barras descarregadas', valor: formatarNumero(r.totais[2] ?? 0, 0), unidade: 'und', detalhe: `média de ${formatarNumero(mediaPorPeriodo(r)(r.totais[2] ?? 0), 0)} por ${porPeriodo(r)}` },
    { rotulo: 'Melhor período', valor: nomeDoMelhor(r, melhor?.i), detalhe: melhor ? `${formatarNumero(melhor.v, 0)} barras` : 'sem descarga' },
    { rotulo: 'Giros no período', valor: formatarNumero(r.totais[0] ?? 0, 0), unidade: 'und', detalhe: `${formatarNumero(r.totais[1] ?? 0, 0)} barras carregadas` },
  ];
  return {
    ...base(r, id, ctx, 'Controle de Trilhos, giros dos trilheiros lançados na Usina'),
    destaques,
    secao: {
      titulo: 'Barras descarregadas por trilheiro',
      legenda: LEGENDA_SO_AZUL('Descarregadas'),
      unidades: TRILHEIROS_COD.map((nome, k) => unidadeSimples(r, nome, `${formatarNumero(r.totais[3 + k] ?? 0, 0)} barras descarregadas`, (i) => r.linhas[i].valores[3 + k] ?? 0)),
      notaEscala: 'Cada trilheiro tem sua escala.',
      casas: 0,
    },
    observacao: ctx.observacao,
    calor: calorDeVolume(r, porMes ? 'Descarga por mês' : 'Descarga por dia', TRILHEIROS_COD.map((nome, k) => ({ nome, valor: (i: number) => r.linhas[i].valores[3 + k] ?? 0 })), 'barras'),
    curva: porMes ? { titulo: 'Curva do ano: barras descarregadas', ano: r.periodo.ano, real: serieAteOCorte(r, desc), topo, passo, casas: 0 } : undefined,
  };
}


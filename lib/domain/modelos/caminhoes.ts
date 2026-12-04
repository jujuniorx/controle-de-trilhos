import type { RelatorioSetor } from '@/lib/services/relatorioSetor';
import { diaDoPontoNoMes, escalaDoEixo } from '@/lib/domain/curvaAno';
import { diaDoAno, fimDoMes, formatarNumero, type Calor, type Curva, type Destaque, type ModeloRelatorio, type Parada, type PontoCurva } from '@/lib/domain/modeloRelatorio';
import { COR_BARRA, COR_PERDA } from '@/lib/domain/tokensRelatorio';
import { geradoEmDe, nomeCompletoDaLinha, nomeCurtoDaLinha, porMesDe, subtituloDoPeriodo, type ContextoModelo } from '@/lib/domain/modelos/comum';

/**
 * Caminhões de solda. Colunas (ver lib/services/relatorioSetor.ts): 0 produção total, 1-3 produção por CW,
 * 4-6 perdas por CW, 7 perdas total. Os destaques e a curva somam só CW01 e CW02; o CW03 fica numa nota.
 */
const CAMINHOES = ['CW01', 'CW02', 'CW03'];

// Meta do ano (CW01 + CW02), informada pela diretoria.
export const META_FIM_ANO = 518;
// Peso de cada mês na meta, vindo da coluna Meta das planilhas (520 por caminhão no ano). Só define o formato da curva.
export const META_PESO_MES = [48, 40, 42, 44, 44, 40, 44, 42, 42, 47, 42, 45];
// Período em que o CW02 ficou em FMT (sem produção), só em 2026. Fica em cinza na curva e nas barras do CW02.
export const FMT_ANO = 2026;
const FMT_INICIO = [3, 26] as const;
const FMT_FIM = [8, 17] as const;

const taxa = (producao: number, perda: number): number | null => (producao > 0 ? perda / producao : null);

/** Meta acumulada (CW01 + CW02) até um dia, com o peso de cada mês. */
export function metaAte(ano: number, mes: number, dia: number): number {
  const pesoAnual = META_PESO_MES.reduce((t, v) => t + v, 0);
  const antes = META_PESO_MES.slice(0, mes - 1).reduce((t, v) => t + v, 0);
  const fracao = dia / new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return (META_FIM_ANO * (antes + META_PESO_MES[mes - 1] * fracao)) / pesoAnual;
}

export function modeloCaminhoes(r: RelatorioSetor, id: string, ctx: ContextoModelo): ModeloRelatorio {
  const linhas = r.linhas;
  const meses = linhas.length;
  const porMes = porMesDe(r);
  const ano = r.periodo.ano;
  const producaoDe = (i: number, k: number) => linhas[i].valores[1 + k] ?? 0;
  const perdaDe = (i: number, k: number) => linhas[i].valores[4 + k] ?? 0;
  const producaoTotal = (i: number) => (linhas[i].valores[1] ?? 0) + (linhas[i].valores[2] ?? 0);

  // Destaques
  const totalProducao = (r.totais[1] ?? 0) + (r.totais[2] ?? 0);
  const media = meses ? totalProducao / meses : 0;
  const maiorMes = Math.max(0, ...linhas.map((_, i) => producaoTotal(i)));
  const iMelhor = linhas.findIndex((_, i) => producaoTotal(i) === maiorMes);
  const nomeMelhor = iMelhor >= 0 ? nomeCompletoDaLinha(linhas[iMelhor], porMes) : '—';
  const totalPerda = (r.totais[4] ?? 0) + (r.totais[5] ?? 0);
  const pctPerda = totalProducao > 0 ? (totalPerda / totalProducao) * 100 : 0;

  // Data de corte: o fim do período escolhido (hoje, ou o último dia do mês em "até").
  const corteISO = r.periodo.fim;
  const [, mesCorte, diaCorte] = corteISO.split('-').map(Number);
  const corteEHoje = corteISO === ctx.hoje;
  // Hoje: meta de ontem + 2 (o dia ainda não acabou). Data de corte no passado: a meta daquele dia.
  const ontem = new Date(Date.UTC(ano, mesCorte - 1, diaCorte - 1));
  const metaCorte = corteEHoje
    ? Math.min(META_FIM_ANO, (ontem.getUTCFullYear() === ano ? metaAte(ano, ontem.getUTCMonth() + 1, ontem.getUTCDate()) : 0) + 2)
    : metaAte(ano, mesCorte, diaCorte);
  const dd = String(diaCorte).padStart(2, '0');
  const mm = String(mesCorte).padStart(2, '0');
  const nomeMeta = corteEHoje ? 'meta de hoje' : `meta até ${dd}/${mm}`;

  // O que importa é a distância para a meta na data de corte (verde acima, vermelho abaixo).
  const difMeta = Math.round(totalProducao - metaCorte);
  const detalheProducao = porMes
    ? difMeta >= 0
      ? `${formatarNumero(difMeta, 0)} acima da ${nomeMeta} (${formatarNumero(metaCorte, 0)})`
      : `${formatarNumero(-difMeta, 0)} abaixo da ${nomeMeta} (${formatarNumero(metaCorte, 0)})`
    : `meta ${formatarNumero(metaCorte, 0)} · média ${formatarNumero(media, 0)} por dia`;

  const destaques: Destaque[] = [
    { rotulo: 'Produção no período', valor: formatarNumero(totalProducao, 0), unidade: `de ${formatarNumero(META_FIM_ANO, 0)} und`, detalhe: detalheProducao, tom: porMes ? (difMeta >= 0 ? 'bom' : 'ruim') : 'neutro', negrito: porMes },
    { rotulo: 'Melhor período', valor: nomeMelhor, detalhe: `${formatarNumero(maiorMes, 0)} und` },
    { rotulo: 'Perdas no período', valor: formatarNumero(totalPerda, 0), unidade: 'und', detalhe: `${formatarNumero(pctPerda, 1)}% da produção` },
  ];

  const paradaCw02: Parada = { ano, deMes: FMT_INICIO[0], deDia: FMT_INICIO[1], ateMes: FMT_FIM[0], ateDia: FMT_FIM[1], rotulo: 'FMT' };

  const calor: Calor = {
    titulo: porMes ? 'Taxa de perda por mês' : 'Taxa de perda por dia',
    colunas: linhas.map((l) => nomeCurtoDaLinha(l, porMes)),
    linhas: CAMINHOES.map((cw, k) => ({
      nome: cw,
      celulas: linhas.map((_, i) => {
        const t = taxa(producaoDe(i, k), perdaDe(i, k));
        if (t === null) return null;
        return { texto: `${formatarNumero(Math.round(t * 100), 0)}%`, intensidade: Math.min(t / 0.25, 1), escuro: t >= 0.14 };
      }),
    })),
    escala: 'ruim',
    legenda: { intensidades: [0, 0.05, 0.1, 0.15, 0.2, 0.25].map((t) => t / 0.25), rotulos: ['0%', '5%', '10%', '15%', '20%', '25%+'], texto: 'quanto mais vermelho, pior a taxa' },
  };

  let curva: Curva | undefined;
  if (porMes) {
    // As curvas começam no zero em 1º de janeiro. O real vai até o último dia com dado (no mês do corte,
    // o dia do corte, não o fim do mês); a meta vai o ano todo.
    let acumReal = 0;
    const real: PontoCurva[] = [{ dia: 0, valor: 0 }];
    linhas.forEach((l, i) => {
      const mes = Number(l.chave);
      const dia = diaDoPontoNoMes(ano, mes, corteISO);
      if (dia === null) return;
      acumReal += producaoTotal(i);
      real.push({ dia: diaDoAno(ano, mes, dia), valor: acumReal });
    });
    const pesoTotal = META_PESO_MES.reduce((t, v) => t + v, 0);
    let acumPeso = 0;
    const meta: PontoCurva[] = [{ dia: 0, valor: 0 }, ...META_PESO_MES.map((peso, i) => {
      acumPeso += peso;
      return { dia: fimDoMes(ano, i + 1), valor: (META_FIM_ANO * acumPeso) / pesoTotal };
    })];
    const { topo, passo } = escalaDoEixo(META_FIM_ANO, totalProducao);
    curva = {
      titulo: 'Curva do ano: real x meta acumulada',
      ano,
      real,
      meta,
      topo,
      passo,
      casas: 0,
      legendaMeta: `Meta até ${dd}/${mm}: ${formatarNumero(metaCorte, 0)}`,
      rotuloMeta: `Meta ${formatarNumero(META_FIM_ANO, 0)}`,
      parada: ano === FMT_ANO ? { ...paradaCw02, rotulo: 'CW02 em FMT' } : undefined,
    };
  }

  return {
    id,
    titulo: r.titulo,
    subtitulo: subtituloDoPeriodo(r),
    destaques,
    notaDestaques: `(CW03 fora do total acima: ${formatarNumero(r.totais[3] ?? 0, 0)} und no período)`,
    secao: {
      titulo: 'Soldas e perdas por caminhão',
      legenda: [{ rotulo: 'Soldas', cor: COR_BARRA }, { rotulo: 'Perdas', cor: COR_PERDA }],
      unidades: CAMINHOES.map((cw, k) => ({
        nome: cw,
        resumo: `${formatarNumero(r.totais[1 + k] ?? 0, 0)} und · perdas ${formatarNumero(r.totais[4 + k] ?? 0, 0)}`,
        barras: linhas.map((l, i) => ({ rotulo: nomeCompletoDaLinha(l, porMes), curto: nomeCurtoDaLinha(l, porMes), bom: producaoDe(i, k), ruim: perdaDe(i, k) })),
        // CW02 parado em FMT: o trecho fica em cinza nas barras também, para o buraco ter motivo.
        parada: k === 1 && porMes && ano === FMT_ANO ? paradaCw02 : undefined,
      })),
      notaEscala: 'Cada caminhão tem sua escala.',
      casas: 0,
    },
    observacao: ctx.observacao,
    calor,
    curva,
    porMes,
    fonte: 'Controle de Trilhos, produção dos caminhões de solda lançada na Usina',
    geradoEm: geradoEmDe(ctx),
  };
}

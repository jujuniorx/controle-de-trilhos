import type { RelatorioSetor } from '@/lib/services/relatorioSetor';
import { diaDoPontoNoMes, escalaDoEixo } from '@/lib/domain/curvaAno';
import { diaDoAno, fimDoMes, formatarNumero, type Calor, type Curva, type Destaque, type ModeloRelatorio, type Parada, type PontoCurva } from '@/lib/domain/modeloRelatorio';
import { COR_BARRA, COR_PERDA } from '@/lib/domain/tokensRelatorio';
import { metaCaminhaoAte, metaDoAno, metasPadrao, type PeriodoFora } from '@/lib/config/padroes';
import { geradoEmDe, nomeCompletoDaLinha, nomeCurtoDaLinha, porMesDe, subtituloDoPeriodo, type ContextoModelo } from '@/lib/domain/modelos/comum';

/**
 * Caminhões de solda. Colunas (ver lib/services/relatorioSetor.ts): 0 produção total, 1-3 produção por CW,
 * 4-6 perdas por CW, 7 perdas total. Os destaques e a curva somam só os caminhões que contam para a meta
 * (tela Configurações; hoje CW01 e CW02); os outros ficam numa nota.
 */
const CAMINHOES = ['CW01', 'CW02', 'CW03'];

const taxa = (producao: number, perda: number): number | null => (producao > 0 ? perda / producao : null);

/** Trecho fora da meta, cortado para dentro do ano, no formato que o desenho usa. */
function paradaNoAno(f: PeriodoFora, ano: number): Parada | null {
  const ini = f.inicio < `${ano}-01-01` ? `${ano}-01-01` : f.inicio;
  const fim = f.fim > `${ano}-12-31` ? `${ano}-12-31` : f.fim;
  if (ini > fim) return null;
  const [, dm, dd] = ini.split('-').map(Number);
  const [, am, ad] = fim.split('-').map(Number);
  return { ano, deMes: dm, deDia: dd, ateMes: am, ateDia: ad, rotulo: f.rotulo };
}

export function modeloCaminhoes(r: RelatorioSetor, id: string, ctx: ContextoModelo): ModeloRelatorio {
  const linhas = r.linhas;
  const meses = linhas.length;
  const porMes = porMesDe(r);
  const ano = r.periodo.ano;
  const producaoDe = (i: number, k: number) => linhas[i].valores[1 + k] ?? 0;
  const perdaDe = (i: number, k: number) => linhas[i].valores[4 + k] ?? 0;
  const metas = r.metas ?? metasPadrao(ano);
  const META_FIM_ANO = metaDoAno(metas);
  const nome = (cw: string) => r.cadastros?.caminhoes.find((c) => c.codigo === cw)?.apelido ?? cw;
  const contam = CAMINHOES.map((cw, k) => (metas.caminhao.contam.includes(cw) ? k : -1)).filter((k) => k >= 0);
  const fora = CAMINHOES.map((_, k) => k).filter((k) => !contam.includes(k));
  const somaK = (ks: number[], col: (k: number) => number) => ks.reduce((t, k) => t + col(k), 0);
  const producaoTotal = (i: number) => somaK(contam, (k) => linhas[i].valores[1 + k] ?? 0);
  const metaAte = (_ano: number, mes: number, dia: number) => metaCaminhaoAte(metas, mes, dia);

  // Destaques
  const totalProducao = somaK(contam, (k) => r.totais[1 + k] ?? 0);
  const media = meses ? totalProducao / meses : 0;
  const maiorMes = Math.max(0, ...linhas.map((_, i) => producaoTotal(i)));
  const iMelhor = linhas.findIndex((_, i) => producaoTotal(i) === maiorMes);
  const nomeMelhor = iMelhor >= 0 ? nomeCompletoDaLinha(linhas[iMelhor], porMes) : '—';
  const totalPerda = somaK(contam, (k) => r.totais[4 + k] ?? 0);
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

  const paradaDe = (cw: string): Parada | undefined => {
    const f = metas.caminhao.foraDaMeta.find((p) => p.caminhao === cw);
    return (f && paradaNoAno(f, ano)) || undefined;
  };
  const paradaCurva = contam.map((k) => ({ cw: CAMINHOES[k], p: paradaDe(CAMINHOES[k]) })).find((x) => x.p);

  const calor: Calor = {
    titulo: porMes ? 'Taxa de perda por mês' : 'Taxa de perda por dia',
    colunas: linhas.map((l) => nomeCurtoDaLinha(l, porMes)),
    linhas: CAMINHOES.map((cw, k) => ({
      nome: nome(cw),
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
    let acumMeta = 0;
    const meta: PontoCurva[] = [{ dia: 0, valor: 0 }, ...metas.caminhao.meses.map((m, i) => {
      acumMeta += m;
      return { dia: fimDoMes(ano, i + 1), valor: acumMeta };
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
      parada: paradaCurva?.p ? { ...paradaCurva.p, rotulo: `${paradaCurva.cw} em ${paradaCurva.p.rotulo}` } : undefined,
    };
  }

  return {
    id,
    titulo: r.titulo,
    subtitulo: subtituloDoPeriodo(r),
    destaques,
    notaDestaques: fora.length
      ? `(${fora.map((k) => `${CAMINHOES[k]} fora do total acima: ${formatarNumero(r.totais[1 + k] ?? 0, 0)} und no período`).join('; ')})`
      : undefined,
    secao: {
      titulo: 'Soldas e perdas por caminhão',
      legenda: [{ rotulo: 'Soldas', cor: COR_BARRA }, { rotulo: 'Perdas', cor: COR_PERDA }],
      unidades: CAMINHOES.map((cw, k) => ({
        nome: nome(cw),
        resumo: `${formatarNumero(r.totais[1 + k] ?? 0, 0)} und · perdas ${formatarNumero(r.totais[4 + k] ?? 0, 0)}`,
        barras: linhas.map((l, i) => ({ rotulo: nomeCompletoDaLinha(l, porMes), curto: nomeCurtoDaLinha(l, porMes), bom: producaoDe(i, k), ruim: perdaDe(i, k) })),
        // Caminhão fora da meta (ex.: CW02 em FMT): o trecho fica em cinza nas barras também.
        parada: porMes ? paradaDe(cw) : undefined,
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

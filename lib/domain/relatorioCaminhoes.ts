import { metaCaminhaoAte, metaDoAno, type MetasAno } from '@/lib/config/padroes';
import { motivoCaminhao, MOTIVOS_CAMINHAO, type GrupoCaminhao } from '@/lib/domain/caminhaoMotivos';

/**
 * Relatório gerencial dos caminhões de solda: as contas e os textos. O desenho fica em
 * components/relatorios/RelatorioCaminhoes.tsx. Tudo sai dos lançamentos e das metas da tela Configurações.
 */
const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const CORES = ['#2d74c7', '#1fa385', '#e0a32e', '#8e6bd6'];

export interface DiaCaminhao {
  data: string;
  caminhao: string;
  soldas: number;
  reprovadas: number;
  /** null = sem solda e sem motivo conhecido. */
  motivo: string | null;
}

export interface CaminhaoRelatorio {
  codigo: string;
  nome: string;
  cor: string;
  aprovadas: number;
  reprovadas: number;
  diasComSolda: number;
  mediaDia: number;
  aprovacao: number | null;
  porColuna: number[];
  disponibilidade: number | null;
  rodape: string;
}
export interface LinhaMotivoCaminhao {
  codigo: string;
  rotulo: string;
  grupo?: GrupoCaminhao;
  dias: number;
  porCaminhao: number[];
  fracao: number;
}
export interface ColunaCaminhoes {
  rotulo: string;
  /** Mês ou semana que ainda não chegou. */
  futura: boolean;
  meta: number;
  metaCheia: number;
  total: number;
  porCaminhao: { codigo: string; soldas: number; cor: string }[];
}
export interface RelatorioCaminhoes {
  titulo: string;
  porSemana: boolean;
  periodo: string;
  resumo: string;
  notaGrafico: string;
  /** Meta do ano (ou do mês) e a parte dela até o fim do período. */
  meta: { total: number; ate: number; nome: string };
  totais: { aprovadas: number; reprovadas: number; diasComSolda: number; mediaDia: number; aprovacao: number | null };
  caminhoes: CaminhaoRelatorio[];
  fora: CaminhaoRelatorio[];
  colunas: ColunaCaminhoes[];
  disp: { producao: number; programadas: number; perdas: number; diasTotal: number; semRegistro: number; foraDaMeta: number; interna: number; externa: number; disponibilidade: number; linhasPerda: LinhaMotivoCaminhao[]; linhasAtividade: LinhaMotivoCaminhao[] };
  /** Trechos fora da meta no gráfico do ano, em meses corridos (3,8 = fim de março). */
  faixasFora: { de: number; ate: number; rotulo: string }[];
  rotulosFora: string[];
  notas: string[];
}

const br = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const curta = (iso: string) => br(iso).slice(0, 5);
const num = (n: number) => Math.round(n).toLocaleString('pt-BR');
const pct = (f: number, casas = 0) => `${(f * 100 + 1e-9).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`;
const lista = (v: string[]) => (v.length < 2 ? (v[0] ?? '') : `${v.slice(0, -1).join(', ')} e ${v.at(-1)}`);
const FRASE: Record<string, string> = {
  FAIXA_NEGADA: 'A faixa não concedida pelo CCO respondeu',
  CHUVA: 'A chuva respondeu',
  AVARIA: 'A avaria do equipamento respondeu',
  MANUTENCAO: 'A manutenção corretiva respondeu',
  TERCEIROS: 'A indisponibilidade de terceiros respondeu',
  OUTRO: 'Outros motivos responderam',
};

export function montarRelatorioCaminhoes(
  dias: readonly DiaCaminhao[],
  metas: MetasAno,
  nomes: readonly { codigo: string; apelido: string }[],
  p: { ano: number; mes: number | null; inicio: string; fim: string },
  /** Primeira solda de cada caminhão no sistema, para dizer desde quando ele opera. */
  primeiraSolda: Record<string, string> = {},
  observacao: string | null = null,
): RelatorioCaminhoes {
  const doPeriodo = dias.filter((d) => d.data >= p.inicio && d.data <= p.fim);
  const fora = metas.caminhao.foraDaMeta.filter((f) => f.inicio <= p.fim && f.fim >= p.inicio);
  const foraDaMeta = (d: DiaCaminhao) => fora.find((f) => f.caminhao === d.caminhao && d.data >= f.inicio && d.data <= f.fim);
  const contam = metas.caminhao.contam;
  const diasMes = (m: number) => new Date(Date.UTC(p.ano, m, 0)).getUTCDate();
  const mesFim = Number(p.fim.slice(5, 7));
  const diaFim = Number(p.fim.slice(8));

  // Colunas: os 12 meses do ano, ou as semanas do mês (dias 1 a 7, 8 a 14...).
  const semana = (dia: number) => Math.min(5, Math.ceil(dia / 7)) - 1;
  const n = p.mes ? semana(diasMes(p.mes)) + 1 : 12;
  const colunaDe = (data: string) => (p.mes ? semana(Number(data.slice(8))) : Number(data.slice(5, 7)) - 1);
  const metaMes = p.mes ? (metas.caminhao.meses[p.mes - 1] ?? 0) : 0;
  const base = Array.from({ length: n }, (_, i) => {
    if (!p.mes) {
      const cheia = metas.caminhao.meses[i] ?? 0;
      return { rotulo: MESES[i], futura: i + 1 > mesFim, metaCheia: cheia, meta: i + 1 < mesFim ? cheia : i + 1 === mesFim ? (cheia * diaFim) / diasMes(mesFim) : 0 };
    }
    const total = diasMes(p.mes);
    const de = i * 7 + 1;
    const ate = i === 4 ? total : (i + 1) * 7;
    const porDia = metaMes / total;
    return { rotulo: de === ate ? String(de) : `${de} a ${ate}`, futura: de > diaFim, metaCheia: porDia * (ate - de + 1), meta: porDia * Math.max(0, Math.min(ate, diaFim) - de + 1) };
  });

  const conta = (l: DiaCaminhao[], tipo: 'PERDA' | 'ATIVIDADE') => l.filter((d) => motivoCaminhao(d.motivo)?.tipo === tipo).length;
  const interna = (l: DiaCaminhao[]) => l.filter((d) => motivoCaminhao(d.motivo)?.grupo === 'EQUIPAMENTO').length;
  /** Dia com solda é produção, qualquer que seja o motivo; dia fora da meta sai de todas as contas de dias. */
  const separar = (l: DiaCaminhao[]) => {
    const dentro = l.filter((d) => !foraDaMeta(d));
    return { producao: dentro.filter((d) => d.soldas > 0).length, parados: dentro.filter((d) => d.soldas === 0), foraDaMeta: l.length - dentro.length };
  };

  const montarCaminhao = (codigo: string, cor: string): CaminhaoRelatorio => {
    const l = doPeriodo.filter((d) => d.caminhao === codigo);
    const porColuna = Array(n).fill(0) as number[];
    for (const d of l) porColuna[colunaDe(d.data)] += d.soldas;
    const aprovadas = l.reduce((a, d) => a + d.soldas, 0);
    const reprovadas = l.reduce((a, d) => a + d.reprovadas, 0);
    const comSolda = l.filter((d) => d.soldas > 0).length;
    const s = separar(l);
    const operacionais = s.producao + conta(s.parados, 'PERDA');
    const melhor = porColuna.reduce((b, v, i) => (v > porColuna[b] ? i : b), 0);
    const f = fora.find((x) => x.caminhao === codigo);
    const desde = primeiraSolda[codigo];
    const rodape = s.foraDaMeta && f
      ? `${num(s.foraDaMeta)} dias em ${f.rotulo}, fora da apuração`
      : !contam.includes(codigo) && desde && desde.slice(0, 4) === String(p.ano) && desde <= p.fim
        ? `Em operação desde ${curta(desde)}`
        : porColuna[melhor] > 0
          ? `Maior produção ${p.mes ? `semanal: dia ${base[melhor].rotulo}` : `mensal: ${base[melhor].rotulo}`}`
          : 'Sem soldas no período';
    return { codigo, nome: nomes.find((x) => x.codigo === codigo)?.apelido ?? codigo, cor, aprovadas, reprovadas, diasComSolda: comSolda, mediaDia: comSolda ? aprovadas / comSolda : 0, aprovacao: aprovadas + reprovadas ? aprovadas / (aprovadas + reprovadas) : null, porColuna, disponibilidade: operacionais ? 1 - interna(s.parados) / operacionais : null, rodape };
  };
  const caminhoes = contam.map((c, i) => montarCaminhao(c, CORES[i % CORES.length]));
  const outros = nomes.map((x) => x.codigo).filter((c) => !contam.includes(c) && doPeriodo.some((d) => d.caminhao === c)).map((c, i) => montarCaminhao(c, CORES[(contam.length + i) % CORES.length]));

  const naMeta = doPeriodo.filter((d) => contam.includes(d.caminhao));
  const s = separar(naMeta);
  const linhas = (tipo: 'PERDA' | 'ATIVIDADE'): LinhaMotivoCaminhao[] => {
    const total = conta(s.parados, tipo);
    return MOTIVOS_CAMINHAO.filter((m) => m.tipo === tipo)
      .map((m) => {
        const deles = s.parados.filter((d) => d.motivo === m.codigo);
        return { codigo: m.codigo, rotulo: m.rotulo, grupo: 'grupo' in m ? m.grupo : undefined, dias: deles.length, porCaminhao: contam.map((c) => deles.filter((d) => d.caminhao === c).length), fracao: total ? deles.length / total : 0 };
      })
      .filter((l) => l.dias > 0)
      .sort((a, b) => b.dias - a.dias);
  };
  const perdas = conta(s.parados, 'PERDA');
  const programadas = conta(s.parados, 'ATIVIDADE');
  const nInterna = interna(s.parados);
  const operacionais = s.producao + perdas;
  const linhasPerda = linhas('PERDA');

  const soma = (f: (c: CaminhaoRelatorio) => number) => caminhoes.reduce((a, c) => a + f(c), 0);
  const aprovadas = soma((c) => c.aprovadas);
  const reprovadas = soma((c) => c.reprovadas);
  const diasComSolda = soma((c) => c.diasComSolda);
  const aprovacao = aprovadas + reprovadas ? aprovadas / (aprovadas + reprovadas) : null;
  const total = p.mes ? metaMes : metaDoAno(metas);
  const ate = p.mes ? (metaMes * diaFim) / diasMes(p.mes) : metaCaminhaoAte(metas, mesFim, diaFim);
  const nomeMeta = p.mes ? 'do mês' : 'anual';

  // ---------- síntese ----------
  const frases = [
    `${lista([...contam])} ${contam.length > 1 ? 'totalizaram' : 'totalizou'} ${num(aprovadas)} soldas aprovadas no período${ate > 0 ? `, o que corresponde a ${pct(aprovadas / ate)} da meta acumulada (${num(ate)})${total > ate + 0.5 ? ` e a ${pct(aprovadas / total)} da meta ${nomeMeta} (${num(total)})` : ''}` : ''}${aprovacao !== null ? `, com índice de aprovação de ${pct(aprovacao, 1)}` : ''}.`,
  ];
  if (perdas) {
    const maior = linhasPerda[0];
    const maiorInterna = contam.map((c) => ({ c, dias: interna(s.parados.filter((d) => d.caminhao === c)) })).sort((a, b) => b.dias - a.dias)[0];
    const concentra = contam.length > 1 && maiorInterna.dias / Math.max(1, nInterna) >= 0.7 ? `, concentradas no ${maiorInterna.c}` : '';
    frases.push(`${FRASE[maior.codigo]} por ${pct(maior.fracao)} dos dias de indisponibilidade${nInterna && maior.grupo !== 'EQUIPAMENTO' ? `; as causas internas (avaria e manutenção corretiva) representaram ${pct(nInterna / perdas)}${concentra}` : ''}.`);
  }
  for (const c of outros.filter((x) => x.aprovadas > 0)) {
    const desde = primeiraSolda[c.codigo];
    frases.push(`O ${c.codigo}, que não integra a meta, registrou ${num(c.aprovadas)} soldas aprovadas${desde && desde >= p.inicio && desde <= p.fim ? ` desde o início da operação, em ${curta(desde)}` : ' no período'}.`);
  }

  const notas = ['Fonte: lançamentos das equipes soldadoras no Controle de Trilhos. Considera somente soldas aprovadas; as soldas reprovadas correspondem aos cortes.'];
  for (const f of fora) notas.push(`O ${f.caminhao} em ${f.rotulo} (${curta(f.inicio)} a ${curta(f.fim)}) não integra a apuração.`);
  if (outros.length) notas.push(`${lista(outros.map((c) => c.codigo))} não ${outros.length > 1 ? 'integram' : 'integra'} a meta.`);
  if (observacao?.trim()) notas.push(`Observação: ${observacao.trim()}`);

  const posicao = (data: string, fim: boolean) => (data < `${p.ano}-01-01` ? 0 : data > `${p.ano}-12-31` ? 12 : Number(data.slice(5, 7)) - 1 + (Number(data.slice(8)) - (fim ? 0 : 1)) / diasMes(Number(data.slice(5, 7))));
  const mesAberto = !p.mes && diaFim < diasMes(mesFim);
  return {
    titulo: p.mes ? `${MESES[p.mes - 1]} ${p.ano}` : String(p.ano),
    porSemana: !!p.mes,
    periodo: `Período de ${br(p.inicio)} a ${br(p.fim)} · por data da solda`,
    resumo: frases.join(' '),
    notaGrafico: `Considera apenas os caminhões que compõem a meta.${mesAberto ? ` ${MESES_LONGOS[mesFim - 1].replace(/^./, (x) => x.toUpperCase())} apurado até ${curta(p.fim)}.` : ''}`,
    meta: { total, ate, nome: nomeMeta },
    totais: { aprovadas, reprovadas, diasComSolda, mediaDia: diasComSolda ? aprovadas / diasComSolda : 0, aprovacao },
    caminhoes,
    fora: outros,
    colunas: base.map((b, i) => ({ ...b, porCaminhao: caminhoes.map((c) => ({ codigo: c.codigo, soldas: c.porColuna[i], cor: c.cor })), total: caminhoes.reduce((a, c) => a + c.porColuna[i], 0) })),
    disp: { producao: s.producao, programadas, perdas, diasTotal: operacionais + programadas, semRegistro: s.parados.filter((d) => !motivoCaminhao(d.motivo)).length, foraDaMeta: s.foraDaMeta, interna: nInterna, externa: perdas - nInterna, disponibilidade: operacionais ? 1 - nInterna / operacionais : 1, linhasPerda, linhasAtividade: linhas('ATIVIDADE') },
    faixasFora: p.mes ? [] : fora.filter((f) => contam.includes(f.caminhao)).map((f) => ({ de: posicao(f.inicio, false), ate: posicao(f.fim, true), rotulo: `${f.caminhao} em ${f.rotulo} · fora da apuração` })),
    rotulosFora: [...new Set(fora.filter((f) => contam.includes(f.caminhao)).map((f) => f.rotulo))],
    notas,
  };
}

import { causa, GRUPOS_PERDA, lerCausa, lerManutencao, type CausaEstaleiro, type GrupoPerda, type Manutencao, type Parada } from '@/lib/domain/estaleiroCausas';

/**
 * Relatório gerencial do estaleiro de soldas: aqui só as contas e os textos; o desenho fica em
 * components/relatorios/RelatorioEstaleiro.tsx. Tudo sai dos lançamentos, sem nada digitado para o relatório.
 */

/** Até este dia as manutenções foram conferidas uma a uma e vêm gravadas; depois dele são lidas dos lançamentos. */
export const CONFERIDO_ATE = '2026-12-21';

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** O que existe no sistema sobre um dia. */
export interface DiaLancado {
  data: string;
  soldas: number | null;
  cortes: number | null;
  observacao: string | null;
  paradas: Parada[];
  /** Escolha gravada (vence a leitura automática). */
  gravado: { motivo: CausaEstaleiro | null; manutencao: Manutencao | null } | null;
}

export interface DiaApurado {
  data: string;
  soldas: number;
  cortes: number;
  meta: number;
  desafio: number;
  trabalho: boolean;
  lancado: boolean;
  observacao: string | null;
  motivo: CausaEstaleiro | null;
  origem: 'conferido' | 'observacao' | 'paradas' | null;
  manutencao: Manutencao | null;
}

const diasDoMes = (ano: number, mes: number) => new Date(Date.UTC(ano, mes, 0)).getUTCDate();
const isoDe = (ano: number, mes: number, dia: number) => `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;

/** Um dia por linha, do dia 1º de janeiro a 31 de dezembro, com meta diária, causa e manutenção. */
export function apurarDias(ano: number, lancados: readonly DiaLancado[], metas: { meses: readonly number[]; desafio: readonly number[] }, diaUtil: (iso: string) => boolean): DiaApurado[] {
  const mapa = new Map(lancados.map((l) => [l.data, l]));
  const saida: DiaApurado[] = [];
  for (let m = 1; m <= 12; m++) {
    const doMes = Array.from({ length: diasDoMes(ano, m) }, (_, i) => {
      const data = isoDe(ano, m, i + 1);
      const l = mapa.get(data);
      const lido = !l?.gravado?.motivo ? lerCausa(l?.observacao, l?.paradas) : null;
      const motivo = l?.gravado?.motivo ?? lido?.motivo ?? null;
      // Dia com causa escolhida à mão é dia de escala, mesmo em ponto facultativo.
      const trabalho = l?.gravado?.motivo ? motivo !== 'FOLGA' : diaUtil(data) && motivo !== 'FOLGA';
      return {
        data,
        soldas: l?.soldas ?? 0,
        cortes: l?.cortes ?? 0,
        meta: 0,
        desafio: 0,
        trabalho,
        lancado: !!l && (l.soldas != null || !!l.observacao?.trim()),
        observacao: l?.observacao ?? null,
        motivo,
        origem: l?.gravado?.motivo ? ('conferido' as const) : (lido?.origem ?? null),
        manutencao: l?.gravado?.manutencao ?? null,
      };
    });
    // A meta do mês é repartida pelos dias de escala daquele mês.
    const n = doMes.filter((d) => d.trabalho).length;
    for (const base of doMes) {
      const d: DiaApurado = base.trabalho && n ? { ...base, meta: (metas.meses[m - 1] ?? 0) / n, desafio: (metas.desafio[m - 1] ?? 0) / n } : base;
      // Com a meta batida não há perda para explicar: a causa lida é descartada (a escolhida à mão fica).
      if (d.origem !== 'conferido' && d.trabalho && !abaixoDaMeta(d)) Object.assign(d, { motivo: null, origem: null });
      if (d.trabalho && !d.manutencao && d.data > CONFERIDO_ATE) d.manutencao = lerManutencao(d.observacao, mapa.get(d.data)?.paradas ?? [], d.motivo);
      saida.push(d);
    }
  }
  return saida;
}

/** Dia de escala que ficou abaixo da meta e por isso precisa de causa. */
export const abaixoDaMeta = (d: DiaApurado) => d.trabalho && d.meta > 0 && d.soldas < d.meta - 1e-6;

export interface LinhaCausa {
  codigo: string;
  rotulo: string;
  grupo: GrupoPerda;
  dias: number;
  semProducao: number;
  abaixo: number;
  falta: number;
}
export interface ColunaEstaleiro {
  rotulo: string;
  /** null = ainda não chegou. */
  soldas: number | null;
  meta: number;
  desafio: number;
  motivo: string | null;
  programada: number;
  corretiva: number;
}
export interface RelatorioEstaleiro {
  ano: number;
  mes: number | null;
  titulo: string;
  periodo: string;
  fim: string;
  resumo: string;
  notaGrafico: string;
  colunas: ColunaEstaleiro[];
  soldas: number;
  cortes: number;
  diasComProducao: number;
  /** Meta do ano (ou do mês) inteiro e a meta só até o fim do período. */
  metaTotal: number;
  metaAte: number;
  desafioAte: number;
  dias: { escala: number; naMeta: number; regular: number; programadas: number; perdas: number; semProducao: number; acimaDoDesafio: number };
  melhorDia: { data: string; soldas: number } | null;
  melhorColuna: { rotulo: string; soldas: number } | null;
  colunasNaMeta: number;
  colunasTotal: number;
  /** Dias de escala sem falha de máquina ÷ dias de escala fora das atividades programadas. */
  linha: { previstos: number; parados: number; schlatter: number; disponibilidade: number };
  falta: number;
  grupos: { grupo: GrupoPerda; dias: number; falta: number }[];
  causas: LinhaCausa[];
  manutencao: { semanal: number; parada: number; corretiva: number; corretivaNaMeta: number };
  pendentes: number;
  notas: string[];
}

const br = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const num = (n: number) => Math.round(n).toLocaleString('pt-BR');
const pct = (f: number, casas = 0) => `${(f * 100 + 1e-9).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`;
const dias = (n: number) => `${num(n)} ${n === 1 ? 'dia' : 'dias'}`;
const artigo = (codigo: string) => ({ AVARIA: 'as ', TRILHEIRO: 'os ', PROCESSO: 'o ' })[codigo] ?? 'a ';
const lista = (v: string[]) => (v.length < 2 ? (v[0] ?? '') : `${v.slice(0, -1).join(', ')} e ${v.at(-1)}`);

/** Meses que concentram a causa: só cita quando um ou dois meses respondem por pelo menos 60% dela. */
function concentracao(ds: DiaApurado[]): string {
  const porMes = new Map<number, number>();
  for (const d of ds) porMes.set(Number(d.data.slice(5, 7)), (porMes.get(Number(d.data.slice(5, 7))) ?? 0) + d.meta - d.soldas);
  const total = [...porMes.values()].reduce((a, b) => a + b, 0);
  const ordem = [...porMes].sort((a, b) => b[1] - a[1]);
  if (porMes.size < 2 || !total) return '';
  const quantos = ordem[0][1] / total >= 0.6 ? 1 : (ordem[0][1] + ordem[1][1]) / total >= 0.6 ? 2 : 0;
  return quantos ? ` em ${lista(ordem.slice(0, quantos).map(([m]) => m).sort((a, b) => a - b).map((m) => MESES_LONGOS[m - 1]))}` : '';
}

export function montarRelatorioEstaleiro(todos: DiaApurado[], p: { ano: number; mes: number | null; inicio: string; fim: string }): RelatorioEstaleiro {
  const ds = todos.filter((d) => d.data >= p.inicio && d.data <= p.fim);
  const escala = ds.filter((d) => d.trabalho);
  const soma = (l: DiaApurado[], f: (d: DiaApurado) => number) => l.reduce((a, d) => a + f(d), 0);
  const soldas = soma(ds, (d) => d.soldas);
  const metaAte = soma(ds, (d) => d.meta);
  const desafioAte = soma(ds, (d) => d.desafio);
  const metaTotal = soma(p.mes ? todos.filter((d) => Number(d.data.slice(5, 7)) === p.mes) : todos, (d) => d.meta);

  const baixos = escala.filter(abaixoDaMeta);
  const tipo = (d: DiaApurado) => causa(d.motivo)?.tipo ?? null;
  const programadas = baixos.filter((d) => tipo(d) === 'ATIVIDADE');
  const normais = baixos.filter((d) => tipo(d) === 'NORMAL');
  const perdas = baixos.filter((d) => tipo(d) === 'PERDA' || tipo(d) === null);
  const naMeta = escala.length - baixos.length;
  const falta = (l: DiaApurado[]) => soma(l, (d) => d.meta - d.soldas);

  const porCausa = new Map<string, DiaApurado[]>();
  for (const d of perdas) porCausa.set(d.motivo ?? 'SEM_CAUSA', [...(porCausa.get(d.motivo ?? 'SEM_CAUSA') ?? []), d]);
  const causas: LinhaCausa[] = [...porCausa]
    .map(([codigo, l]) => {
      const c = causa(codigo);
      return { codigo, rotulo: c?.rotulo ?? GRUPOS_PERDA.SEM_CAUSA.rotulo, grupo: c?.grupo ?? ('SEM_CAUSA' as const), dias: l.length, semProducao: l.filter((d) => d.soldas === 0).length, abaixo: l.filter((d) => d.soldas > 0).length, falta: Math.round(falta(l)) };
    })
    .sort((a, b) => b.falta - a.falta);
  const grupos = (Object.keys(GRUPOS_PERDA) as GrupoPerda[])
    .map((grupo) => ({ grupo, dias: causas.filter((c) => c.grupo === grupo).reduce((a, c) => a + c.dias, 0), falta: causas.filter((c) => c.grupo === grupo).reduce((a, c) => a + c.falta, 0) }))
    .filter((g) => g.dias)
    .sort((a, b) => b.falta - a.falta);

  // Colunas do gráfico: os 12 meses, ou cada dia do mês.
  const chaves = p.mes ? Array.from({ length: diasDoMes(p.ano, p.mes) }, (_, i) => isoDe(p.ano, p.mes!, i + 1)) : Array.from({ length: 12 }, (_, i) => isoDe(p.ano, i + 1, 1).slice(0, 7));
  const colunas: ColunaEstaleiro[] = chaves.map((k, i) => {
    const l = ds.filter((d) => d.data.startsWith(k));
    const c = { rotulo: p.mes ? String(i + 1) : MESES[i], soldas: l.length ? soma(l, (d) => d.soldas) : null, meta: soma(l, (d) => d.meta), desafio: soma(l, (d) => d.desafio) };
    // Fator do mês: a causa que passou da metade da perda; se nenhuma passou, o grupo que mais pesou.
    let motivo: string | null = null;
    if (!p.mes && c.soldas !== null && c.meta > 0 && c.soldas < c.meta) {
      const f = new Map<string, number>();
      const g = new Map<GrupoPerda, number>();
      for (const d of perdas.filter((x) => x.data.startsWith(k))) {
        const v = d.meta - d.soldas;
        const x = causa(d.motivo);
        f.set(x?.curto ?? 'em apuração', (f.get(x?.curto ?? 'em apuração') ?? 0) + v);
        g.set(x?.grupo ?? 'SEM_CAUSA', (g.get(x?.grupo ?? 'SEM_CAUSA') ?? 0) + v);
      }
      const maior = [...f].sort((a, b) => b[1] - a[1])[0];
      const grupo = [...g].sort((a, b) => b[1] - a[1])[0];
      const curtoGrupo: Record<GrupoPerda, string> = { LOGISTICA: 'logística', EQUIPAMENTO: 'avarias', PROCESSO: 'processo', EXTERNO: 'externo', OUTROS: 'outras', SEM_CAUSA: 'em apuração' };
      if (maior) motivo = maior[1] > [...f.values()].reduce((a, b) => a + b, 0) / 2 ? maior[0] : curtoGrupo[grupo[0]];
    }
    return { ...c, motivo, programada: l.filter((d) => d.manutencao === 'PROGRAMADA').length, corretiva: l.filter((d) => d.manutencao === 'CORRETIVA').length };
  });
  const comMeta = colunas.filter((c) => c.soldas !== null && c.meta > 0);
  const melhor = comMeta.reduce<ColunaEstaleiro | null>((a, c) => (!a || c.soldas! > a.soldas! ? c : a), null);
  const melhorDia = ds.reduce<DiaApurado | null>((a, d) => (d.soldas > (a?.soldas ?? 0) ? d : a), null);

  const equipamento = perdas.filter((d) => causa(d.motivo)?.grupo === 'EQUIPAMENTO');
  const previstos = escala.length - programadas.length;
  const disponibilidade = previstos ? 1 - equipamento.length / previstos : 1;
  const manut = (m: Manutencao) => escala.filter((d) => d.manutencao === m);
  const parada = manut('PROGRAMADA').filter((d) => d.motivo === 'PROGRAMADA').length;
  // Soma dos valores já arredondados, para a coluna da tabela fechar com o total.
  const totalFalta = causas.reduce((a, c) => a + c.falta, 0);

  // ---------- síntese ----------
  const frases = [
    `O estaleiro realizou ${num(soldas)} soldas no período, o que corresponde a ${pct(soldas / (metaAte || 1))} da meta acumulada (${num(metaAte)})${metaTotal > metaAte + 0.5 ? ` e a ${pct(soldas / metaTotal)} da meta ${p.mes ? 'do mês' : 'anual'} (${num(metaTotal)})` : ''}.`,
    `A meta diária foi atingida em ${naMeta} dos ${dias(escala.length)} de trabalho.`,
  ];
  if (totalFalta > 0) {
    const [g1, g2] = grupos;
    const daPrimeira = causas.find((c) => c.grupo === g1.grupo)!;
    const nome: Record<GrupoPerda, string> = { LOGISTICA: 'A logística da usina respondeu', EQUIPAMENTO: 'As avarias da Schlatter e da linha responderam', PROCESSO: 'O processo de solda respondeu', EXTERNO: 'Os fatores externos responderam', OUTROS: 'Outras origens responderam', SEM_CAUSA: 'Os dias com causa em apuração responderam' };
    const temDestaque = g1.grupo !== 'SEM_CAUSA' && g1.grupo !== 'OUTROS' && causas.filter((c) => c.grupo === g1.grupo).length > 1;
    frases.push(`${nome[g1.grupo]} por ${pct(g1.falta / totalFalta)} das perdas de produção${temDestaque ? `, com destaque para ${artigo(daPrimeira.codigo)}${daPrimeira.rotulo[0].toLowerCase()}${daPrimeira.rotulo.slice(1)}${concentracao(porCausa.get(daPrimeira.codigo)!)}` : ''}.`);
    if (g2 && g2.falta / totalFalta >= 0.05) frases.push(`${nome[g2.grupo]} por ${pct(g2.falta / totalFalta)}.`);
  }
  if (previstos) frases.push(`A disponibilidade da linha foi de ${pct(disponibilidade, 1)}.`);
  // Parada em curso: os últimos dias de escala seguidos em parada programada.
  const seq: DiaApurado[] = [];
  for (const d of [...escala].reverse()) {
    if (d.motivo !== 'PROGRAMADA' || d.soldas > 0) break;
    seq.unshift(d);
  }
  if (seq.length > 1) frases.push(`A Schlatter encontra-se em parada programada para manutenção desde ${br(seq[0].data).slice(0, 5)}.`);

  const ultima = ds.at(-1)?.data ?? p.fim;
  const mesAberto = !p.mes && Number(ultima.slice(8)) < diasDoMes(p.ano, Number(ultima.slice(5, 7)));
  return {
    ano: p.ano,
    mes: p.mes,
    titulo: p.mes ? `${MESES_LONGOS[p.mes - 1]} ${p.ano}` : String(p.ano),
    periodo: `Período de ${br(p.inicio)} a ${br(p.fim)} · por data da solda`,
    fim: p.fim,
    resumo: frases.join(' '),
    notaGrafico: p.mes
      ? 'Produção de cada dia. O traço preto é a meta do dia e o verde é o desafio; dias sem traço são de folga.'
      : `Percentual de atendimento à meta mensal e, nos meses abaixo da meta, o principal fator de impacto.${mesAberto ? ` ${MESES_LONGOS[Number(ultima.slice(5, 7)) - 1].replace(/^./, (x) => x.toUpperCase())} apurado até ${br(ultima).slice(0, 5)}.` : ''}`,
    colunas,
    soldas,
    cortes: soma(ds, (d) => d.cortes),
    diasComProducao: ds.filter((d) => d.soldas > 0).length,
    metaTotal,
    metaAte,
    desafioAte,
    dias: {
      escala: escala.length,
      naMeta,
      regular: naMeta + normais.length,
      programadas: programadas.length,
      perdas: perdas.length,
      semProducao: escala.filter((d) => d.soldas === 0).length,
      acimaDoDesafio: escala.filter((d) => d.desafio > 0 && d.soldas >= d.desafio - 1e-6).length,
    },
    melhorDia: melhorDia && { data: melhorDia.data, soldas: melhorDia.soldas },
    melhorColuna: melhor && { rotulo: melhor.rotulo, soldas: melhor.soldas! },
    colunasNaMeta: comMeta.filter((c) => c.soldas! >= c.meta - 1e-6).length,
    colunasTotal: comMeta.length,
    linha: { previstos, parados: equipamento.length, schlatter: equipamento.filter((d) => d.motivo !== 'LINHA').length, disponibilidade },
    falta: totalFalta,
    grupos,
    causas,
    manutencao: { semanal: manut('PROGRAMADA').length - parada, parada, corretiva: manut('CORRETIVA').length, corretivaNaMeta: manut('CORRETIVA').filter((d) => !abaixoDaMeta(d)).length },
    pendentes: perdas.filter((d) => !d.motivo).length,
    notas: [
      'Fonte: produção, cortes, observações e paradas registrados no Controle de Trilhos. A meta do mês é repartida pelos dias de escala.',
      'Índice de cortes: relação entre cortes e soldas realizadas, incluindo amostras e testes. Cada dia com perda de produção é atribuído à causa principal. Percentuais arredondados.',
    ],
  };
}

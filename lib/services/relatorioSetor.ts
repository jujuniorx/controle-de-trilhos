import { lancamentosInfra } from '@/lib/services/trilhoInfra';
import { prisma } from '@/lib/db';
import { dataQueVale, filtroDataQueVale } from '@/lib/domain/dataQueVale';
import { buscarMovimentacoesRelatorio, pesoMovimentacao } from '@/lib/services/relatorio';
import { pesosPorChave } from '@/lib/services/graficosRelatorio';
import { CAMINHOES_ATIVOS, TRILHEIROS } from '@/lib/services/usina';
import { TURMAS_GERACAO } from '@/lib/domain/geracaoTurmas';
import { metasDoAno, parametros, cadastros } from '@/lib/services/configuracao';
import type { Cadastros, MetasAno, Parametros } from '@/lib/config/padroes';

/** Relatórios por setor: cada um sai como imagem (PNG) por ano inteiro ou por mês. */
export const SETORES = [
  { slug: 'patio', titulo: 'Pátio (movimentação)' },
  { slug: 'serra', titulo: 'Serra' },
  { slug: 'geracao', titulo: 'Geração de trilho' },
  { slug: 'estaleiro', titulo: 'Estaleiro de solda' },
  { slug: 'caminhoes', titulo: 'Caminhões de solda' },
  { slug: 'trilheiros', titulo: 'Trilheiros' },
] as const;

export type SetorSlug = (typeof SETORES)[number]['slug'];

/** Primeiro dia em que o real da geração vem dos recebimentos do sistema (equipe por recebimento). */
export const DATA_CORTE_REAL_SISTEMA = '2026-12-01';

export const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
export const MESES_LONGOS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

export function ehSetor(valor: string | undefined): valor is SetorSlug {
  return SETORES.some((s) => s.slug === valor);
}

export function nomeSetor(slug: SetorSlug): string {
  return SETORES.find((s) => s.slug === slug)?.titulo ?? slug;
}

/** Data de hoje em São Paulo, no formato AAAA-MM-DD. */
export function hojeSP(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
}

export interface ColunaRelatorio {
  rotulo: string;
  casas: number;
  unidade: string;
}

export interface PeriodoRelatorio {
  ano: number;
  mes: number | null;
  /** No ano inteiro: mês em que o relatório foi cortado (até o último dia dele), ou null. */
  ate: number | null;
  inicio: string;
  fim: string;
  /** Verdadeiro quando o período ainda não acabou (ano ou mês em andamento). */
  parcial: boolean;
  rotulo: string;
}

export interface LinhaRelatorio {
  chave: string;
  rotulo: string;
  valores: number[];
}

export interface RelatorioSetor {
  slug: SetorSlug;
  titulo: string;
  periodo: PeriodoRelatorio;
  colunas: ColunaRelatorio[];
  totais: number[];
  linhas: LinhaRelatorio[];
  /** Colunas que compõem a primeira (total) e aparecem empilhadas no gráfico. Vazio = barra simples. */
  empilhar: number[];
  /** Data (AAAA-MM-DD) do último lançamento com valor dentro do período, ou null se não houve nenhum. */
  ultimoLancamento: string | null;
  /** Metas, fatores e cadastros do ano do relatório (tela Configurações). Sem eles, valem os padrões. */
  metas?: MetasAno;
  parametros?: Parametros;
  cadastros?: Cadastros;
}

const pad = (n: number) => String(n).padStart(2, '0');
const br = (iso: string) => iso.split('-').reverse().join('/');

/**
 * Lê ano e mês da URL. Ano fora do intervalo cai no ano atual; mês vazio ou inválido é o ano inteiro.
 * O fim do período nunca passa de hoje.
 */
/**
 * Período do relatório: ano inteiro ou um mês. No ano inteiro, `atePedido` (1 a 12) corta no último
 * dia daquele mês (ex.: até novembro = 01/01 a 30/11), para fechar o relatório num mês já encerrado.
 */
export function periodoDoRelatorio(anoPedido: string | undefined, mesPedido: string | undefined, hoje: string, atePedido?: string): PeriodoRelatorio {
  const anoAtual = Number(hoje.slice(0, 4));
  const anoNum = Number(anoPedido);
  const ano = Number.isInteger(anoNum) && anoNum >= 2020 && anoNum <= anoAtual ? anoNum : anoAtual;
  const mesNum = Number(mesPedido);
  const mes = Number.isInteger(mesNum) && mesNum >= 1 && mesNum <= 12 ? mesNum : null;

  const inicio = `${ano}-${pad(mes ?? 1)}-01`;
  const ultimoDia = new Date(Date.UTC(ano, mes ?? 12, 0)).getUTCDate();
  const ateNum = Number(atePedido);
  const ate = !mes && Number.isInteger(ateNum) && ateNum >= 1 && ateNum < 12 ? ateNum : null;
  const fimAno = `${ano}-${pad(mes ?? 12)}-${pad(ultimoDia)}`;
  const fimPrevisto = ate ? `${ano}-${pad(ate)}-${pad(new Date(Date.UTC(ano, ate, 0)).getUTCDate())}` : fimAno;
  const fim = fimPrevisto < hoje ? fimPrevisto : hoje;
  const parcial = fim < fimAno;
  const rotulo = mes
    ? `${MESES_LONGOS[mes - 1][0].toUpperCase()}${MESES_LONGOS[mes - 1].slice(1)} de ${ano}`
    : `Ano de ${ano}`;

  return { ano, mes, ate, inicio, fim, parcial, rotulo: parcial ? `${rotulo} (até ${br(fim)})` : rotulo };
}

type Registro = { data: Date; valores: number[] };

interface DefinicaoSetor {
  colunas: ColunaRelatorio[];
  /** Colunas que contam como lançamento para a data "até" do subtítulo (padrão: todas). Na geração, só o real. */
  colunasLancamento?: number[];
  coletar: (inicio: string, fim: string) => Promise<Registro[]>;
  empilhar?: number[];
}

const faixa = (inicio: string, fim: string) => ({
  gte: new Date(`${inicio}T00:00:00Z`),
  lte: new Date(`${fim}T00:00:00Z`),
});

/** Materiais do pátio, na ordem das colunas de recebido e enviado. */
export const MATERIAIS_PATIO = [
  { codigo: 'NOVO', nome: 'Novo' },
  { codigo: 'REEMPREGO', nome: 'Reemprego' },
  { codigo: 'SUCATA', nome: 'Sucata' },
] as const;

/**
 * Peso da movimentação por material, na mesma regra do pesoMovimentacao (a soma dá o mesmo total).
 * Recebimento cai nas 3 primeiras posições e enviado nas 3 últimas. O peso real da sucata sem grupo de
 * sucata (chave "Outros") conta como sucata.
 */
export function pesoPorMaterial(mov: Parameters<typeof pesoMovimentacao>[0]): number[] {
  const porMaterial = pesosPorChave(mov, (g) => g.tipoMaterial);
  const doMaterial = (codigo: string) => (porMaterial.get(codigo) ?? 0) + (codigo === 'SUCATA' ? (porMaterial.get('Outros') ?? 0) : 0);
  const valores = MATERIAIS_PATIO.map((m) => doMaterial(m.codigo));
  const zeros = MATERIAIS_PATIO.map(() => 0);
  return mov.tipo === 'RECEBIMENTO' ? [...valores, ...zeros] : [...zeros, ...valores];
}

const DEFINICOES: Record<SetorSlug, DefinicaoSetor> = {
  patio: {
    colunas: [
      { rotulo: 'Movimentações', casas: 0, unidade: 'und' },
      { rotulo: 'Peças', casas: 0, unidade: 'pç' },
      { rotulo: 'Metros', casas: 1, unidade: 'm' },
      { rotulo: 'Toneladas', casas: 3, unidade: 't' },
      // 4-6: recebido por material (Novo, Reemprego, Sucata); 7-9: enviado por material, em toneladas.
      ...MATERIAIS_PATIO.flatMap((m) => [{ rotulo: `Recebido ${m.nome}`, casas: 3, unidade: 't' }]),
      ...MATERIAIS_PATIO.flatMap((m) => [{ rotulo: `Enviado ${m.nome}`, casas: 3, unidade: 't' }]),
    ],
    coletar: async (inicio, fim) => {
      const movs = await buscarMovimentacoesRelatorio({ dataInicio: inicio, dataFim: fim });
      return movs.map((mov) => {
        const pecas = mov.grupos.reduce((t, g) => t + g.medicoes.reduce((a, m) => a + m.quantidade, 0), 0);
        const metros = mov.grupos.reduce((t, g) => t + Number(g.metrosTotal), 0);
        return { data: dataQueVale(mov) ?? mov.createdAt, valores: [1, pecas, metros, pesoMovimentacao(mov), ...pesoPorMaterial(mov)] };
      });
    },
  },

  serra: {
    colunas: [
      { rotulo: 'Trilhos (barras)', casas: 0, unidade: 'und' },
      { rotulo: 'Metros', casas: 1, unidade: 'm' },
      // 2-3: barras de cada composição.
      { rotulo: 'Barras W61', casas: 0, unidade: 'und' },
      { rotulo: 'Barras W62', casas: 0, unidade: 'und' },
      // 4: trilho infra (fica na serra, conta na meta).
      { rotulo: 'Barras trilho infra', casas: 0, unidade: 'und' },
    ],
    coletar: async (inicio, fim) => {
      const linhas = await prisma.composicaoDia.findMany({
        where: { data: faixa(inicio, fim) },
        select: { data: true, barras: true, ativo: true },
      });
      const { gte, lte } = faixa(inicio, fim);
      const infra = await lancamentosInfra(gte, lte);
      const { metrosPorBarra } = await parametros();
      return [
        ...linhas.map((l) => {
          const barras = l.barras ?? 0;
          return { data: l.data, valores: [barras, barras * metrosPorBarra, l.ativo === 'W61' ? barras : 0, l.ativo === 'W62' ? barras : 0, 0] };
        }),
        ...infra.map((i) => ({ data: new Date(`${i.data}T00:00:00Z`), valores: [i.barras, i.metros, 0, 0, i.barras] })),
      ];
    },
  },

  geracao: {
    // 0-4: plano por turma; 5-9: real por turma (ordem de TURMAS_GERACAO).
    colunasLancamento: TURMAS_GERACAO.map((_, k) => TURMAS_GERACAO.length + k),
    colunas: [
      ...TURMAS_GERACAO.map((t) => ({ rotulo: `Plano ${t.nome}`, casas: 1, unidade: 'm' })),
      ...TURMAS_GERACAO.map((t) => ({ rotulo: `Real ${t.nome}`, casas: 1, unidade: 'm' })),
    ],
    coletar: async (inicio, fim) => {
      // Real da equipe = medição da usina + venda direta do mesmo dia (venda direta não passa pelo pátio).
      const [linhas, vendas] = await Promise.all([
        prisma.planoRealTurma.findMany({
          where: { data: faixa(inicio, fim) },
          select: { data: true, turma: true, plano: true, realUsina: true },
        }),
        prisma.vendaDiretaGeracao.findMany({
          where: { data: faixa(inicio, fim) },
          select: { data: true, turma: true, metros: true },
        }),
      ]);
      const n = TURMAS_GERACAO.length;
      const porDia = new Map<string, { data: Date; valores: number[] }>();
      const dia = (data: Date) => {
        const chave = data.toISOString().slice(0, 10);
        let e = porDia.get(chave);
        if (!e) {
          e = { data, valores: new Array(n * 2).fill(0) };
          porDia.set(chave, e);
        }
        return e;
      };
      const porDiaPorChave = (chave: string) => {
        let e = porDia.get(chave);
        if (!e) {
          e = { data: new Date(`${chave}T00:00:00Z`), valores: new Array(n * 2).fill(0) };
          porDia.set(chave, e);
        }
        return e;
      };
      // A partir de DATA_CORTE_REAL_SISTEMA o real vem dos recebimentos do sistema (com equipe),
      // e não mais da planilha da usina. Antes disso, continua a planilha.
      const cortePorDia = (chave: string) => chave >= DATA_CORTE_REAL_SISTEMA;
      for (const l of linhas) {
        const e = dia(l.data);
        const k = TURMAS_GERACAO.findIndex((t) => t.codigo === l.turma);
        if (k >= 0) {
          e.valores[k] = Number(l.plano);
          if (!cortePorDia(l.data.toISOString().slice(0, 10))) e.valores[n + k] += Number(l.realUsina);
        }
      }
      for (const v of vendas) {
        const k = TURMAS_GERACAO.findIndex((t) => t.codigo === v.turma);
        if (k >= 0) dia(v.data).valores[n + k] += Number(v.metros);
      }

      // Recebimentos do sistema com equipe: metros de geração (trilho novo fica de fora).
      const recebidos = await prisma.movimentacao.findMany({
        where: {
          tipo: 'RECEBIMENTO',
          equipeGeracao: { not: null },
          // A geração conta no dia do carregamento (antigo sem carregamento: no da chegada). As datas são gravadas à
          // meia-noite UTC do próprio dia (ex.: 2026-12-03T00:00Z).
          ...filtroDataQueVale({ gte: new Date(`${DATA_CORTE_REAL_SISTEMA}T00:00:00Z`), lte: new Date(`${fim}T23:59:59Z`) }),
        },
        select: {
          tipo: true,
          dataMovimentacao: true,
          dataCarregamento: true,
          equipeGeracao: true,
          grupos: { select: { metrosTotal: true, tipoMaterial: true } },
        },
      });
      for (const r of recebidos) {
        const data = dataQueVale(r);
        if (!data || !r.equipeGeracao) continue;
        const k = TURMAS_GERACAO.findIndex((t) => t.codigo === r.equipeGeracao);
        if (k < 0) continue;
        const chave = data.toISOString().slice(0, 10);
        const metros = r.grupos
          .filter((g) => g.tipoMaterial !== 'NOVO')
          .reduce((soma, g) => soma + Number(g.metrosTotal ?? 0), 0);
        const e = porDiaPorChave(chave);
        if (e) e.valores[n + k] += metros;
      }
      return [...porDia.values()];
    },
  },

  estaleiro: {
    colunas: [
      { rotulo: 'Soldas', casas: 0, unidade: 'und' },
      { rotulo: 'Cortes', casas: 0, unidade: 'und' },
    ],
    coletar: async (inicio, fim) => {
      const dias = await prisma.estaleiroDia.findMany({
        where: { data: faixa(inicio, fim) },
        select: { data: true, soldas: true, cortes: true },
      });
      return dias.map((d) => ({ data: d.data, valores: [d.soldas ?? 0, d.cortes ?? 0] }));
    },
  },

  caminhoes: {
    empilhar: [1, 2, 3],
    colunas: [
      { rotulo: 'Produção total', casas: 0, unidade: 'und' },
      ...CAMINHOES_ATIVOS.map((c) => ({ rotulo: c, casas: 0, unidade: 'und' })),
      ...CAMINHOES_ATIVOS.map((c) => ({ rotulo: `Perdas ${c}`, casas: 0, unidade: 'und' })),
      { rotulo: 'Perdas total', casas: 0, unidade: 'und' },
    ],
    coletar: async (inicio, fim) => {
      const linhas = await prisma.caminhaoSoldaDia.findMany({
        where: { data: faixa(inicio, fim) },
        select: { data: true, caminhao: true, producaoDiaria: true, perdaDiaria: true },
      });
      return linhas.map((l) => {
        const producao = l.producaoDiaria ?? 0;
        const perda = l.perdaDiaria ?? 0;
        const porCaminhao = CAMINHOES_ATIVOS.map((c) => (l.caminhao === c ? producao : 0));
        const perdaPorCaminhao = CAMINHOES_ATIVOS.map((c) => (l.caminhao === c ? perda : 0));
        return { data: l.data, valores: [producao, ...porCaminhao, ...perdaPorCaminhao, perda] };
      });
    },
  },

  trilheiros: {
    colunas: [
      { rotulo: 'Giros', casas: 0, unidade: 'und' },
      { rotulo: 'Carregados', casas: 0, unidade: 'und' },
      { rotulo: 'Descarregados', casas: 0, unidade: 'und' },
      // 3-5: descarregados de cada trilheiro (E40, E42, E46).
      ...TRILHEIROS.map((t) => ({ rotulo: `Descarregados ${t}`, casas: 0, unidade: 'und' })),
    ],
    coletar: async (inicio, fim) => {
      const giros = await prisma.trilheiroGiro.findMany({
        where: { boEm: faixa(inicio, fim) },
        select: { boEm: true, carregados: true, descarregados: true, trilheiro: true },
      });
      return giros
        .filter((g) => g.boEm)
        .map((g) => ({
          data: g.boEm as Date,
          valores: [1, g.carregados, g.descarregados, ...TRILHEIROS.map((t) => (g.trilheiro === t ? g.descarregados : 0))],
        }));
    },
  },
};

interface Balde {
  chave: string;
  rotulo: string;
}

/** Linhas da tabela: dias do mês quando um mês foi escolhido; meses do ano quando não. */
function listarBaldes(periodo: PeriodoRelatorio): Balde[] {
  if (periodo.fim < periodo.inicio) return [];
  if (periodo.mes) {
    const dias = Number(periodo.fim.slice(8));
    return Array.from({ length: dias }, (_, i) => ({ chave: pad(i + 1), rotulo: `${pad(i + 1)}/${pad(periodo.mes!)}` }));
  }
  const meses = Number(periodo.fim.slice(5, 7));
  return Array.from({ length: meses }, (_, i) => ({ chave: pad(i + 1), rotulo: MESES[i] }));
}

function arredondar(valor: number, casas: number): number {
  const f = 10 ** casas;
  return Math.round(valor * f) / f;
}

export async function montarRelatorioSetor(slug: SetorSlug, periodo: PeriodoRelatorio): Promise<RelatorioSetor> {
  const def = DEFINICOES[slug];
  const [registros, metas, fatores, cad] = await Promise.all([
    periodo.fim < periodo.inicio ? Promise.resolve([] as Registro[]) : def.coletar(periodo.inicio, periodo.fim),
    metasDoAno(periodo.ano),
    parametros(),
    cadastros(),
  ]);
  const baldes = listarBaldes(periodo);
  const linhas: LinhaRelatorio[] = baldes.map((b) => ({ chave: b.chave, rotulo: b.rotulo, valores: def.colunas.map(() => 0) }));
  const indice = new Map(linhas.map((l, i) => [l.chave, i]));
  const totais = def.colunas.map(() => 0);
  const colunasLancamento = def.colunasLancamento ?? def.colunas.map((_, c) => c);
  let ultimoLancamento: string | null = null;

  for (const r of registros) {
    if (colunasLancamento.some((c) => (r.valores[c] ?? 0) !== 0)) {
      const dia = r.data.toISOString().slice(0, 10);
      if (!ultimoLancamento || dia > ultimoLancamento) ultimoLancamento = dia;
    }
    const chave = periodo.mes ? pad(r.data.getUTCDate()) : pad(r.data.getUTCMonth() + 1);
    const i = indice.get(chave);
    r.valores.forEach((v, c) => {
      totais[c] += v;
      if (i !== undefined) linhas[i].valores[c] += v;
    });
  }

  return {
    slug,
    titulo: nomeSetor(slug),
    empilhar: def.empilhar ?? [],
    periodo,
    ultimoLancamento,
    colunas: def.colunas,
    metas,
    parametros: fatores,
    cadastros: cad,
    totais: totais.map((v, c) => arredondar(v, def.colunas[c].casas)),
    linhas: linhas.map((l) => ({ ...l, valores: l.valores.map((v, c) => arredondar(v, def.colunas[c].casas)) })),
  };
}

/**
 * Relatório da geração de trilho (visual dos trilheiros, 15/12/2026): o que recebemos de cada equipe, mês a mês,
 * contra o plano, e o material que chegou (reemprego e sucata por perfil). Aqui só as contas; o desenho fica em
 * components/relatorios/RelatorioGeracao.tsx.
 */

export interface PeriodoGeracao {
  ano: number;
  mes: number | null;
  inicio: string;
  fim: string;
}

/** Metros de uma equipe num mês (real = recebido na usina + venda direta). */
export interface MesEquipe {
  mes: number;
  equipe: string;
  plano: number;
  real: number;
}

/** Material recebido com a equipe lançada (só existe a partir dos recebimentos do sistema). */
export interface MaterialRecebido {
  equipe: string;
  tipo: 'REEMPREGO' | 'SUCATA';
  perfil: string;
  metros: number;
}

/** Uma carga recebida da geração (planilha "Geração trilho" ou recebimento do sistema). */
export interface CargaGeracao {
  equipe: string;
  local: string;
  /** Dia do carregamento, AAAA-MM-DD. */
  data: string;
  /** Metros medidos no campo e na usina. */
  campo: number;
  usina: number;
  barras: number;
}

/** Metros por equipe e mês a partir das cargas (vale o medido na usina), com o plano de cada mês. */
export function mesesDasCargas(
  cargas: CargaGeracao[],
  planos: { mes: number; equipe: string; plano: number }[],
  /** Líder que conduziu a equipe de outro (ex.: BRUNO → JEAN): os metros contam para a equipe. */
  equipeDe: Record<string, string> = {},
): MesEquipe[] {
  const mapa = new Map<string, MesEquipe>();
  const pegar = (mes: number, equipe: string) => {
    const k = `${mes}|${equipe}`;
    const e = mapa.get(k) ?? { mes, equipe, plano: 0, real: 0 };
    mapa.set(k, e);
    return e;
  };
  for (const c of cargas) pegar(Number(c.data.slice(5, 7)), equipeDe[c.equipe] ?? c.equipe).real += c.usina;
  for (const p of planos) pegar(p.mes, p.equipe).plano += p.plano;
  return [...mapa.values()];
}

export interface EquipeInfo {
  codigo: string;
  nome: string;
  /** Linha de apoio no cartão (ex.: quem conduziu a equipe em parte do ano). */
  observacao?: string;
  /** Equipe que deixou de existir: aparece apagada, sem ser cobrada pelo plano dos meses seguintes. */
  desativada?: boolean;
}

const MESES_CURTOS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const CORES_EQUIPE = ['#2d74c7', '#1fa38a', '#e0a526', '#8e6bd6', '#d9644a', '#5aa9e6'];
const br = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

export interface EquipeRelatorio {
  codigo: string;
  nome: string;
  cor: string;
  real: number;
  plano: number;
  /** real / plano; null sem plano. */
  doPlano: number | null;
  porMes: number[];
  melhorMes: { mes: string; metros: number } | null;
  fracao: number;
  cargas: number;
  observacao: string | null;
  desativada: boolean;
}

export interface MesRelatorio {
  rotulo: string;
  plano: number;
  real: number;
  porEquipe: { codigo: string; cor: string; metros: number }[];
}

export interface RelatorioGeracao {
  titulo: string;
  /** Colunas por semana (relatório de um mês) em vez de por mês. */
  porSemana: boolean;
  destaqueTitulo: string;
  subtitulo: string;
  real: number;
  plano: number;
  doPlano: number | null;
  km: number;
  mediaMes: number | null;
  melhorMes: { mes: string; metros: number } | null;
  meses: MesRelatorio[];
  /** De onde vêm os números (planilha até o corte, sistema depois). */
  notaFonte: string | null;
  equipes: EquipeRelatorio[];
  cargas: number;
  barras: number;
  /** Metros medidos no campo menos os da usina (diferença da medição). */
  campo: number;
  locais: { local: string; metros: number; cargas: number }[];
  outrosLocais: { quantos: number; metros: number; cargas: number } | null;
  material: {
    desde: string | null;
    total: number;
    reemprego: number;
    sucata: number;
    perfis: { perfil: string; reemprego: number; sucata: number }[];
  };
}

/** Monta o relatório; as equipes sem nenhum metro nem plano no período ficam de fora. */
export function montarRelatorioGeracao(
  dados: MesEquipe[],
  material: MaterialRecebido[],
  equipesConhecidas: readonly EquipeInfo[],
  p: PeriodoGeracao,
  desdeMaterial: string | null = null,
  notaFonte: string | null = null,
  cargasLista: CargaGeracao[] = [],
  maxLocais = 10,
  /** Relatório de um mês: rótulo de cada semana. Aí o `mes` de `dados` é o número da semana (1, 2, 3...). */
  semanas: readonly string[] | null = null,
): RelatorioGeracao {
  const rotulo = (m: number) => (semanas ? semanas[m - 1] : MESES_CURTOS[m - 1]);
  const cargasPeriodo = cargasLista.filter((c) => c.data >= p.inicio && c.data <= p.fim);
  const mesIni = semanas ? 1 : Number(p.inicio.slice(5, 7));
  const mesFim = semanas ? semanas.length : Number(p.fim.slice(5, 7));
  const mesesIdx = Array.from({ length: mesFim - mesIni + 1 }, (_, k) => mesIni + k);
  const doPeriodo = dados.filter((d) => d.mes >= mesIni && d.mes <= mesFim);
  const ativas = equipesConhecidas.filter((e) => doPeriodo.some((d) => d.equipe === e.codigo && (d.real > 0 || d.plano > 0)));
  const real = doPeriodo.reduce((a, d) => a + d.real, 0);
  const plano = doPeriodo.reduce((a, d) => a + d.plano, 0);

  const equipes: EquipeRelatorio[] = ativas.map((e, k) => {
    const deles = doPeriodo.filter((d) => d.equipe === e.codigo);
    const porMes = mesesIdx.map((m) => deles.filter((d) => d.mes === m).reduce((a, d) => a + d.real, 0));
    const r = porMes.reduce((a, n) => a + n, 0);
    const pl = deles.reduce((a, d) => a + d.plano, 0);
    const iMelhor = porMes.reduce((best, n, i) => (n > porMes[best] ? i : best), 0);
    return {
      codigo: e.codigo,
      nome: e.nome,
      cor: e.desativada ? '#a7b0bb' : CORES_EQUIPE[k % CORES_EQUIPE.length],
      real: r,
      plano: pl,
      doPlano: pl > 0 ? r / pl : null,
      porMes,
      melhorMes: porMes[iMelhor] > 0 ? { mes: rotulo(mesesIdx[iMelhor]), metros: porMes[iMelhor] } : null,
      fracao: real > 0 ? r / real : 0,
      cargas: cargasPeriodo.filter((c) => c.equipe === e.codigo).length,
      observacao: e.observacao ?? null,
      desativada: !!e.desativada,
    };
  });
  // As ativas primeiro (da maior para a menor); as desativadas no fim.
  equipes.sort((a, b) => Number(a.desativada) - Number(b.desativada) || b.real - a.real);

  const meses: MesRelatorio[] = mesesIdx.map((m, i) => ({
    rotulo: rotulo(m),
    plano: doPeriodo.filter((d) => d.mes === m).reduce((a, d) => a + d.plano, 0),
    real: equipes.reduce((a, e) => a + e.porMes[i], 0),
    porEquipe: equipes.map((e) => ({ codigo: e.codigo, cor: e.cor, metros: e.porMes[i] })),
  }));
  const comReal = meses.filter((m) => m.real > 0);
  const melhor = comReal.reduce<MesRelatorio | null>((b, m) => (!b || m.real > b.real ? m : b), null);

  const perfisMap = new Map<string, { perfil: string; reemprego: number; sucata: number }>();
  for (const x of material) {
    const e = perfisMap.get(x.perfil) ?? { perfil: x.perfil, reemprego: 0, sucata: 0 };
    if (x.tipo === 'REEMPREGO') e.reemprego += x.metros;
    else e.sucata += x.metros;
    perfisMap.set(x.perfil, e);
  }
  const perfis = [...perfisMap.values()].sort((a, b) => b.reemprego + b.sucata - (a.reemprego + a.sucata));
  const reemprego = perfis.reduce((a, x) => a + x.reemprego, 0);
  const sucata = perfis.reduce((a, x) => a + x.sucata, 0);

  const porLocal = new Map<string, { local: string; metros: number; cargas: number }>();
  for (const c of cargasPeriodo) {
    const e = porLocal.get(c.local) ?? { local: c.local, metros: 0, cargas: 0 };
    e.metros += c.usina;
    e.cargas += 1;
    porLocal.set(c.local, e);
  }
  const todosLocais = [...porLocal.values()].sort((a, b) => b.metros - a.metros);
  const resto = todosLocais.slice(maxLocais);

  return {
    titulo: 'Geração de Trilhos',
    porSemana: !!semanas,
    cargas: cargasPeriodo.length,
    barras: cargasPeriodo.reduce((a, c) => a + c.barras, 0),
    campo: cargasPeriodo.reduce((a, c) => a + c.campo, 0),
    locais: todosLocais.slice(0, maxLocais),
    outrosLocais: resto.length ? { quantos: resto.length, metros: resto.reduce((a, x) => a + x.metros, 0), cargas: resto.reduce((a, x) => a + x.cargas, 0) } : null,
    destaqueTitulo: p.mes ? `${MESES_CURTOS[p.mes - 1]} ${p.ano}` : String(p.ano),
    subtitulo: `Período de ${br(p.inicio)} a ${br(p.fim)} · por data do carregamento`,
    real,
    plano,
    doPlano: plano > 0 ? real / plano : null,
    km: real / 1000,
    mediaMes: comReal.length ? real / comReal.length : null,
    melhorMes: melhor ? { mes: melhor.rotulo, metros: melhor.real } : null,
    meses,
    notaFonte,
    equipes,
      material: { desde: desdeMaterial, total: reemprego + sucata, reemprego, sucata, perfis },
  };
}

/** Motivos do dia da geração (16/12/2026). A geração trabalha também aos sábados e domingos, então fim de semana não é motivo:
 * o dia vale pelo que foi registrado nele. */
/** o que é perda, o que é atividade da rotina e o dia com recolhimento. */
export const MOTIVOS_GERACAO = [
  { codigo: 'PRODUTIVO', rotulo: 'Dia com recolhimento', tipo: 'PRODUCAO' },
  { codigo: 'CHUVA', rotulo: 'Chuva', tipo: 'PERDA' },
  { codigo: 'AVARIA', rotulo: 'Avaria de equipamento', tipo: 'PERDA' },
  { codigo: 'PRIORIZACAO', rotulo: 'Priorização da circulação', tipo: 'PERDA' },
  { codigo: 'MOBILIZACAO', rotulo: 'Mobilização de equipamento', tipo: 'PERDA' },
  { codigo: 'CURSO', rotulo: 'Treinamento', tipo: 'PERDA' },
  { codigo: 'TRANSPORTE', rotulo: 'Falta de transporte', tipo: 'PERDA' },
  { codigo: 'PROSPECCAO', rotulo: 'Prospecção', tipo: 'PERDA' },
  { codigo: 'EQUIPE', rotulo: 'Equipe incompleta', tipo: 'PERDA' },
  { codigo: 'OUTRO', rotulo: 'Outro motivo', tipo: 'PERDA' },
  { codigo: 'DESLOCAMENTO', rotulo: 'Deslocamento da equipe', tipo: 'ATIVIDADE' },
  { codigo: 'PUXADOS', rotulo: 'Trilhos puxados e cortados', tipo: 'ATIVIDADE' },
  { codigo: 'FOLGA', rotulo: 'Folga da equipe', tipo: 'ATIVIDADE' },
] as const;

/** Grupos das causas de indisponibilidade da geração, com a cor usada no relatório. */
export const GRUPOS_PERDA_GERACAO = [
  { codigo: 'CLIMA', rotulo: 'Condições climáticas', cor: '#5b6ee1', motivos: ['CHUVA'] },
  { codigo: 'EQUIPAMENTO', rotulo: 'Equipamentos', cor: '#d9644a', motivos: ['AVARIA', 'MOBILIZACAO'] },
  { codigo: 'CIRCULACAO', rotulo: 'Circulação', cor: '#e0a32e', motivos: ['PRIORIZACAO'] },
  { codigo: 'EQUIPE', rotulo: 'Equipe e logística', cor: '#22a38a', motivos: ['CURSO', 'TRANSPORTE', 'PROSPECCAO', 'EQUIPE', 'OUTRO'] },
] as const;
export function grupoDaPerdaGeracao(motivo: string) {
  return GRUPOS_PERDA_GERACAO.find((g) => (g.motivos as readonly string[]).includes(motivo)) ?? GRUPOS_PERDA_GERACAO[3];
}
export type MotivoGeracao = (typeof MOTIVOS_GERACAO)[number]['codigo'];

export interface DiaGeracao {
  data: string;
  equipe: string;
  motivo: string;
}

export interface LinhaMotivoGeracao {
  codigo: string;
  rotulo: string;
  dias: number;
  fracao: number;
  porEquipe: number[];
}

export interface PerdasGeracao {
  diasTotal: number;
  producao: number;
  atividades: number;
  perdas: number;
  /** Dias-equipe do período sem motivo reconhecido: ficam fora da distribuição. */
  semRegistro: number;
  linhasPerda: LinhaMotivoGeracao[];
  linhasAtividade: LinhaMotivoGeracao[];
}

/** Dias do período por tipo; motivos fora da lista não entram (dia sem registro não aparece no relatório). */
export function montarPerdasGeracao(dias: DiaGeracao[], equipes: readonly string[], inicio: string, fim: string): PerdasGeracao | null {
  // Feriado conta como folga da equipe: a equipe não estava escalada, e cada líder anota de um jeito.
  const noPeriodo = dias
    .filter((d) => d.data >= inicio && d.data <= fim)
    .map((d) => (d.motivo === 'FERIADO' ? { ...d, motivo: 'FOLGA' } : d));
  const doPeriodo = noPeriodo.filter((d) => MOTIVOS_GERACAO.some((m) => m.codigo === d.motivo));
  const semRegistro = noPeriodo.length - doPeriodo.length;
  if (!doPeriodo.length) return null;
  const tipoDe = (c: string) => MOTIVOS_GERACAO.find((m) => m.codigo === c)!.tipo;
  const linhas = (tipo: string) => {
    const doTipo = doPeriodo.filter((d) => tipoDe(d.motivo) === tipo);
    return MOTIVOS_GERACAO.filter((m) => m.tipo === tipo)
      .map((m) => {
        const deles = doTipo.filter((d) => d.motivo === m.codigo);
        return { codigo: m.codigo, rotulo: m.rotulo, dias: deles.length, fracao: doTipo.length ? deles.length / doTipo.length : 0, porEquipe: equipes.map((e) => deles.filter((d) => d.equipe === e).length) };
      })
      .filter((l) => l.dias > 0)
      .sort((a, b) => b.dias - a.dias);
  };
  const conta = (tipo: string) => doPeriodo.filter((d) => tipoDe(d.motivo) === tipo).length;
  return { diasTotal: doPeriodo.length, producao: conta('PRODUCAO'), atividades: conta('ATIVIDADE'), perdas: conta('PERDA'), semRegistro, linhasPerda: linhas('PERDA'), linhasAtividade: linhas('ATIVIDADE') };
}

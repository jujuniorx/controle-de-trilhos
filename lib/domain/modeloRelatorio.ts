/**
 * Modelo compartilhado dos relatórios em imagem. Cada setor monta um `ModeloRelatorio` (só dados já
 * calculados, nada de desenho) e o componente ModeloRelatorio desenha, sempre na mesma ordem:
 * cabeçalho, cartões de destaque, seção por unidade, observação, mapa de calor, curva do ano e rodapé.
 * As partes que não se aplicam a um setor ficam de fora (campo ausente).
 */
import { ALT, RGB_CARTAO, RGB_RUIM, RGB_VOLUME } from '@/lib/domain/tokensRelatorio';

export type TomDetalhe = 'neutro' | 'bom' | 'ruim';

export interface Destaque {
  rotulo: string;
  valor: string;
  unidade?: string;
  detalhe: string;
  tom?: TomDetalhe;
  negrito?: boolean;
}

export interface BarraUnidade {
  /** Rótulo completo (ex.: "Novembro") e curto, que vai embaixo da barra (ex.: "Nov" ou o dia). */
  rotulo: string;
  curto: string;
  /** Parte boa (azul) e parte ruim (vermelha, empilhada em cima). */
  bom: number;
  ruim: number;
}

/** Período parado de uma unidade (ex.: caminhão em FMT), em cinza com o rótulo. */
export interface Parada {
  ano: number;
  deMes: number;
  deDia: number;
  ateMes: number;
  ateDia: number;
  rotulo: string;
}

export interface Unidade {
  nome: string;
  resumo: string;
  barras: BarraUnidade[];
  parada?: Parada;
}

export interface SecaoUnidades {
  titulo: string;
  legenda: { rotulo: string; cor: string }[];
  unidades: Unidade[];
  /** Ex.: "Cada caminhão tem sua escala." */
  notaEscala: string;
  /** Casas decimais dos números em cima das barras. */
  casas: number;
}

/** Uma fatia da barra empilhada de um item (ex.: o TLS de um perfil). */
export interface ParteComposicao {
  rotulo: string;
  valor: number;
  cor: string;
  /** Texto escuro dentro da fatia (fundo claro, como o amarelo). */
  textoEscuro?: boolean;
}

export interface ItemComposicao {
  nome: string;
  /** Texto à direita da barra; "\n" separa a segunda linha (menor). */
  resumo: string;
  partes: ParteComposicao[];
}

/** Uma barra empilhada por item, todas na mesma escala (o maior item ocupa a largura toda). */
export interface SecaoComposicao {
  titulo: string;
  legenda: { rotulo: string; cor: string }[];
  itens: ItemComposicao[];
  nota?: string;
}

export interface ColunaTabela {
  /** "\n" quebra o título em duas linhas. */
  titulo: string;
  /** Peso da coluna: a largura da tabela é repartida na proporção dos pesos. */
  largura: number;
  direita?: boolean;
}

export interface LinhaTabela {
  celulas: string[];
  /** Linha de total: fundo do cartão e texto em negrito. */
  destaque?: boolean;
  /** Linha que abre um bloco da tabela (ex.: "TR68"): só o primeiro texto, em negrito, com um traço na cor. */
  subtitulo?: boolean;
  /** Cor do traço do subtítulo. */
  cor?: string;
}

/** Caixa de pontos de atenção (o que trava, o que está parado), em tópicos. */
export interface Avisos {
  titulo: string;
  linhas: string[];
}

export interface TabelaDetalhe {
  titulo: string;
  nota?: string;
  colunas: ColunaTabela[];
  linhas: LinhaTabela[];
  /**
   * Texto embaixo da tabela (ex.: o que é G1, G2, G3). Cada item é um parágrafo; o que vem antes do primeiro ":"
   * sai em negrito.
   */
  rodape?: { titulo?: string; itens: string[] };
}

/** Caracteres por linha no rodapé da tabela (fonte 16 na largura útil). */
export const LARGURA_RODAPE = 138;

/** Linhas do rodapé já quebradas: cada uma diz se começa um item (para o negrito do rótulo). */
export function linhasDoRodape(r: NonNullable<TabelaDetalhe['rodape']>): { texto: string; inicio: boolean }[] {
  return r.itens.flatMap((item) => quebrarTexto(item, LARGURA_RODAPE).map((texto, i) => ({ texto, inicio: i === 0 })));
}

export interface CelulaCalor {
  texto: string;
  /** 0 a 1: quanto da cor cheia a célula recebe. */
  intensidade: number;
  /** Texto branco (célula escura). */
  escuro: boolean;
}

export interface Calor {
  titulo: string;
  colunas: string[];
  linhas: { nome: string; celulas: (CelulaCalor | null)[] }[];
  escala: 'ruim' | 'volume';
  legenda: { intensidades: number[]; rotulos: string[]; texto: string };
}

export interface PontoCurva {
  /** Dia do ano (0 = 1º de janeiro, ver diaDoAno). */
  dia: number;
  valor: number;
}

export interface Curva {
  titulo: string;
  ano: number;
  real: PontoCurva[];
  meta?: PontoCurva[];
  topo: number;
  passo: number;
  casas: number;
  /** Texto da legenda da meta e o rótulo na ponta da linha, ex.: "Meta até 30/11: 473" e "Meta 518". */
  legendaMeta?: string;
  rotuloMeta?: string;
  /** Nome da linha verde na legenda (padrão "Real"). */
  legendaReal?: string;
  parada?: Parada;
}

export interface ModeloRelatorio {
  id: string;
  titulo: string;
  /** Período, ex.: "Ano de 2026 (até 30/11/2026)". */
  subtitulo: string;
  destaques: Destaque[];
  notaDestaques?: string;
  secao?: SecaoUnidades;
  composicao?: SecaoComposicao;
  observacao?: string | null;
  calor?: Calor;
  tabela?: TabelaDetalhe;
  /** Mais tabelas, uma abaixo da outra, depois da `tabela`. */
  tabelas?: TabelaDetalhe[];
  /** Pontos de atenção, entre a composição e as tabelas. */
  avisos?: Avisos;
  curva?: Curva;
  /** Os gráficos são por mês (relatório do ano) ou por dia (mês ou semana). */
  porMes: boolean;
  /** Fonte dos dados, no rodapé. */
  fonte: string;
  /** Data de geração (dd/mm/aaaa), no rodapé. */
  geradoEm: string;
}

// ─── Formatação ────────────────────────────────────────────────────────────────────────────────────

export function formatarNumero(valor: number, casas: number): string {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

/** Número em cima da barra: de mil para cima vira "1,2k", para caber no espaço da barra. */
export function formatarBarra(valor: number, casas: number): string {
  if (Math.abs(valor) >= 1000) return `${(valor / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k`;
  return formatarNumero(valor, casas);
}

/** Quebra um texto em linhas de até `max` caracteres, respeitando as quebras que a pessoa fez. */
export function quebrarTexto(texto: string, max: number): string[] {
  const linhas: string[] = [];
  for (const paragrafo of texto.split(/\r?\n/)) {
    let atual = '';
    for (const palavra of paragrafo.split(/\s+/).filter(Boolean)) {
      if (atual && (atual + ' ' + palavra).length > max) {
        linhas.push(atual);
        atual = palavra;
      } else atual = atual ? `${atual} ${palavra}` : palavra;
    }
    linhas.push(atual);
  }
  while (linhas.length && !linhas[linhas.length - 1]) linhas.pop();
  return linhas;
}

/** dd/mm/aaaa a partir de AAAA-MM-DD. */
export function dataBr(iso: string): string {
  return iso.split('-').reverse().join('/');
}

// ─── Cores do mapa de calor ──────────────────────────────────────────────────────────────────────

/** Mistura a cor do cartão com a cor cheia da escala conforme a intensidade (0 a 1). */
export function corDaEscala(escala: 'ruim' | 'volume', intensidade: number): string {
  const t = Math.min(Math.max(intensidade, 0), 1);
  const cheia = escala === 'ruim' ? RGB_RUIM : RGB_VOLUME;
  const c = RGB_CARTAO.map((v, i) => Math.round(v + (cheia[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

// ─── Curva do ano ─────────────────────────────────────────────────────────────────────────────────

export function diasDoAno(ano: number): number {
  return (Date.UTC(ano + 1, 0, 1) - Date.UTC(ano, 0, 1)) / 86400000;
}

/** Dia do ano de uma data (1º de janeiro = 1; o zero é o começo da curva). */
export function diaDoAno(ano: number, mes: number, dia: number): number {
  return (Date.UTC(ano, mes - 1, dia) - Date.UTC(ano, 0, 1)) / 86400000 + 1;
}

export function fimDoMes(ano: number, mes: number): number {
  return diaDoAno(ano, mes, new Date(Date.UTC(ano, mes, 0)).getUTCDate());
}

// ─── Layout vertical ─────────────────────────────────────────────────────────────────────────────

export interface LayoutModelo {
  yDestaques: number;
  yNotaDestaques: number | null;
  secao: null | { yTitulo: number; yCartoes: number; linhas: number; colunas: number; yNotaEscala: number };
  composicao: null | { yTitulo: number; yLinhas: number; yNota: number };
  obs: null | { y: number; altura: number; linhas: string[] };
  tabela: null | { yTitulo: number; yCab: number; yLinhas: number };
  tabelas: { yTitulo: number; yCab: number; yLinhas: number }[];
  avisos: null | { y: number; altura: number; linhas: string[] };
  calor: null | { yTitulo: number; yMeses: number; y: number; yLegenda: number };
  curva: null | { yTitulo: number; y: number; yBase: number };
  altura: number;
}

export const COLUNAS_UNIDADES = 3;
const GAP_CARTOES = 16;

export function colunasDaSecao(n: number): number {
  return Math.max(1, Math.min(n, COLUNAS_UNIDADES));
}

/** Posição (y) de cada parte, uma abaixo da outra; as medidas vêm dos tokens. */
export function calcularLayout(m: ModeloRelatorio): LayoutModelo {
  const yDestaques = ALT.cabecalho;
  const fimDestaques = yDestaques + ALT.destaques;
  const yNotaDestaques = m.notaDestaques ? fimDestaques + 30 : null;
  // Título da próxima seção: mais afastado quando há nota embaixo dos cartões.
  let yProximo = fimDestaques + (m.notaDestaques ? 86 : 62);
  let fimConteudo = fimDestaques;

  let secao: LayoutModelo['secao'] = null;
  let obs: LayoutModelo['obs'] = null;
  if (m.secao) {
    const colunas = colunasDaSecao(m.secao.unidades.length);
    const linhas = Math.max(1, Math.ceil(m.secao.unidades.length / COLUNAS_UNIDADES));
    const yTitulo = yProximo;
    const yCartoes = yTitulo + 22;
    const fimCartoes = yCartoes + linhas * ALT.cartaoUnidade + (linhas - 1) * GAP_CARTOES;
    const yNotaEscala = fimCartoes + 32;
    secao = { yTitulo, yCartoes, linhas, colunas, yNotaEscala };
    const linhasObs = m.observacao?.trim() ? quebrarTexto(m.observacao.trim(), 96) : [];
    const yObs = yNotaEscala + 20;
    const alturaObs = linhasObs.length ? 58 + linhasObs.length * 26 : 0;
    obs = { y: yObs, altura: alturaObs, linhas: linhasObs };
    yProximo = yObs + alturaObs + (linhasObs.length ? 64 : 44);
    fimConteudo = yObs + alturaObs;
  }

  let composicao: LayoutModelo['composicao'] = null;
  if (m.composicao) {
    const yTitulo = yProximo;
    const yLinhas = yTitulo + 30;
    const yNota = yLinhas + m.composicao.itens.length * ALT.linhaComposicao + 22;
    composicao = { yTitulo, yLinhas, yNota };
    const linhasObs = m.observacao?.trim() ? quebrarTexto(m.observacao.trim(), 96) : [];
    const yObs = yNota + 20;
    const alturaObs = linhasObs.length ? 58 + linhasObs.length * 26 : 0;
    obs = { y: yObs, altura: alturaObs, linhas: linhasObs };
    yProximo = yObs + alturaObs + (linhasObs.length ? 64 : 44);
    fimConteudo = yObs + alturaObs;
  }

  let avisos: LayoutModelo['avisos'] = null;
  if (m.avisos?.linhas.length) {
    const linhas = m.avisos.linhas.flatMap((l) => quebrarTexto(l, 110).map((t, i) => (i === 0 ? `• ${t}` : `  ${t}`)));
    const y = yProximo - 34;
    const altura = 58 + linhas.length * 28;
    avisos = { y, altura, linhas };
    fimConteudo = y + altura;
    yProximo = y + altura + 70;
  }

  const posicaoTabela = (t: TabelaDetalhe) => {
    const yTitulo = yProximo;
    const yCab = yTitulo + 22;
    const yLinhas = yCab + ALT.cabecalhoTabela;
    fimConteudo = yLinhas + t.linhas.length * ALT.linhaTabela;
    if (t.rodape) fimConteudo += 24 + (t.rodape.titulo ? 26 : 0) + linhasDoRodape(t.rodape).length * 23;
    yProximo = fimConteudo + 64;
    return { yTitulo, yCab, yLinhas };
  };
  const tabela: LayoutModelo['tabela'] = m.tabela ? posicaoTabela(m.tabela) : null;
  const tabelas = (m.tabelas ?? []).map(posicaoTabela);

  let calor: LayoutModelo['calor'] = null;
  if (m.calor) {
    const yTitulo = yProximo;
    const yMeses = yTitulo + 40;
    const y = yMeses + 14;
    const yLegenda = y + m.calor.linhas.length * ALT.celulaCalor + 26;
    calor = { yTitulo, yMeses, y, yLegenda };
    yProximo = yLegenda + 96;
    fimConteudo = yLegenda;
  }

  let curva: LayoutModelo['curva'] = null;
  let altura = fimConteudo + (m.curva ? 90 : 110);
  if (m.curva) {
    const yTitulo = yProximo;
    const y = yTitulo + 20;
    curva = { yTitulo, y, yBase: y + 60 + ALT.areaCurva };
    altura = y + ALT.areaCurva + 190;
  }

  return { yDestaques, yNotaDestaques, secao, composicao, obs, avisos, tabela, tabelas, calor, curva, altura };
}

/**
 * Tokens de estilo dos relatórios em imagem (PNG). Definidos uma vez só: todos os relatórios usam
 * estes valores, e nenhum componente de relatório escreve cor, fonte ou medida própria.
 */

// Medidas da imagem
export const LARGURA = 1200;
export const MARGEM = 48;
export const AREA = LARGURA - MARGEM * 2;
export const ESPACO_CARTOES = 16;

// Arial/Helvetica: a imagem não carrega a Barlow, e a fonte padrão do navegador sai serifada.
export const FONTE = 'Arial, Helvetica, sans-serif';

// Cores
export const COR_FUNDO = '#ffffff';
export const COR_TEXTO = '#14203a';
export const COR_SUAVE = '#5b6b86';
export const COR_GRADE = '#dfe6f1';
export const COR_CARTAO = '#f3f6fb';
export const COR_BARRA = '#2d74c7';
export const COR_PERDA = '#d64541';
export const COR_REAL = '#17a77c';
export const COR_META = '#f5b800';
export const COR_META_TEXTO = '#b38600';
export const COR_BOM = '#0f8a64';
export const COR_PARADA = '#e3e8f1';
export const COR_CELULA_VAZIA = '#eef1f6';
export const COR_ROXO = '#7b61c9';
export const COR_CINZA = '#8a97ab';
export const COR_LINHA_ALT = '#f8fafd';
export const COR_ZERO = '#aab6c8';

// Cores como RGB, para as escalas do mapa de calor (do cartão até a cor cheia)
export const RGB_CARTAO = [243, 246, 251] as const;
export const RGB_RUIM = [214, 69, 65] as const;
export const RGB_VOLUME = [45, 116, 199] as const;

// Tamanhos de texto
export const TAM = {
  titulo: 44,
  subtitulo: 26,
  secao: 28,
  destaqueRotulo: 17,
  destaqueValor: 48,
  destaqueUnidade: 24,
  destaqueDetalhe: 19,
  unidadeNome: 34,
  unidadeResumo: 19,
  nota: 17,
  notaCartoes: 19,
  rotuloEixo: 16,
  rodape: 15,
  tabela: 17,
  tabelaTitulo: 15,
} as const;

// Alturas (usadas na conta do layout vertical)
export const ALT = {
  cabecalho: 140,
  destaques: 136,
  cartaoUnidade: 340,
  celulaCalor: 50,
  areaCurva: 300,
  linhaComposicao: 58,
  linhaTabela: 36,
  cabecalhoTabela: 52,
} as const;

export const MESES_LONGOS_CAP = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
export const MESES_CURTOS_CAP = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

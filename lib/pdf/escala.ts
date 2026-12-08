import { PaginaPdf, A4_PAISAGEM, montarPdfVarias, larguraTexto } from '@/lib/pdf/simples';
import {
  SIGLA_DIA,
  diaDaSemana,
  ehFimDeSemana,
  contarDia,
  rotuloMes,
  sabadoDe,
  corDa,
  codigosDoMes,
  CODIGO_OPERACAO,
  type EscalaMes,
  type Situacao,
  type GrupoNoMes,
} from '@/lib/usina/escala';

type Cor = [number, number, number];

const hex = (h: string): Cor => {
  const n = parseInt(h.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

const BRANCO: Cor = [1, 1, 1];
const NAVY: Cor = [0.07, 0.1, 0.15];
const TINTA: Cor = [0.1, 0.12, 0.16];
const CINZA: Cor = [0.42, 0.45, 0.5];
const LINHA: Cor = [0.84, 0.86, 0.9];
const BORDA_FOLGA: Cor = [0.8, 0.84, 0.88];
const FIM_SEMANA: Cor = [0.945, 0.952, 0.965];

const L = A4_PAISAGEM.largura; // 842
const H = A4_PAISAGEM.altura; // 595
const M = 28;
const W_NOME = 92;

function centralizado(p: PaginaPdf, texto: string, x: number, w: number, y: number, tamanho: number, fonte: 'normal' | 'negrito', c: Cor) {
  p.texto(texto, x + (w - larguraTexto(texto, tamanho, fonte)) / 2, y, tamanho, fonte, c);
}

function contorno(p: PaginaPdf, x: number, y: number, w: number, h: number, c: Cor) {
  p.linha(x, y, x + w, y, c, 0.6);
  p.linha(x, y + h, x + w, y + h, c, 0.6);
  p.linha(x, y, x, y + h, c, 0.6);
  p.linha(x + w, y, x + w, y + h, c, 0.6);
}

/** PDF da escala do mês (A4 paisagem): cabeçalho, legenda, grade com o responsável do fim de semana e o total em operação. */
export function gerarEscalaPdf(escala: EscalaMes, situacoes: Situacao[], emitidoEm: string, grupos: GrupoNoMes[]): Buffer {
  const porCodigo = new Map(situacoes.map((x) => [x.codigo, x]));
  const doMes = codigosDoMes(escala);
  const p = new PaginaPdf();
  p.retangulo(0, 0, L, H, BRANCO);

  // Cabeçalho
  p.retangulo(0, H - 70, L, 70, NAVY);
  p.texto('Escala', M, H - 44, 22, 'negrito', BRANCO);
  const titulo = rotuloMes(escala.mes);
  p.texto(titulo, L - M - larguraTexto(titulo, 15, 'negrito'), H - 42, 15, 'negrito', BRANCO);

  // Legenda
  let x = M;
  const yLeg = H - 92;
  for (const s of situacoes.filter((x) => x.ativa || doMes.has(x.codigo))) {
    const cor = corDa(s.cor);
    if (x + 16 + larguraTexto(s.nome, 8.5) > L - M) break;
    p.retangulo(x, yLeg - 2, 12, 12, hex(cor.fundo));
    if (cor.chave === 'branco') contorno(p, x, yLeg - 2, 12, 12, BORDA_FOLGA);
    if (s.letra) centralizado(p, s.letra, x, 12, yLeg + 1, s.letra.length > 1 ? 6 : 7.5, 'negrito', hex(cor.texto));
    p.texto(s.nome, x + 16, yLeg + 1, 8.5, 'normal', TINTA);
    x += 16 + larguraTexto(s.nome, 8.5) + 16;
  }

  // Grade
  const dias = escala.dias;
  const wDia = (L - 2 * M - W_NOME) / dias.length;
  const xDia = (i: number) => M + W_NOME + i * wDia;
  let y = H - 112;

  // Fundo dos fins de semana em toda a altura da grade
  const ids = grupos.flatMap((g) => g.itens.map((i) => i.id));
  // Cada linha tem 20 pt; com muitas linhas elas encolhem para a escala caber na folha.
  const espaco = y - 26 - 16 - 16 - 40 - grupos.length * 13;
  const hLinha = Math.max(11, Math.min(20, espaco / Math.max(1, ids.length)));
  const hCel = hLinha - 4;
  const alturaGrade = 26 + 16 + grupos.length * 13 + ids.length * hLinha + 16;
  dias.forEach((iso, i) => {
    if (ehFimDeSemana(iso)) p.retangulo(xDia(i), y - alturaGrade, wDia, alturaGrade, FIM_SEMANA);
  });

  // Cabeçalho dos dias
  dias.forEach((iso, i) => {
    centralizado(p, SIGLA_DIA[diaDaSemana(iso)], xDia(i), wDia, y - 9, 6.5, 'normal', CINZA);
    centralizado(p, String(Number(iso.slice(8))), xDia(i), wDia, y - 21, 9, 'negrito', TINTA);
  });
  y -= 26;
  p.linha(M, y, L - M, y, LINHA, 0.6);

  // Responsável do fim de semana
  p.texto('FIM DE SEMANA', M, y - 11, 6.5, 'negrito', CINZA);
  dias.forEach((iso, i) => {
    const dow = diaDaSemana(iso);
    if (dow !== 6 && !(dow === 0 && i === 0)) return;
    const nome = escala.responsaveis[sabadoDe(iso)];
    if (!nome) return;
    const span = dow === 6 && i + 1 < dias.length ? 2 : 1;
    let t = nome.toUpperCase();
    while (t.length > 1 && larguraTexto(t, 7, 'negrito') > wDia * span - 2) t = t.slice(0, -1);
    centralizado(p, t, xDia(i), wDia * span, y - 11, 7, 'negrito', TINTA);
  });
  y -= 16;
  p.linha(M, y, L - M, y, LINHA, 0.6);

  for (const { grupo, itens } of grupos) {
    p.texto(grupo.nome.toUpperCase(), M, y - 10, 6.5, 'negrito', CINZA);
    y -= 13;
    for (const item of itens) {
      const tNome = Math.min(9, hLinha * 0.5);
      let rotulo = item.rotulo;
      while (rotulo.length > 1 && larguraTexto(rotulo, tNome, 'negrito') > W_NOME - 6) rotulo = rotulo.slice(0, -1);
      p.texto(rotulo, M + 2, y - hLinha / 2 - tNome / 3, tNome, 'negrito', TINTA);
      const xDet = M + 4 + larguraTexto(rotulo, tNome, 'negrito');
      if (item.detalhe && xDet + larguraTexto(item.detalhe, 7) < M + W_NOME - 2) p.texto(item.detalhe, xDet, y - hLinha / 2 - tNome / 3, 7, 'normal', CINZA);
      dias.forEach((iso, i) => {
        const c = escala.celulas[item.id]?.[iso] ?? '';
        if (!c) return;
        const s = porCodigo.get(c);
        const cor = corDa(s?.cor ?? 'grafite');
        const letra = s ? s.letra : '?';
        const cx = xDia(i) + 1;
        const cw = wDia - 2;
        p.retangulo(cx, y - hCel - 2, cw, hCel, hex(cor.fundo));
        if (cor.chave === 'branco') contorno(p, cx, y - hCel - 2, cw, hCel, BORDA_FOLGA);
        const tLetra = Math.min(letra.length > 1 ? 6.5 : 8, hCel * 0.6);
        if (letra) centralizado(p, letra, cx, cw, y - 2 - hCel / 2 - tLetra / 3, tLetra, 'negrito', hex(cor.texto));
      });
      y -= hLinha;
    }
  }

  // Total em operação
  p.linha(M, y, L - M, y, LINHA, 0.6);
  p.texto(`EM ${(porCodigo.get(CODIGO_OPERACAO)?.nome ?? 'Operação').toUpperCase()}`, M, y - 11, 6.5, 'negrito', CINZA);
  dias.forEach((iso, i) => {
    centralizado(p, String(contarDia(escala.celulas, iso, ids)[CODIGO_OPERACAO] ?? 0), xDia(i), wDia, y - 11, 7.5, 'negrito', TINTA);
  });

  // Rodapé
  p.linha(M, 30, L - M, 30, LINHA, 0.6);
  p.texto('Controle de Trilhos · Escala', M, 18, 7, 'normal', CINZA);
  const emitido = `Emitido em ${emitidoEm}`;
  p.texto(emitido, L - M - larguraTexto(emitido, 7), 18, 7, 'normal', CINZA);

  return montarPdfVarias([p], `Escala ${rotuloMes(escala.mes)}`, A4_PAISAGEM);
}

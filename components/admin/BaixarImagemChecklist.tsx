'use client';

import { desenharMarcaRumo } from '@/components/ui/logoRumo';
import { resumirChecklist } from '@/lib/domain/resumoChecklist';
import { useState } from 'react';
import { IconeBaixar, IconeCompartilhar } from '@/components/icones/Icones';
import type { RespostaChecklist } from '@/lib/domain/manutencaoExtras';

export interface DadosImagemChecklist {
  titulo: string;
  trilheiro: string;
  camada: string | null;
  quando: string;
  enviadoPor: string;
  operadorLobster: string | null;
  operadorRumo: string | null;
  observacoes: string | null;
  respostas: Pick<RespostaChecklist, 'texto' | 'grupo' | 'tipo' | 'valor' | 'detalhe'>[];
}

const L = 1240;
const M = 76;
const RUMO = '#003865';
const LINHA = '#e6ebf2';
const TINTA = '#0f1b2d';
const LEVE = '#64748b';
const RUIM = '#e07a10';
const RUIM_TEXTO = '#a85405';

/** As letras do sistema, se o navegador já tiver carregado; senão a fonte do aparelho. */
function familias() {
  const css = getComputedStyle(document.body);
  const reserva = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  const de = (v: string) => [css.getPropertyValue(v).trim(), reserva].filter(Boolean).join(', ');
  return { texto: de('--font-barlow'), titulo: de('--font-barlow-cond') };
}
type Familias = ReturnType<typeof familias>;

/** Quebra o texto em linhas que cabem na largura (palavra maior que a linha é cortada em pedaços). */
function quebrar(ctx: CanvasRenderingContext2D, texto: string, largura: number): string[] {
  const linhas: string[] = [];
  let linha = '';
  for (let p of texto.split(/\s+/).filter(Boolean)) {
    while (ctx.measureText(p).width > largura && p.length > 1) {
      let n = p.length - 1;
      while (n > 1 && ctx.measureText(p.slice(0, n)).width > largura) n -= 1;
      if (linha) { linhas.push(linha); linha = ''; }
      linhas.push(p.slice(0, n));
      p = p.slice(n);
    }
    const teste = linha ? `${linha} ${p}` : p;
    if (ctx.measureText(teste).width > largura && linha) { linhas.push(linha); linha = p; } else linha = teste;
  }
  if (linha) linhas.push(linha);
  return linhas;
}

/** Desenha a mesma folha da tela; com `pintar` falso só mede a altura. */
function desenhar(ctx: CanvasRenderingContext2D, d: DadosImagemChecklist, f: Familias, pintar: boolean): number {
  const resumo = resumirChecklist(d);
  const fonte = (px: number, peso = 500) => `${peso} ${px}px ${f.texto}`;
  const titulo = (px: number, peso = 800) => `${peso} ${px}px ${f.titulo}`;
  const texto = (t: string, x: number, y: number, fo: string, cor: string, lado: CanvasTextAlign = 'left', espaco = 0) => {
    ctx.font = fo;
    ctx.fillStyle = cor;
    ctx.textAlign = lado;
    ctx.letterSpacing = `${espaco}px`;
    if (pintar) ctx.fillText(t, x, y);
    ctx.textAlign = 'left';
    ctx.letterSpacing = '0px';
  };
  const medir = (t: string, fo: string) => {
    ctx.font = fo;
    return ctx.measureText(t).width;
  };
  const linhasDe = (t: string, fo: string, larg: number) => {
    ctx.font = fo;
    return quebrar(ctx, t, larg);
  };
  const caixa = (x: number, y: number, w: number, h: number, cor: string, r = 0) => {
    if (!pintar) return;
    ctx.fillStyle = cor;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  };
  const sinal = (cx: number, cy: number, ruim: boolean) => {
    if (!pintar) return;
    ctx.fillStyle = ruim ? RUIM : '#e6f4ea';
    ctx.beginPath();
    ctx.arc(cx, cy, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ruim ? '#ffffff' : '#15803d';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (ruim) {
      ctx.moveTo(cx, cy - 11);
      ctx.lineTo(cx, cy + 3);
      ctx.moveTo(cx, cy + 12);
      ctx.lineTo(cx, cy + 12.2);
    } else {
      ctx.moveTo(cx - 11, cy + 1);
      ctx.lineTo(cx - 3, cy + 9);
      ctx.lineTo(cx + 12, cy - 8);
    }
    ctx.stroke();
  };
  ctx.textBaseline = 'middle';
  const W = L - 2 * M;

  // Faixa azul: marca, nome do sistema, título e o trilheiro bem grande.
  const tagLarg = medir(d.trilheiro, titulo(150));
  const nome = linhasDe(d.titulo, titulo(92), Math.min(660, W - tagLarg - 40));
  const faixa = 270 + nome.length * 92 + 44;
  caixa(0, 0, L, faixa, RUMO);
  if (pintar) desenharMarcaRumo(ctx, M + 105, 106, 210, '#ffffff');
  texto('CONTROLE DE TRILHOS', L - M, 84, titulo(30, 700), '#ccd7e0', 'right', 5);
  texto('Manutenção dos trilheiros', M, 212, fonte(30), '#bfcdd9');
  nome.forEach((l, i) => texto(l, M, 290 + i * 92, titulo(92), '#ffffff'));
  texto(d.trilheiro, L - M, faixa - 98, titulo(150), '#ffffff', 'right');
  let y = faixa;

  // Data, hora, camada e quem enviou, espalhados na largura.
  const larguras = resumo.dados.map(([rotulo, valor]) => Math.max(medir(rotulo, fonte(23)), medir(valor, fonte(34, 700))));
  const sobra = resumo.dados.length > 1 ? (W - larguras.reduce((a, b) => a + b, 0)) / (resumo.dados.length - 1) : 0;
  let x = M;
  resumo.dados.forEach(([rotulo, valor], i) => {
    texto(rotulo, x, y + 46, fonte(23), LEVE);
    texto(valor, x, y + 88, fonte(34, 700), TINTA);
    x += larguras[i] + sobra;
  });
  y += 128;
  caixa(M, y, W, 2, LINHA);
  y += 34;

  const total = resumo.avaliados.length;
  if (total) {
    const placar = `${resumo.conformes}/${total}`;
    const xf = M + medir(placar, titulo(104)) + 34;
    texto(placar, M, y + 52, titulo(104), RUMO);
    texto(resumo.frase, xf, y + 32, fonte(32, 700), TINTA);
    const vao = Math.min(8, (L - M - xf) / total / 4);
    const passo = (L - M - xf + vao) / total;
    resumo.avaliados.forEach((v, i) => caixa(xf + i * passo, y + 64, passo - vao, 16, v === 'OK' ? '#16a34a' : v === 'PROBLEMA' ? RUIM : '#cbd5e1', 8));
    y += 112;
  }

  let numero = 0;
  for (const grupo of resumo.grupos) {
    y += 42;
    texto(grupo.nome.toUpperCase(), M, y + 16, titulo(30, 700), LEVE, 'left', 5);
    y += 46;
    caixa(M, y, W, 3, TINTA);
    y += 3;
    for (const r of grupo.itens) {
      numero += 1;
      const marcado = r.tipo === 'OK_PROBLEMA';
      const ruim = marcado && r.valor === 'PROBLEMA';
      const bom = marcado && r.valor === 'OK';
      const estado = ruim ? 'Problema' : bom ? 'Conforme' : marcado ? 'Sem resposta' : r.valor || '—';
      const corEstado = ruim ? RUIM_TEXTO : bom ? '#15803d' : TINTA;
      const estados = linhasDe(estado, fonte(26, 700), 260);
      const largEstado = Math.max(...estados.map((l) => medir(l, fonte(26, 700))));
      const direita = L - M - (ruim || bom ? 74 : 0);
      const xTexto = M + 78;
      const nomes = linhasDe(r.texto, fonte(32), direita - largEstado - 28 - xTexto);
      const detalhe = r.detalhe ? linhasDe(r.detalhe, fonte(27), direita - xTexto - 180) : [];
      const conteudo = Math.max(nomes.length * 42 + detalhe.length * 36, estados.length * 34);
      const alto = Math.max(92, conteudo + 44);
      if (ruim) {
        y += 10;
        caixa(M - 22, y, W + 44, alto, '#fff4e5', 18);
      }
      const meio = y + alto / 2;
      let ty = meio - (nomes.length * 42 + detalhe.length * 36) / 2 + 21;
      texto(String(numero).padStart(2, '0'), M, meio, titulo(34, 700), '#9aa8ba');
      for (const l of nomes) { texto(l, xTexto, ty, fonte(32), TINTA); ty += 42; }
      for (const l of detalhe) { texto(l, xTexto, ty - 2, fonte(27), RUIM_TEXTO); ty += 36; }
      estados.forEach((l, i) => texto(l, direita, meio + (i - (estados.length - 1) / 2) * 34, fonte(26, 700), corEstado, 'right'));
      if (ruim || bom) sinal(L - M - 25, meio, ruim);
      y += alto;
      if (ruim) y += 10;
      else caixa(M, y - 2, W, 2, LINHA);
    }
  }

  y += 40;
  const obs = (d.observacoes || 'Sem observações.').split(/\n/).flatMap((p) => linhasDe(p, fonte(30), W - 34));
  const altoObs = 48 + obs.length * 42;
  caixa(M, y, 6, altoObs, RUMO);
  texto('Observações', M + 28, y + 16, fonte(23), LEVE);
  obs.forEach((l, i) => texto(l, M + 28, y + 62 + i * 42, fonte(30), TINTA));
  y += altoObs + 100;

  const meia = (W - 72) / 2;
  resumo.assinaturas.forEach(([cargo, quem], i) => {
    const xa = M + i * (meia + 72);
    caixa(xa, y, meia, 2, '#9aa8ba');
    const linhas = linhasDe(quem, fonte(30, 700), meia);
    linhas.forEach((l, k) => texto(l, xa + meia / 2, y + 32 + k * 36, fonte(30, 700), TINTA, 'center'));
    texto(cargo, xa + meia / 2, y + 32 + linhas.length * 36, fonte(25), LEVE, 'center');
  });
  y += 150;
  texto('Controle de Trilhos · Usina de Trilhos ZTP · Bauru', L / 2, y, fonte(22), '#8a97a8', 'center');
  return y + 56;
}

async function gerar(d: DadosImagemChecklist): Promise<Blob> {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  const f = familias();
  // O canvas não espera a letra carregar: pede os pesos usados antes de desenhar.
  await Promise.all([`500 30px ${f.texto}`, `700 30px ${f.texto}`, `700 30px ${f.titulo}`, `800 30px ${f.titulo}`].map((fo) => document.fonts?.load(fo).catch(() => [])));
  const altura = desenhar(ctx, d, f, false);
  canvas.width = L;
  canvas.height = altura;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, L, altura);
  desenhar(ctx, d, f, true);
  const png = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'));
  if (!png) throw new Error('png');
  return png;
}

/** Baixa (ou manda direto pelo celular) a imagem de um checklist respondido, para anexar no e-mail. */
export function BaixarImagemChecklist({ dados, nomeArquivo }: { dados: DadosImagemChecklist; nomeArquivo: string }) {
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function fazer(enviar: boolean) {
    setGerando(true);
    setErro(null);
    try {
      const png = await gerar(dados);
      const arquivo = new File([png], nomeArquivo, { type: 'image/png' });
      if (enviar && navigator.canShare?.({ files: [arquivo] })) {
        await navigator.share({ files: [arquivo], title: nomeArquivo });
        return;
      }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(png);
      link.download = nomeArquivo;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch (e) {
      // Fechar a janela de compartilhar não é erro.
      if (!(e instanceof DOMException && e.name === 'AbortError')) setErro('Não deu para gerar a imagem. Tente de novo.');
    } finally {
      setGerando(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="btn btn-primary h-11" onClick={() => fazer(false)} disabled={gerando}>
        <IconeBaixar size={16} /> {gerando ? 'Gerando…' : 'Baixar imagem'}
      </button>
      <button type="button" className="btn h-11" onClick={() => fazer(true)} disabled={gerando}>
        <IconeCompartilhar size={16} /> Enviar
      </button>
      {erro && <span className="text-sm text-bad" role="alert">{erro}</span>}
    </div>
  );
}

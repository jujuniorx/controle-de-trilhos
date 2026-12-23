'use client';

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

const L = 1080;
const M = 56;
const FONTE = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const fonte = (px: number, peso = 400) => `${peso} ${px}px ${FONTE}`;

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

/** Desenha a folha do checklist; com `pintar` falso só mede a altura. */
function desenhar(ctx: CanvasRenderingContext2D, d: DadosImagemChecklist, pintar: boolean): number {
  const texto = (t: string, x: number, y: number, f: string, cor: string) => {
    ctx.font = f;
    ctx.fillStyle = cor;
    if (pintar) ctx.fillText(t, x, y);
  };
  const caixa = (x: number, y: number, w: number, h: number, r: number, cor: string) => {
    if (!pintar) return;
    ctx.fillStyle = cor;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  };
  ctx.textBaseline = 'top';
  const problemas = d.respostas.filter((r) => r.tipo === 'OK_PROBLEMA' && r.valor === 'PROBLEMA').length;

  caixa(0, 0, L, 188, 0, '#0f3d2e');
  texto(d.titulo.toUpperCase(), M, 40, fonte(26, 700), '#7ee0b4');
  texto(`Trilheiro ${d.trilheiro}${d.camada ? ` · ${d.camada}` : ''}`, M, 80, fonte(52, 800), '#ffffff');
  texto(`${d.quando} · enviado por ${d.enviadoPor}`, M, 146, fonte(24), '#d7f2e6');
  let y = 220;

  const situacao = problemas ? `${problemas} ${problemas === 1 ? 'item com problema' : 'itens com problema'}` : 'Tudo certo';
  caixa(M, y, L - 2 * M, 72, 16, problemas ? '#fdecc8' : '#dcf5e4');
  texto(situacao, M + 24, y + 20, fonte(30, 800), problemas ? '#8a4b08' : '#12622f');
  y += 96;

  const operadores = [d.operadorLobster && `Operador da Lobster: ${d.operadorLobster}`, d.operadorRumo && `Operador Rumo: ${d.operadorRumo}`].filter(Boolean) as string[];
  for (const o of operadores) { texto(o, M, y, fonte(26), '#3f4752'); y += 38; }

  for (const grupo of ['TRILHEIRO', 'LOBSTER']) {
    const itens = d.respostas.filter((r) => (grupo === 'LOBSTER' ? r.grupo === 'LOBSTER' : r.grupo !== 'LOBSTER'));
    if (!itens.length) continue;
    y += 20;
    texto(grupo === 'LOBSTER' ? 'LOBSTER' : 'TRILHEIRO', M, y, fonte(22, 800), '#6b7280');
    y += 36;
    for (const r of itens) {
      const marcado = r.tipo === 'OK_PROBLEMA';
      const ruim = marcado && r.valor === 'PROBLEMA';
      const larguraTexto = L - 2 * M - (marcado ? 210 : 0);
      caixa(M, y, L - 2 * M, 2, 0, '#e5e7eb');
      y += 16;
      const inicio = y;
      ctx.font = fonte(28, 600);
      for (const l of quebrar(ctx, r.texto, larguraTexto)) { texto(l, M, y, fonte(28, 600), '#111827'); y += 38; }
      if (!marcado) {
        ctx.font = fonte(28);
        for (const l of quebrar(ctx, r.valor || '—', larguraTexto)) { texto(l, M, y, fonte(28), '#374151'); y += 38; }
      }
      if (r.detalhe) {
        ctx.font = fonte(25);
        for (const l of quebrar(ctx, r.detalhe, larguraTexto)) { texto(l, M, y, fonte(25), ruim ? '#8a4b08' : '#4b5563'); y += 34; }
      }
      if (marcado) {
        caixa(L - M - 184, inicio - 2, 184, 42, 21, ruim ? '#fdecc8' : '#dcf5e4');
        ctx.textAlign = 'center';
        texto(ruim ? 'Problema' : 'Tudo certo', L - M - 92, inicio + 7, fonte(23, 700), ruim ? '#8a4b08' : '#12622f');
        ctx.textAlign = 'left';
      }
      y += 14;
    }
  }

  if (d.observacoes) {
    ctx.font = fonte(27);
    const linhas = d.observacoes.split(/\n/).flatMap((p) => quebrar(ctx, p, L - 2 * M - 48));
    const alto = 76 + linhas.length * 38;
    y += 24;
    caixa(M, y, L - 2 * M, alto, 16, '#f3f4f6');
    texto('OBSERVAÇÕES', M + 24, y + 20, fonte(20, 800), '#6b7280');
    linhas.forEach((l, i) => texto(l, M + 24, y + 56 + i * 38, fonte(27), '#1f2937'));
    y += alto;
  }
  y += 40;
  texto('Controle de Trilhos · Usina de Trilhos ZTP', M, y, fonte(20), '#9ca3af');
  return y + 62;
}

async function gerar(d: DadosImagemChecklist): Promise<Blob> {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  const altura = desenhar(ctx, d, false);
  canvas.width = L;
  canvas.height = altura;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, L, altura);
  desenhar(ctx, d, true);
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

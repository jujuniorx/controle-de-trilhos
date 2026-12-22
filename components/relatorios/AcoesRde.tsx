'use client';

import { useState } from 'react';
import { pdfDeJpeg } from '@/lib/pdfDeImagem';

type Acao = 'copiar' | 'png' | 'pdf';

/** Desenha o SVG do relatório num canvas com o dobro do tamanho. data: porque a política do site não libera blob: em imagem. */
async function desenhar(svgId: string): Promise<{ canvas: HTMLCanvasElement; w: number; h: number }> {
  const svg = document.getElementById(svgId);
  if (!svg) throw new Error('svg');
  const w = Number(svg.getAttribute('width'));
  const h = Number(svg.getAttribute('height'));
  const copia = svg.cloneNode(true) as SVGElement;
  copia.removeAttribute('style');
  const img = new Image();
  await new Promise<void>((ok, falha) => {
    img.onload = () => ok();
    img.onerror = () => falha(new Error('imagem'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copia))}`;
  });
  const canvas = document.createElement('canvas');
  canvas.width = w * 2;
  canvas.height = h * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { canvas, w, h };
}

const arquivo = (canvas: HTMLCanvasElement, tipo: string, qualidade?: number) =>
  new Promise<Blob>((ok, falha) => canvas.toBlob((b) => (b ? ok(b) : falha(new Error('arquivo'))), tipo, qualidade));

function baixar(blob: Blob, nome: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** Copiar para colar no e-mail, baixar a imagem ou baixar em PDF. */
export function AcoesRde({ svgId, nome }: { svgId: string; nome: string }) {
  const [fazendo, setFazendo] = useState<Acao | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; erro: boolean } | null>(null);

  async function executar(acao: Acao) {
    setFazendo(acao);
    setAviso(null);
    try {
      if (acao === 'copiar') {
        // A promessa vai dentro do ClipboardItem: o Safari só deixa copiar no momento do toque.
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': desenhar(svgId).then(({ canvas }) => arquivo(canvas, 'image/png')) })]);
        setAviso({ texto: 'Imagem copiada. Cole no corpo do e-mail.', erro: false });
      } else if (acao === 'png') {
        baixar(await arquivo((await desenhar(svgId)).canvas, 'image/png'), `${nome}.png`);
      } else {
        const { canvas, w, h } = await desenhar(svgId);
        const jpeg = new Uint8Array(await (await arquivo(canvas, 'image/jpeg', 0.92)).arrayBuffer());
        const larguraA4 = 595;
        baixar(new Blob([pdfDeJpeg(jpeg, { w: canvas.width, h: canvas.height }, { w: larguraA4, h: Math.round((larguraA4 * h) / w) })], { type: 'application/pdf' }), `${nome}.pdf`);
      }
    } catch {
      setAviso({ texto: acao === 'copiar' ? 'Este navegador não deixou copiar. Use Baixar imagem.' : 'Não deu para gerar o arquivo. Tente de novo.', erro: true });
    } finally {
      setFazendo(null);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={() => executar('copiar')} disabled={!!fazendo}>{fazendo === 'copiar' ? 'Copiando…' : 'Copiar para o e-mail'}</button>
        <button type="button" className="btn btn-secondary" onClick={() => executar('png')} disabled={!!fazendo}>{fazendo === 'png' ? 'Gerando…' : 'Baixar imagem'}</button>
        <button type="button" className="btn btn-secondary" onClick={() => executar('pdf')} disabled={!!fazendo}>{fazendo === 'pdf' ? 'Gerando…' : 'Baixar PDF'}</button>
      </div>
      <span className={`text-sm${aviso?.erro ? ' text-red-500' : ''}`} role="status">{aviso?.texto}</span>
    </div>
  );
}

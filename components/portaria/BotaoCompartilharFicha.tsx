'use client';

// Ficha da Portaria: no celular abre o menu de compartilhar já com a imagem (WhatsApp, grupo etc.),
// no lugar do print. No computador (ou aparelho sem compartilhamento de arquivo) baixa a imagem.
import { useState } from 'react';
import { svgParaPng } from '@/components/usina/BotaoCompartilharPdf';
import { IconeBaixar, IconeCompartilhar } from '@/components/icones/Icones';

export function nomeFicha(placa: string | null | undefined): string {
  const p = (placa ?? '').replace(/[^A-Z0-9]/gi, '');
  return p ? `ficha-portaria-${p}.png` : 'ficha-portaria.png';
}

export function BotaoCompartilharFicha({ url, pdf, nomeArquivo }: { url: string; pdf: string; nomeArquivo: string }) {
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function compartilhar() {
    setErro(null);
    setOcupado(true);
    try {
      const resposta = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
      if (!resposta.ok) throw new Error(`servidor respondeu ${resposta.status}`);
      const png = await svgParaPng(await resposta.blob());
      const arquivo = new File([png], nomeArquivo, { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (dados: ShareData) => boolean };
      const ehToque = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      if (ehToque && nav.share && nav.canShare?.({ files: [arquivo] })) {
        await nav.share({ files: [arquivo], title: 'Ficha da Portaria' });
      } else {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(png);
        link.download = nomeArquivo;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 4000);
      }
    } catch (e) {
      // Fechar o menu de compartilhar não é erro.
      if (!(e instanceof DOMException && e.name === 'AbortError')) setErro('Não foi possível gerar a ficha. Tente de novo ou use o PDF.');
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="space-y-2">
      <button type="button" onClick={compartilhar} disabled={ocupado} className="btn btn-primary h-12 w-full gap-2">
        <IconeCompartilhar size={20} />
        {ocupado ? 'Preparando a ficha…' : 'Compartilhar ficha'}
      </button>
      <p className="text-xs text-ink-muted">Abre o WhatsApp (ou outro app) já com a imagem da ficha, pronta para mandar no grupo. Não precisa tirar print.</p>
      <a href={pdf} download className="inline-flex items-center gap-1 text-sm text-ink-muted underline">
        <IconeBaixar size={14} />
        Baixar em PDF
      </a>
      {erro && (
        <p role="alert" className="text-sm text-bad">
          {erro}
        </p>
      )}
    </div>
  );
}

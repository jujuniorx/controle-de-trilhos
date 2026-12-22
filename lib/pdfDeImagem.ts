/** Monta um PDF de uma página do tamanho da imagem (JPEG), sem biblioteca. Medidas da página em pontos. */
export function pdfDeJpeg(jpeg: Uint8Array, px: { w: number; h: number }, pagina: { w: number; h: number }): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder();
  const partes: Uint8Array[] = [];
  const posicoes: number[] = [];
  let tamanho = 0;
  const por = (p: string | Uint8Array) => {
    const b = typeof p === 'string' ? enc.encode(p) : p;
    partes.push(b);
    tamanho += b.length;
  };
  const objeto = (n: number, corpo: string, dados?: Uint8Array) => {
    posicoes[n] = tamanho;
    por(`${n} 0 obj\n${corpo}\n`);
    if (dados) {
      por('stream\n');
      por(dados);
      por('\nendstream\n');
    }
    por('endobj\n');
  };
  const desenho = enc.encode(`q ${pagina.w} 0 0 ${pagina.h} 0 0 cm /I Do Q`);
  por('%PDF-1.4\n');
  objeto(1, '<< /Type /Catalog /Pages 2 0 R >>');
  objeto(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  objeto(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pagina.w} ${pagina.h}] /Resources << /XObject << /I 4 0 R >> >> /Contents 5 0 R >>`);
  objeto(4, `<< /Type /XObject /Subtype /Image /Width ${px.w} /Height ${px.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  objeto(5, `<< /Length ${desenho.length} >>`, desenho);
  const inicioXref = tamanho;
  por(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map((n) => `${String(posicoes[n]).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF`);
  const saida = new Uint8Array(tamanho);
  let k = 0;
  for (const p of partes) {
    saida.set(p, k);
    k += p.length;
  }
  return saida;
}

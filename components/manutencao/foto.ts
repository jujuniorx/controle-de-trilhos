// Foto tirada no celular e reduzida antes de subir (JPEG em base64).

/** Reduz a foto no próprio celular (lado maior 1280 px, JPEG): sobe rápido mesmo com sinal fraco. */
export async function reduzirFoto(arquivo: File): Promise<string> {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise<HTMLImageElement>((ok, falha) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => falha(new Error('foto'));
      i.src = url;
    });
    const escala = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * escala);
    canvas.height = Math.round(img.naturalHeight * escala);
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
    let qualidade = 0.72;
    let dados = canvas.toDataURL('image/jpeg', qualidade);
    while (dados.length > 700_000 && qualidade > 0.35) {
      qualidade -= 0.12;
      dados = canvas.toDataURL('image/jpeg', qualidade);
    }
    return dados;
  } finally {
    URL.revokeObjectURL(url);
  }
}


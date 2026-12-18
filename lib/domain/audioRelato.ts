// Áudio gravado no celular chega como "data URL". Cada navegador escreve o cabeçalho do seu jeito
// (ex.: "data:audio/webm; codecs=opus;base64,..." com espaço depois do ponto e vírgula), então o
// cabeçalho é lido com folga: só precisa ser áudio e estar em base64.

const CABECALHO = /^data:(audio\/[a-z0-9.+-]+)\s*(?:;\s*[a-z0-9_-]+\s*=\s*[^;,]*?\s*)*;\s*base64$/i;
const CORPO = /^[A-Za-z0-9+/]+={0,2}$/;

export interface AudioLido {
  /** Tipo sem parâmetros, em minúsculas (ex.: "audio/webm"). */
  mime: string;
  base64: string;
}

export function lerAudioDataUrl(dataUrl: string): AudioLido | null {
  const virgula = dataUrl.indexOf(',');
  if (virgula < 0) return null;
  const cab = CABECALHO.exec(dataUrl.slice(0, virgula));
  const corpo = dataUrl.slice(virgula + 1);
  if (!cab || !CORPO.test(corpo)) return null;
  return { mime: cab[1].toLowerCase(), base64: corpo };
}

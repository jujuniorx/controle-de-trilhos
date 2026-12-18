'use client';

import { useEffect, useRef, useState } from 'react';
import { IconeMicrofone, IconeParar } from '@/components/icones/Icones';

const MAXIMO_S = 90;
/** Mesmo limite do servidor (base64): acima disso o áudio não seria aceito. */
const TAMANHO_MAX = 2_800_000;

function tipoSuportado(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  for (const t of ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm']) {
    if (MediaRecorder.isTypeSupported(t)) return t;
  }
  return '';
}

function paraDataUrl(blob: Blob): Promise<string> {
  return new Promise((ok, falha) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => falha(r.error);
    r.readAsDataURL(blob);
  });
}

/** Grava um áudio curto (até 90 s) no celular. Devolve o áudio como data URL e a duração. */
export function GravarAudio({ audio, onPronto, onApagar }: { audio: string; onPronto: (dataUrl: string, segundos: number) => void; onApagar: () => void }) {
  const [gravando, setGravando] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [erro, setErro] = useState('');
  const gravador = useRef<MediaRecorder | null>(null);
  const pedacos = useRef<Blob[]>([]);
  const inicio = useRef(0);
  const relogio = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(
    () => () => {
      if (relogio.current) clearInterval(relogio.current);
      gravador.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  async function comecar() {
    setErro('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErro('Este celular não grava áudio aqui. Escreva o que aconteceu.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const tipo = tipoSuportado();
      const g = new MediaRecorder(stream, { ...(tipo ? { mimeType: tipo } : {}), audioBitsPerSecond: 32000 });
      pedacos.current = [];
      g.ondataavailable = (e) => {
        if (e.data.size) pedacos.current.push(e.data);
      };
      g.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (relogio.current) clearInterval(relogio.current);
        const dur = Math.max(1, Math.round((Date.now() - inicio.current) / 1000));
        const blob = new Blob(pedacos.current, { type: g.mimeType || tipo || 'audio/webm' });
        setGravando(false);
        if (blob.size < 500) {
          setErro('O áudio ficou vazio. Tente de novo.');
          return;
        }
        try {
          const dataUrl = await paraDataUrl(blob);
          if (dataUrl.length > TAMANHO_MAX) {
            setErro('O áudio ficou longo demais para enviar. Grave de novo, mais curto (até 1 minuto).');
            return;
          }
          onPronto(dataUrl, dur);
        } catch {
          setErro('Não consegui guardar o áudio. Tente gravar de novo.');
        }
      };
      gravador.current = g;
      inicio.current = Date.now();
      setSegundos(0);
      g.start(1000);
      setGravando(true);
      relogio.current = setInterval(() => {
        const s = Math.round((Date.now() - inicio.current) / 1000);
        setSegundos(s);
        if (s >= MAXIMO_S) g.state === 'recording' && g.stop();
      }, 250);
    } catch {
      setErro('Não deu para usar o microfone. Libere o microfone para o site ou escreva o que aconteceu.');
    }
  }

  function parar() {
    if (gravador.current?.state === 'recording') gravador.current.stop();
  }

  if (audio) {
    return (
      <div className="mt-audio">
        <audio controls src={audio} preload="metadata" />
        <button type="button" className="mt-btn mt-btn--sec mt-btn--pequeno" onClick={onApagar}>
          Apagar áudio
        </button>
      </div>
    );
  }

  return (
    <div className="mt-audio">
      {gravando ? (
        <button type="button" className="mt-gravar mt-gravar--ativo" onClick={parar}>
          <IconeParar size={18} /> Parar · {String(Math.floor(segundos / 60))}:{String(segundos % 60).padStart(2, '0')}
          <span className="mt-meta">até 1:30</span>
        </button>
      ) : (
        <button type="button" className="mt-gravar" onClick={() => void comecar()}>
          <IconeMicrofone size={18} /> Gravar áudio
        </button>
      )}
      {erro && <p className="mt-erro">{erro}</p>}
    </div>
  );
}

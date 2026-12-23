'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

const TEMPO = 1200;
/** Duração da animação em que o botão estoura e some, antes de apagar. */
const SUMIR = 320;

/**
 * Botão de apagar: só age se ficar apertado até a barra encher (mouse, dedo, Enter ou espaço).
 * Sem `onConfirmar`, envia o formulário em que está.
 */
export function BotaoSegurar({
  children,
  onConfirmar,
  className = 'btn btn-sm border border-bad/40 bg-transparent !text-bad',
  disabled,
  rotuloAcessivel,
}: {
  children: ReactNode;
  onConfirmar?: () => void;
  className?: string;
  disabled?: boolean;
  rotuloAcessivel?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const relogio = useRef<ReturnType<typeof setTimeout> | null>(null);
  const porTecla = useRef(false);
  const porPonteiro = useRef(false);
  const [segurando, setSegurando] = useState(false);
  const [curto, setCurto] = useState(false);
  const [sumindo, setSumindo] = useState(false);
  const depois = useRef<ReturnType<typeof setTimeout>[]>([]);

  function parar(avisar: boolean) {
    if (!relogio.current) return;
    clearTimeout(relogio.current);
    relogio.current = null;
    setSegurando(false);
    if (avisar) setCurto(true);
  }
  function confirmar() {
    if (onConfirmar) onConfirmar();
    else ref.current?.form?.requestSubmit();
  }
  function comecar() {
    if (disabled || sumindo || relogio.current) return;
    setCurto(false);
    setSegurando(true);
    relogio.current = setTimeout(() => {
      relogio.current = null;
      setSegurando(false);
      navigator.vibrate?.(30);
      setSumindo(true);
      depois.current = [
        setTimeout(confirmar, SUMIR),
        // Se continuar na tela (erro, sem conexão), o botão volta.
        setTimeout(() => setSumindo(false), 5000),
      ];
    }, TEMPO);
  }
  useEffect(() => () => {
    if (relogio.current) clearTimeout(relogio.current);
    depois.current.forEach(clearTimeout);
  }, []);
  useEffect(() => {
    if (!curto) return;
    const t = setTimeout(() => setCurto(false), 1800);
    return () => clearTimeout(t);
  }, [curto]);

  return (
    <button
      ref={ref}
      type="button"
      className={`segurar ${className}`}
      disabled={disabled}
      data-segurando={segurando ? '' : undefined}
      data-sumindo={sumindo ? '' : undefined}
      aria-label={rotuloAcessivel}
      title="Segure para confirmar"
      onPointerDown={(e) => { porPonteiro.current = true; if (e.button === 0) comecar(); }}
      onPointerUp={() => parar(true)}
      onPointerLeave={() => parar(false)}
      onPointerCancel={() => parar(false)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        porTecla.current = true;
        if (!e.repeat) comecar();
      }}
      onKeyUp={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); parar(true); porTecla.current = false; } }}
      onBlur={() => parar(false)}
      onClick={(e) => {
        // Leitor de tela "clica" sem apertar nada: confirma pela janela do navegador.
        if (e.detail === 0 && !porTecla.current && !porPonteiro.current && window.confirm('Confirmar?')) confirmar();
        porPonteiro.current = false;
      }}
    >
      <span className="segurar-barra" aria-hidden />
      <span className="segurar-texto">{curto ? 'Segure o botão' : children}</span>
    </button>
  );
}

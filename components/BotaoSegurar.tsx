'use client';

import { useEffect, useRef, useState } from 'react';
import { IconeLixeira } from '@/components/icones/Icones';
import { virarPoeira } from '@/lib/ui/poeira';

const TEMPO = 1500;

/**
 * Botão de excluir: só age se ficar apertado até a barra encher (mouse, dedo, Enter ou espaço).
 * Depois o item em volta (`[data-apagavel]`, linha ou cartão) vira poeira.
 * Sem `onConfirmar`, envia o formulário em que está.
 */
export function BotaoSegurar({
  onConfirmar,
  className = 'btn btn-sm border border-bad/40 bg-transparent !text-bad',
  disabled,
  rotuloAcessivel,
  alvo: seletor,
}: {
  onConfirmar?: () => void;
  className?: string;
  disabled?: boolean;
  rotuloAcessivel?: string;
  /**
   * Seletor do item apagado, quando ele não está em volta do botão. É texto, e não função, porque
   * telas do servidor também usam este botão e função não passa do servidor para o navegador.
   */
  alvo?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const relogio = useRef<ReturnType<typeof setTimeout> | null>(null);
  const porTecla = useRef(false);
  const porPonteiro = useRef(false);
  const [segurando, setSegurando] = useState(false);
  const [curto, setCurto] = useState(false);
  const [sumindo, setSumindo] = useState(false);
  const depois = useRef<ReturnType<typeof setTimeout> | null>(null);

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
      void apagar();
    }, TEMPO);
  }
  async function apagar() {
    const botao = ref.current;
    // Há telas com a mesma movimentação em linha (computador) e cartão (celular): vale o que está visível.
    const marcados = seletor ? Array.from(document.querySelectorAll<HTMLElement>(seletor)) : [];
    const alvo = marcados.find((el) => el.offsetParent !== null) ?? marcados[0] ?? botao?.closest<HTMLElement>('[data-apagavel], tr, li, article, .card') ?? botao;
    const voltar = alvo ? await virarPoeira(alvo) : () => {};
    confirmar();
    // Se continuar na tela (erro, sem conexão), o item volta.
    depois.current = setTimeout(() => {
      voltar();
      setSumindo(false);
    }, 4000);
  }
  useEffect(() => () => {
    if (relogio.current) clearTimeout(relogio.current);
    if (depois.current) clearTimeout(depois.current);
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
      <span className="segurar-texto">
        <IconeLixeira className="h-4 w-4" />
        {segurando || curto ? 'Segure para excluir' : 'Excluir'}
      </span>
    </button>
  );
}

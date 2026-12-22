'use client';

import { useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { IconeFechar } from '@/components/icones/Icones';

export type Estacao = { href: string; nome: string; frase: string; descricao: string; icone: ReactNode };

const CHAVE = 'ct_entrada_aberta';
/** Faíscas do corte: ângulo (graus, para cima e para os lados) e alcance fixos, para o servidor e o celular desenharem igual. */
const FAISCAS = Array.from({ length: 40 }, (_, i) => {
  const ang = ((-178 + ((i * 61) % 176)) * Math.PI) / 180;
  const alcance = 34 + ((i * 47) % 132);
  return { x: Math.round(Math.cos(ang) * alcance), y: Math.round(Math.sin(ang) * alcance * 0.85), atraso: (i * 29) % 160, tamanho: 2 + (i % 4) };
});

/**
 * Botão da entrada: uma emenda no trilho. Ao tocar, ela se parte com faíscas, as metades correm para os lados
 * e os setores surgem como estações na linha. A cena da solda sobe e continua à vista.
 */
export function BotaoVia({ estacoes, rodape }: { estacoes: Estacao[]; rodape: ReactNode }) {
  const router = useRouter();
  const [indo, setIndo] = useState<number | null>(null);
  const [estado, setEstado] = useState<'fechado' | 'abrindo' | 'aberto'>('fechado');

  // Quem volta de um setor ("Trocar área") encontra a linha já aberta, sem precisar tocar de novo.
  useEffect(() => {
    try {
      if (sessionStorage.getItem(CHAVE)) setEstado('aberto');
    } catch {
      /* sem armazenamento: começa fechado */
    }
  }, []);

  // App instalado no iPhone: o tamanho que o sistema informa à página desconta a faixa do relógio e a barra de baixo, e
  // sobravam duas faixas vazias. Aqui a entrada usa a altura real da tela.
  useEffect(() => {
    const instalado = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!instalado || !window.matchMedia('(pointer: coarse)').matches) return;
    const raiz = document.documentElement;
    const medir = () => {
      const emPe = window.innerHeight >= window.innerWidth, { width: a, height: b } = window.screen;
      raiz.style.setProperty('--altura-tela', `${Math.max(window.innerHeight, emPe ? Math.max(a, b) : Math.min(a, b))}px`);
    };
    medir();
    window.addEventListener('resize', medir);
    return () => { window.removeEventListener('resize', medir); raiz.style.removeProperty('--altura-tela'); };
  }, []);

  // A tela inteira (cena e painel) acompanha pelo atributo no <main>.
  useEffect(() => {
    const main = document.querySelector<HTMLElement>('.entrada-via');
    if (main) main.dataset.via = estado;
  }, [estado]);

  /** Toque num setor: a brasa corre pelo trilho até a estação e só então a tela troca (menos de meio segundo). */
  function ir(e: MouseEvent, i: number, href: string) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault();
    if (indo !== null) return;
    setIndo(i);
    navigator.vibrate?.(10);
    setTimeout(() => router.push(href), 380);
    // Sem internet a troca pode não acontecer: a linha volta ao normal para tentar de novo.
    setTimeout(() => setIndo(null), 4000);
  }

  function abrir() {
    navigator.vibrate?.(14);
    setEstado('abrindo');
    try {
      sessionStorage.setItem(CHAVE, '1');
    } catch {
      /* idem */
    }
  }
  function fechar() {
    setEstado('fechado');
    try {
      sessionStorage.removeItem(CHAVE);
    } catch {
      /* idem */
    }
  }

  const visivel = estado !== 'fechado';
  return (
    <div className="via-painel" onKeyDown={(e) => e.key === 'Escape' && visivel && fechar()}>
      <div className="via-linha">
        <span className="via-trilho" aria-hidden="true" />
        <button type="button" className="via-botao" onClick={abrir} aria-expanded={visivel} aria-controls="setores" disabled={visivel}>
          <span className="via-metade via-metade-esq" aria-hidden="true"><span>Entrar</span></span>
          <span className="via-metade via-metade-dir" aria-hidden="true"><span>Entrar</span></span>
          <i className="via-emenda" aria-hidden="true" />
          <span className="sr-only">Entrar: escolher o setor</span>
        </button>
        {estado === 'abrindo' && (
          <span className="via-faiscas" aria-hidden="true">
            <i className="via-clarao" />
            {FAISCAS.map((f, i) => <i key={i} style={{ '--x': `${f.x}px`, '--y': `${f.y}px`, '--a': `${f.atraso}ms`, '--t': `${f.tamanho}px` } as CSSProperties} />)}
          </span>
        )}
        {indo !== null && <i className="via-brasa-corre" style={{ '--alvo': `${10 + indo * 20}%` } as CSSProperties} aria-hidden="true" />}
        <nav id="setores" className="via-estacoes" data-indo={indo !== null ? 'true' : undefined} aria-label="Setores" inert={!visivel}>
          {estacoes.map((e, i) => (
            <Link key={e.href} href={e.href} className="via-estacao" data-alvo={indo === i ? 'true' : undefined} onClick={(ev) => ir(ev, i, e.href)} style={{ '--i': Math.abs(i - 2) } as CSSProperties} aria-label={e.descricao}>
              <span className="via-bola">{e.icone}</span>
              <span className="via-nome">{e.nome}</span>
              <span className="via-frase">{e.frase}</span>
            </Link>
          ))}
        </nav>
      </div>
      <div className="via-rodape">
        {visivel ? (
          <button type="button" className="via-fechar" onClick={fechar}><IconeFechar size={14} /> Fechar</button>
        ) : rodape}
      </div>
    </div>
  );
}

'use client';

import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { EVENTO_MENU } from '@/components/ui/GestosApp';

export type Aba = {
  /** Destino da aba; sem href, a aba abre o menu "Mais". */
  href?: string;
  rotulo: string;
  icone: ReactNode;
  /** Quando preenchido, a aba fica ativa em qualquer rota que comece por este prefixo. */
  prefixo?: string;
};

/**
 * Barra de navegação fixa no rodapé, igual em todos os setores (o modelo da Manutenção).
 * `largura="celular"` some no computador, onde o Administrativo mostra a barra `larga`, com todas as seções.
 */
export function BarraAbas({ abas, raiz, largura = 'todas' }: { abas: Aba[]; raiz: string; largura?: 'celular' | 'larga' | 'todas' }) {
  const pathname = usePathname().replace(/\/$/, '') || '/';

  function ativa(a: Aba): boolean {
    if (!a.href) return false;
    if (a.href === raiz || a.href === '/') return pathname === a.href;
    return pathname === a.href || pathname.startsWith(`${a.prefixo ?? a.href}/`) || pathname === a.prefixo;
  }

  const indiceAtivo = abas.findIndex(ativa);
  const estilo = { '--n': abas.length } as CSSProperties;

  return (
    <nav className="barra-setor" data-largura={largura} style={estilo} aria-label="Navegação principal">
      {abas.map((a, i) => {
        const conteudo = (
          <>
            <span className="aba-icone">{a.icone}</span>
            <span className="aba-rotulo">{a.rotulo}</span>
          </>
        );
        if (!a.href) {
          return (
            <button key={a.rotulo} type="button" className="aba" data-ativa={indiceAtivo < 0} title={a.rotulo} onClick={() => window.dispatchEvent(new Event(EVENTO_MENU))}>
              {conteudo}
            </button>
          );
        }
        const eAtiva = i === indiceAtivo;
        return (
          <Link key={a.href} href={a.href} className="aba" title={a.rotulo} data-ativa={eAtiva} aria-current={eAtiva ? 'page' : undefined}>
            {conteudo}
          </Link>
        );
      })}
    </nav>
  );
}

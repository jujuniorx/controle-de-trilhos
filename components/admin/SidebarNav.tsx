'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ICONES_NAV, NAV_GRUPOS } from './navItens';

const TODOS = NAV_GRUPOS.flatMap((g) => g.itens.map((i) => i.href as string));

/** O item ativo é o de endereço mais longo que combina: em /admin/usina/relatorio-gerencial vale o relatório, não a Usina. */
function hrefAtivo(pathname: string): string | undefined {
  const limpo = pathname.replace(/\/$/, '') || '/admin';
  // A conferência de um recebido ou remetido é aberta a partir de "Para conferir".
  if (/^\/admin\/(recebimentos|remetidos)\//.test(limpo)) return '/admin/pendencias';
  return TODOS.filter((h) => (h === '/admin' ? limpo === h : limpo === h || limpo.startsWith(`${h}/`))).sort((a, b) => b.length - a.length)[0];
}

/** Todas as seções do Administrativo em grupos: menu lateral no computador e folha "Mais" no celular. */
export function SidebarNav({ onNavigate, className }: { onNavigate?: () => void; className?: string }) {
  const ativo = hrefAtivo(usePathname());
  return (
    <nav className={`menu-secoes ${className ?? ''}`} aria-label="Seções">
      {NAV_GRUPOS.map((g) => (
        <div key={g.titulo ?? 'inicio'} className="menu-secoes-grupo">
          {g.titulo && <p className="menu-secoes-titulo">{g.titulo}</p>}
          {g.itens.map((i) => (
            <Link key={i.href} href={i.href} className="menu-secoes-item" aria-current={ativo === i.href ? 'page' : undefined} onClick={onNavigate}>
              {ICONES_NAV[i.href] ?? ICONES_NAV['/admin/relatorios']}
              {i.label}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}

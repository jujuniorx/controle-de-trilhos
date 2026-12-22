'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SidebarNav } from './SidebarNav';
import { BotaoSair } from './BotaoSair';
import { EVENTO_MENU } from '@/components/ui/GestosApp';

/** Folha "Mais": todas as seções, aberta pela última aba da barra de baixo. */
export function MobileNav() {
  const [aberto, setAberto] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const abrir = () => setAberto(true);
    window.addEventListener(EVENTO_MENU, abrir);
    return () => window.removeEventListener(EVENTO_MENU, abrir);
  }, []);

  useEffect(() => {
    setAberto(false);
  }, [pathname]);

  useEffect(() => {
    if (aberto) document.body.setAttribute('data-menu-aberto', '');
    else document.body.removeAttribute('data-menu-aberto');
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('keydown', esc);
      document.body.removeAttribute('data-menu-aberto');
    };
  }, [aberto]);

  return (
    <div className="lg:hidden">
      {aberto && (
        <>
          <div className="folha-fundo" onClick={() => setAberto(false)} />
          <div className="folha-mais" role="dialog" aria-label="Menu">
            <span className="folha-alca" aria-hidden="true" />
            <SidebarNav className="py-1" onNavigate={() => setAberto(false)} />
            <div className="ct-mobile-sair">
              <Link href="/admin/trocar-senha" className="ct-user-link" onClick={() => setAberto(false)}>
                Trocar minha senha
              </Link>
              <BotaoSair />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

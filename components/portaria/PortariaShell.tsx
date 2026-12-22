import type { ReactNode } from 'react';
import Link from 'next/link';
import { NavegacaoTopo } from '@/components/ui/NavegacaoTopo';
import { MarcaSetor } from '@/components/ui/MarcaSetor';
import { InstalarApp } from '@/components/InstalarApp';
import { AlternarTema } from '@/components/ui/AlternarTema';
import { BotaoSair } from '@/components/admin/BotaoSair';
import { GestosApp } from '@/components/ui/GestosApp';
import { BarraAbas, type Aba } from '@/components/ui/BarraAbas';
import { ICONE_RECEBIMENTOS, ICONE_REMETIDOS, ICONE_TROCAR } from './icones';

const ABAS: Aba[] = [
  { href: '/portaria', rotulo: 'Carga', icone: ICONE_REMETIDOS(24) },
  { href: '/portaria/recebimentos', rotulo: 'Descarga', icone: ICONE_RECEBIMENTOS(24), prefixo: '/portaria/recebimentos' },
  { href: '/', rotulo: 'Trocar área', icone: ICONE_TROCAR(24) },
];

function iniciaisDe(nome: string): string {
  return nome
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

/**
 * Avatar que abre o menu da conta. Vale em todas as larguras, então o Sair também
 * funciona no celular (antes ele só existia no menu lateral, que some abaixo de 1024 px).
 */
function MenuConta({ nome, iniciais, sair }: { nome: string; iniciais: string; sair: () => Promise<void> }) {
  return (
    <details className="portaria-menu">
      <summary className="portaria-avatar" aria-label={`Conta de ${nome}`}>
        {iniciais}
      </summary>
      <div className="portaria-menu-painel">
        <p className="portaria-menu-nome">{nome}</p>
        <p className="portaria-menu-papel">Portaria</p>
        <Link href="/" className="portaria-menu-item">
          Trocar área
        </Link>
        <BotaoSair acao={sair} className="portaria-menu-sair" />
      </div>
    </details>
  );
}

export function PortariaShell({ nome, sair, children }: { nome: string; sair: () => Promise<void>; children: ReactNode }) {
  const iniciais = iniciaisDe(nome) || '?';
  return (
    <div className="portaria-shell area-admin setor-portaria com-abas flex min-h-screen flex-col bg-background">
      <GestosApp />
      <header className="ct-topbar sticky top-0 z-30 flex flex-none items-center justify-between gap-3 px-4">
        <div className="flex min-w-0 items-center gap-3">
          <NavegacaoTopo inicioArea="/portaria" semInicio />
          <MarcaSetor setor="Portaria" nome="Chegada e saída" />
        </div>
        <div className="flex flex-none items-center gap-2">
          <AlternarTema />
          <MenuConta nome={nome} iniciais={iniciais} sair={sair} />
        </div>
      </header>
      <InstalarApp />
      <main className="min-w-0 flex-1">{children}</main>
      <BarraAbas abas={ABAS} raiz="/portaria" />
    </div>
  );
}

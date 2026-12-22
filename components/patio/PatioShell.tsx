import type { ReactNode } from 'react';
import { IndicadorSincronizacao } from '@/components/IndicadorSincronizacao';
import { InstalarApp } from '@/components/InstalarApp';
import { NavegacaoTopo } from '@/components/ui/NavegacaoTopo';
import { MarcaSetor } from '@/components/ui/MarcaSetor';
import { IconeVagao } from '@/components/icones/Icones';
import { AlternarTema } from '@/components/ui/AlternarTema';
import { BarraAbas, type Aba } from '@/components/ui/BarraAbas';
import { GestosApp } from '@/components/ui/GestosApp';
import { AquecerOffline } from '@/components/patio/AquecerOffline';
import { TrocarAreaLink } from '@/components/patio/TrocarAreaLink';
import { ICONE_CARGA, ICONE_INICIO, ICONE_SAIDAS, ICONE_TROCAR_AREA } from '@/components/patio/icones';

/**
 * Abas do rodapé: as quatro telas de trabalho. "Trocar área" sai daqui de propósito —
 * é a ação que mais custa caro se tocada por engano, e fica só no cabeçalho.
 */
const ABAS: Aba[] = [
  { href: '/patio', rotulo: 'Início', icone: ICONE_INICIO(24) },
  { href: '/patio/remetidos', rotulo: 'Cargas', prefixo: '/patio/remetidos', icone: ICONE_CARGA(24) },
  { href: '/patio/vagoes/novo', rotulo: 'Vagão', prefixo: '/patio/vagoes', icone: <IconeVagao size={24} /> },
  { href: '/patio/saidas', rotulo: 'Já saíram', icone: ICONE_SAIDAS(24) },
];

export function PatioShell({ children }: { children: ReactNode }) {
  return (
    <div className="area-patio patio-shell setor-patio com-abas flex min-h-screen flex-col bg-background">
      <header className="ct-topbar sticky top-0 z-30 flex flex-none items-center justify-between gap-3 px-4">
        <div className="flex min-w-0 items-center gap-3">
          <NavegacaoTopo inicioArea="/patio" semInicio />
          <MarcaSetor setor="Pátio" nome="Carga e descarga" />
        </div>
        <div className="flex flex-none items-center gap-2">
          <TrocarAreaLink rotulo="Trocar área" className="ct-nav-btn inline-flex h-11 w-11 items-center justify-center rounded-xl border border-line text-ink hover:bg-surface-2 active:scale-95">
            {ICONE_TROCAR_AREA(20)}
          </TrocarAreaLink>
          <AlternarTema />
        </div>
      </header>
      <GestosApp />
      <AquecerOffline />
      <IndicadorSincronizacao />
      <InstalarApp />
      <main className="patio-toque min-w-0 flex-1">{children}</main>
      <BarraAbas abas={ABAS} raiz="/patio" />
    </div>
  );
}

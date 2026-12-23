import type { ReactNode } from 'react';

// Itens e icones do menu do Administrativo. Fica fora do SidebarNav ('use client') para o
// AdminShell (componente de servidor) poder usar as listas: valores exportados de um
// arquivo 'use client' nao podem ser lidos no servidor.

export const NAV_GRUPOS: { titulo?: string; itens: { href: string; label: string }[] }[] = [
  { itens: [{ href: '/admin', label: 'Início' }] },
  {
    titulo: 'Dia a dia',
    itens: [
      { href: '/admin/pendencias', label: 'Para conferir' },
      { href: '/admin/movimentacoes', label: 'Movimentações' },
      { href: '/admin/portaria', label: 'Portaria' },
      { href: '/admin/vagoes', label: 'Vagões' },
      { href: '/admin/manutencao/checklists', label: 'Checklist de descarga' },
    ],
  },
  {
    titulo: 'Usina',
    itens: [
      { href: '/admin/producao', label: 'Produção' },
      { href: '/admin/usina', label: 'Usina' },
      { href: '/admin/manutencao', label: 'Manutenção' },
      { href: '/admin/estoque', label: 'Estoque' },
      { href: '/admin/escala', label: 'Escala' },
    ],
  },
  {
    titulo: 'Relatórios',
    itens: [
      { href: '/admin/relatorios', label: 'Relatórios' },
      { href: '/admin/usina/relatorio-gerencial', label: 'Relatório gerencial' },
      { href: '/admin/informativo', label: 'Informativo' },
    ],
  },
  {
    titulo: 'Cadastros',
    itens: [
      { href: '/admin/locais', label: 'Locais' },
      { href: '/admin/usuarios', label: 'Usuários' },
      { href: '/admin/configuracoes', label: 'Configurações' },
      { href: '/admin/lixeira', label: 'Lixeira' },
    ],
  },
];

const tracos = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const ICONES_NAV: Record<string, ReactNode> = {
  '/admin/configuracoes': (
    <svg width="18" height="18" viewBox="0 0 24 24" {...tracos} aria-hidden="true">
      <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" />
      <circle cx="16" cy="6" r="2" />
      <circle cx="10" cy="12" r="2" />
      <circle cx="18" cy="18" r="2" />
    </svg>
  ),
  '/admin': (
    <svg width="18" height="18" viewBox="0 0 24 24" {...tracos} aria-hidden="true">
      <path d="M3 11l9-7 9 7M5 9.5V20h5v-6h4v6h5V9.5" />
    </svg>
  ),
  '/admin/pendencias': (
    <svg width="18" height="18" viewBox="0 0 24 24" {...tracos} aria-hidden="true">
      <path d="M4 13l3-8h10l3 8M4 13v6h16v-6M4 13h4l1 2h6l1-2h4" />
    </svg>
  ),
  '/admin/movimentacoes': (
    <svg width="18" height="18" viewBox="0 0 24 24" {...tracos} aria-hidden="true">
      <path d="M7 4v14M3 14l4 4 4-4M17 20V6M13 10l4-4 4 4" />
    </svg>
  ),
  '/admin/relatorios': (
    <svg width="18" height="18" viewBox="0 0 24 24" {...tracos} aria-hidden="true">
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </svg>
  ),
  '/admin/informativo': (
    <svg width="18" height="18" viewBox="0 0 24 24" {...tracos} aria-hidden="true">
      <path d="M3 3v18h18M7 15l4-4 3 3 5-6" />
    </svg>
  ),
  '/admin/portaria': (
    <svg width="18" height="18" viewBox="0 0 24 24" {...tracos} aria-hidden="true">
      <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 18.5a1.5 1.5 0 1 0 0-.01M17 18.5a1.5 1.5 0 1 0 0-.01" />
    </svg>
  ),
  '/admin/estoque': (
    <svg width="18" height="18" viewBox="0 0 24 24" {...tracos} aria-hidden="true">
      <path d="M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7M12 11v10" />
    </svg>
  ),
  '/admin/escala': (
    <svg width="18" height="18" viewBox="0 0 24 24" {...tracos} aria-hidden="true">
      <path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M8 14h2M14 14h2M8 17h2" />
    </svg>
  ),
  '/admin/usina': (
    <svg width="18" height="18" viewBox="0 0 24 24" {...tracos} aria-hidden="true">
      <path d="M3 21V10l6 4V10l6 4V6h6v15zM7 21v-3M11 21v-3M15 21v-3" />
    </svg>
  ),
  '/admin/producao': (
    <svg width="18" height="18" viewBox="0 0 24 24" {...tracos} aria-hidden="true">
      <path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h4" />
    </svg>
  ),
  '/admin/vagoes': (
    <svg width="18" height="18" viewBox="0 0 24 24" {...tracos} aria-hidden="true">
      <path d="M3 7h18v9H3zM3 11h18M8 7v4M16 7v4M2 20h20M7 18.5a1.5 1.5 0 1 0 0-.01M17 18.5a1.5 1.5 0 1 0 0-.01" />
    </svg>
  ),
  '/admin/locais': (
    <svg width="18" height="18" viewBox="0 0 24 24" {...tracos} aria-hidden="true">
      <path d="M12 16.5s-5-4.4-5-8.3a5 5 0 0 1 10 0c0 3.9-5 8.3-5 8.3z" />
      <circle cx="12" cy="8.2" r="1.8" />
      <path d="M4 20.5h16M7 19v3M12 19v3M17 19v3" />
    </svg>
  ),
  '/admin/usuarios': (
    <svg width="18" height="18" viewBox="0 0 24 24" {...tracos} aria-hidden="true">
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M17 11a3 3 0 1 0 0-6M18.5 14.7c1.6.7 2.7 2.2 3 4.3" />
    </svg>
  ),
  '/admin/manutencao': (
    <svg width="18" height="18" viewBox="0 0 24 24" {...tracos} aria-hidden="true">
      <path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3.6 17.2a1.6 1.6 0 0 0 2.3 2.3l5.7-5.7a4 4 0 0 0 5.2-5.4l-2.5 2.5-2.1-.4-.4-2.1z" />
    </svg>
  ),
  '/admin/manutencao/checklists': (
    <svg width="18" height="18" viewBox="0 0 24 24" {...tracos} aria-hidden="true">
      <path d="M9 4h6v3H9zM9 5H6v16h12V5h-3M9 12l2 2 4-4M9 18h6" />
    </svg>
  ),
  '/admin/lixeira': (
    <svg width="18" height="18" viewBox="0 0 24 24" {...tracos} aria-hidden="true">
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />
    </svg>
  ),
};


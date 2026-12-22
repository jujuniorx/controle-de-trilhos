import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { AdminShell } from '@/components/admin/AdminShell';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
  usePathname: () => '/admin/relatorios',
}));

describe('AdminShell', () => {
  afterEach(cleanup);

  it('as seções aparecem na barra de baixo, com o destino certo', () => {
    render(<AdminShell nome="Fulano de Tal">conteúdo</AdminShell>);
    expect(screen.getAllByRole('link', { name: 'Conferir' })[0]).toHaveAttribute('href', '/admin/pendencias');
    expect(screen.getAllByRole('link', { name: 'Configurações' })[0]).toHaveAttribute('href', '/admin/configuracoes');
    expect(screen.getByRole('link', { name: 'Relatório gerencial' })).toHaveAttribute('href', '/admin/usina/relatorio-gerencial');
    expect(screen.getAllByRole('link', { name: 'Relatórios' })[0]).toHaveAttribute('href', '/admin/relatorios');
    expect(screen.getAllByRole('link', { name: 'Informativo' })[0]).toHaveAttribute('href', '/admin/informativo');
    // Itens do protótipo sem página real — nunca devem aparecer como link.
    expect(screen.queryByRole('link', { name: 'Conferência' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Histórico' })).toBeNull();
  });

  it('mostra o nome do admin logado, o link de trocar senha e renderiza os filhos', () => {
    render(<AdminShell nome="Fulano de Tal">área de conteúdo</AdminShell>);
    expect(screen.getAllByText('Fulano de Tal').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Trocar minha senha' })).toHaveAttribute('href', '/admin/trocar-senha');
    expect(screen.getByText('área de conteúdo')).toBeTruthy();
  });
});

describe('AdminShell — menu para todo admin', () => {
  afterEach(cleanup);

  it('Usuários e Lixeira aparecem para qualquer admin; Auditoria e Pilhas não existem mais', () => {
    render(<AdminShell nome="Paula">x</AdminShell>);
    expect(screen.getAllByRole('link', { name: 'Usuários' })[0]).toHaveAttribute('href', '/admin/usuarios');
    expect(screen.getAllByRole('link', { name: 'Lixeira' })[0]).toHaveAttribute('href', '/admin/lixeira');
    expect(screen.queryByRole('link', { name: 'Auditoria' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Pilhas do pátio' })).toBeNull();
  });
});

describe('AdminShell — organização do menu', () => {
  afterEach(cleanup);

  it('Visão geral não aparece para ninguém', () => {
    render(<AdminShell nome="Paula">x</AdminShell>);
    expect(screen.queryByRole('link', { name: 'Visão geral' })).toBeNull();
  });

  it('mostra a trilha do topo com a seção atual', () => {
    render(<AdminShell nome="Paula">x</AdminShell>);
    const trilha = screen.getByRole('navigation', { name: 'Você está em' });
    expect(trilha.textContent).toContain('Relatórios');
  });
});

import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { AlternarTema } from '@/components/ui/AlternarTema';
import { TEMA_COOKIE, temaValido } from '@/lib/tema/tema';

describe('temaValido', () => {
  it('aceita só claro/escuro', () => {
    expect(temaValido('claro')).toBe('claro');
    expect(temaValido('escuro')).toBe('escuro');
    expect(temaValido('azul')).toBeUndefined();
    expect(temaValido(undefined)).toBeUndefined();
  });
});

describe('AlternarTema', () => {
  beforeEach(() => {
    delete document.documentElement.dataset.tema;
    document.cookie = `${TEMA_COOKIE}=; path=/; max-age=0`;
  });
  afterEach(cleanup);

  // o jsdom não tem matchMedia; aqui vale como "reduzir movimento" ligado (troca direta)
  window.matchMedia = ((q: string) => ({ matches: true, media: q })) as unknown as typeof window.matchMedia;
  const abrir = () => fireEvent.click(screen.getByRole('button', { expanded: false }));

  it('abre o menu com os dois temas e, ao escolher, grava cookie e data-tema', () => {
    render(<AlternarTema padrao="claro" />);
    abrir();
    expect(screen.getAllByRole('menuitemradio').map((o) => o.textContent)).toEqual(['Escuro', 'Claro']);
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Escuro' }));
    expect(document.documentElement.dataset.tema).toBe('escuro');
    expect(document.cookie).toContain(`${TEMA_COOKIE}=escuro`);
  });

  it('volta ao claro', () => {
    render(<AlternarTema padrao="claro" />);
    for (const nome of ['Escuro', 'Claro']) {
      abrir();
      fireEvent.click(screen.getByRole('menuitemradio', { name: nome }));
    }
    expect(document.documentElement.dataset.tema).toBe('claro');
    expect(document.cookie).toContain(`${TEMA_COOKIE}=claro`);
  });

  it('respeita o tema já escolhido (data-tema do servidor) acima do padrão da área', () => {
    document.documentElement.dataset.tema = 'claro';
    render(<AlternarTema padrao="escuro" />);
    abrir();
    expect(screen.getByRole('menuitemradio', { name: 'Claro' })).toHaveAttribute('aria-checked', 'true');
  });
});

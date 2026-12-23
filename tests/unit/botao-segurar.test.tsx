import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { BotaoSegurar } from '@/components/BotaoSegurar';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('BotaoSegurar', () => {
  it('parado mostra só Excluir; apertado pede para segurar', () => {
    vi.useFakeTimers();
    render(<BotaoSegurar onConfirmar={() => {}} />);
    const b = screen.getByRole('button');
    expect(b.textContent).toBe('Excluir');
    fireEvent.pointerDown(b, { button: 0 });
    expect(b.textContent).toBe('Segure para excluir');
    fireEvent.pointerUp(b);
    // Toque curto: a dica fica um instante e o botão volta.
    expect(b.textContent).toBe('Segure para excluir');
    act(() => vi.advanceTimersByTime(2000));
    expect(b.textContent).toBe('Excluir');
  });

  it('só apaga depois de segurar um segundo e meio', async () => {
    vi.useFakeTimers();
    const apagar = vi.fn();
    render(<BotaoSegurar onConfirmar={apagar} />);
    fireEvent.pointerDown(screen.getByRole('button'), { button: 0 });
    await act(() => vi.advanceTimersByTimeAsync(1400));
    expect(apagar).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(200));
    expect(apagar).toHaveBeenCalledTimes(1);
  });
});

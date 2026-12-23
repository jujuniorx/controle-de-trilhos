import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { BotaoExcluirMovimentacao } from '@/components/admin/BotaoExcluirMovimentacao';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock('@/app/admin/(protegido)/actions-excluir', () => ({ excluirMovimentacaoAction: vi.fn() }));
afterEach(cleanup);

describe('BotaoExcluirMovimentacao', () => {
  it('abre numa janela por cima, fora da linha, e diz o que falta para excluir', () => {
    const { container } = render(<BotaoExcluirMovimentacao id="m1" rotulo="NF 1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    const janela = screen.getByRole('dialog');
    expect(container.contains(janela)).toBe(false);
    expect(within(janela).getByText('Escreva o motivo (mínimo 10 letras) para liberar o Excluir.')).toBeTruthy();
    fireEvent.change(within(janela).getByRole('textbox'), { target: { value: 'lançado em duplicidade' } });
    expect(within(janela).queryByText(/para liberar o Excluir/)).toBeNull();
    expect(within(janela).getByTitle('Segure para confirmar')).toHaveProperty('disabled', false);
  });
});

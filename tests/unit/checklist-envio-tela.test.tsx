import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act, within } from '@testing-library/react';
import { BotaoSegurar } from '@/components/BotaoSegurar';
import { virarPoeira } from '@/lib/ui/poeira';
import ChecklistAdmin from '@/app/admin/(protegido)/manutencao/checklists/[id]/page';

vi.mock('@/lib/ui/poeira', () => ({ virarPoeira: vi.fn(async () => () => {}) }));
vi.mock('@/lib/services/requireAdmin', () => ({ requireAdmin: vi.fn() }));
vi.mock('@/app/admin/(protegido)/manutencao/actions', () => ({ apagarEnvioAction: vi.fn() }));
vi.mock('@/components/admin/BaixarImagemChecklist', () => ({ BaixarImagemChecklist: () => null }));
vi.mock('@/lib/services/manutencaoExtras', () => ({
  checklistPorId: vi.fn(async () => ({
    id: 'e1', checklistId: 'descarga', checklistNome: 'Checklist da descarga', trilheiro: 'E40', camada: null, problemas: 1,
    enviadoEm: new Date('2026-12-23T17:30:00Z'), enviadoPorNome: 'Junior', operadorLobster: null, operadorRumo: null, observacoes: null,
    respostas: [
      { perguntaId: 'a', texto: 'Roletes', grupo: 'TRILHEIRO', tipo: 'OK_PROBLEMA', valor: 'OK', detalhe: null },
      { perguntaId: 'b', texto: 'Comportas', grupo: 'TRILHEIRO', tipo: 'OK_PROBLEMA', valor: 'PROBLEMA', detalhe: 'Comporta 3 travando', defeitoId: 'd1' },
    ],
  })),
}));
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('excluir com alvo por seletor', () => {
  it('vira poeira o item apontado pelo seletor', async () => {
    vi.useFakeTimers();
    render(<><div data-envio="">item</div><BotaoSegurar onConfirmar={() => {}} alvo="[data-envio]" /></>);
    fireEvent.pointerDown(screen.getByRole('button'), { button: 0 });
    await act(() => vi.advanceTimersByTimeAsync(1600));
    expect(virarPoeira).toHaveBeenLastCalledWith(document.querySelector('[data-envio]'));
  });
});

describe('checklist enviado', () => {
  it('mostra os problemas primeiro, separados do que está certo, e deixa excluir', async () => {
    render(await ChecklistAdmin({ params: Promise.resolve({ id: 'e1' }) }));
    const problemas = screen.getByRole('region', { name: /Com problema/ });
    expect(within(problemas).getByText('Comportas')).toBeTruthy();
    expect(within(problemas).getByText('Comporta 3 travando')).toBeTruthy();
    const certas = screen.getByRole('region', { name: /Tudo certo/ });
    expect(within(certas).getByText('Roletes')).toBeTruthy();
    expect(problemas.compareDocumentPosition(certas) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole('button', { name: /Excluir/ })).toBeTruthy();
  });
});

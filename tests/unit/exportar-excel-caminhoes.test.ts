import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import { gerarExcelCaminhoes } from '@/lib/services/exportarExcelCaminhoes';
import type { RelatorioSetor } from '@/lib/services/relatorioSetor';

const relatorio: RelatorioSetor = {
  slug: 'caminhoes',
  titulo: 'Caminhões de solda',
  periodo: { ano: 2026, mes: 11, ate: null, inicio: '2026-11-01', fim: '2026-11-30', parcial: false, rotulo: 'Novembro de 2026' },
  colunas: [
    { rotulo: 'Produção total', casas: 0, unidade: 'und' },
    { rotulo: 'CW01', casas: 0, unidade: 'und' },
    { rotulo: 'Perdas total', casas: 0, unidade: 'und' },
  ],
  totais: [30, 30, 2],
  linhas: [
    { chave: '01', rotulo: '01/11', valores: [10, 10, 0] },
    { chave: '02', rotulo: '02/11', valores: [20, 20, 2] },
  ],
  empilhar: [],
  ultimoLancamento: '2026-11-02',
};

async function ler(buffer: ExcelJS.Buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as ArrayBuffer);
  return wb;
}

describe('gerarExcelCaminhoes', () => {
  const lanc = [
    { data: new Date(Date.UTC(2026, 10, 2)), caminhao: 'CW01', local: null, producaoDiaria: 20, perdaDiaria: 2, observacao: 'Solda reprovada' },
    { data: new Date(Date.UTC(2026, 10, 1)), caminhao: 'CW01', local: 'ZRO', producaoDiaria: 10, perdaDiaria: null, observacao: null },
    { data: new Date(Date.UTC(2026, 10, 3)), caminhao: 'CW01', local: null, producaoDiaria: null, perdaDiaria: null, observacao: null },
    { data: new Date(Date.UTC(2026, 10, 1)), caminhao: 'CW02', local: 'Pátio', producaoDiaria: null, perdaDiaria: null, observacao: 'Faixa negada' },
  ];

  it('cria o Resumo e uma aba por caminhão', async () => {
    const wb = await ler(await gerarExcelCaminhoes(relatorio, lanc));
    expect(wb.worksheets.map((s) => s.name)).toEqual(['Resumo', 'CW01', 'CW02']);
  });

  it('resumo traz as linhas do relatório e o total do período', async () => {
    const ws = (await ler(await gerarExcelCaminhoes(relatorio, []))).getWorksheet('Resumo')!;
    expect(ws.getRow(3).values).toEqual([undefined, 'Dia', 'Produção total', 'CW01', 'Perdas total']);
    expect(ws.getRow(4).values).toEqual([undefined, '01/11', 10, 10, 0]);
    expect(ws.getRow(6).values).toEqual([undefined, 'Total', 30, 30, 2]);
  });

  it('aba do caminhão não tem macros, pula dias vazios, ordena por data e totaliza', async () => {
    const ws = (await ler(await gerarExcelCaminhoes(relatorio, lanc))).getWorksheet('CW01')!;
    expect(ws.getRow(1).values).toEqual([undefined, 'Data', 'Dia', 'Local', 'Produção', 'Perda', 'Observação']);
    expect(ws.rowCount).toBe(4);
    expect(ws.getCell('C2').value).toBe('ZRO');
    expect(ws.getCell('F3').value).toBe('Solda reprovada');
    expect(ws.getCell('A4').value).toBe('Total');
    expect((ws.getCell('D4').value as { result: number }).result).toBe(30);
  });
});

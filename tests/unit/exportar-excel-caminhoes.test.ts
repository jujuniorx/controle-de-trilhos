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
  it('cria as abas Resumo e Lançamentos', async () => {
    const wb = await ler(await gerarExcelCaminhoes(relatorio, []));
    expect(wb.worksheets.map((s) => s.name)).toEqual(['Resumo', 'Lançamentos']);
  });

  it('resumo traz as linhas do relatório e o total do período', async () => {
    const ws = (await ler(await gerarExcelCaminhoes(relatorio, []))).getWorksheet('Resumo')!;
    expect(ws.getRow(3).values).toEqual([undefined, 'Dia', 'Produção total', 'CW01', 'Perdas total']);
    expect(ws.getRow(4).values).toEqual([undefined, '01/11', 10, 10, 0]);
    expect(ws.getRow(6).values).toEqual([undefined, 'Total', 30, 30, 2]);
  });

  it('lançamentos saem em ordem de data e caminhão, com observação', async () => {
    const lanc = [
      { data: new Date(Date.UTC(2026, 10, 2)), caminhao: 'CW01', local: null, producaoDiaria: 20, inicioMacro1: '07:00', terminoMacro9: '16:00', perdaDiaria: 2, observacao: 'Solda reprovada' },
      { data: new Date(Date.UTC(2026, 10, 1)), caminhao: 'CW02', local: 'Pátio', producaoDiaria: null, inicioMacro1: null, terminoMacro9: null, perdaDiaria: null, observacao: null },
    ];
    const ws = (await ler(await gerarExcelCaminhoes(relatorio, lanc))).getWorksheet('Lançamentos')!;
    expect(ws.rowCount).toBe(3);
    expect(ws.getCell('B2').value).toBe('CW02');
    expect(ws.getCell('D2').value).toBeNull();
    expect(ws.getCell('B3').value).toBe('CW01');
    expect(ws.getCell('H3').value).toBe('Solda reprovada');
  });
});

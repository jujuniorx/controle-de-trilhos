import ExcelJS from 'exceljs';
import type { RelatorioSetor } from '@/lib/services/relatorioSetor';

/** Um lançamento do caminhão de solda num dia (uma linha da aba do caminhão). */
export interface LancamentoCaminhao {
  data: Date;
  caminhao: string;
  local: string | null;
  producaoDiaria: number | null;
  perdaDiaria: number | null;
  observacao: string | null;
}

const AZUL = 'FF2F5597';
const FONTE = 'Calibri';

function cabecalho(sheet: ExcelJS.Worksheet, linha: number) {
  const row = sheet.getRow(linha);
  row.font = { name: FONTE, size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
  row.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  row.height = 32;
  row.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: AZUL } };
    cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
  });
}

function bordas(sheet: ExcelJS.Worksheet, deLinha: number) {
  sheet.eachRow((row, n) => {
    if (n < deLinha) return;
    row.eachCell((cell) => {
      cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
    });
  });
}

/** Aba 1: a tabela do relatório (dias do mês ou meses do ano) e o total do período, como na imagem. */
function montarResumo(sheet: ExcelJS.Worksheet, r: RelatorioSetor) {
  sheet.getCell('A1').value = `${r.titulo} · ${r.periodo.rotulo}`;
  sheet.getCell('A1').font = { name: FONTE, size: 13, bold: true };

  const titulos = [r.periodo.mes ? 'Dia' : 'Mês', ...r.colunas.map((c) => c.rotulo)];
  sheet.getRow(3).values = titulos;
  cabecalho(sheet, 3);

  for (const l of r.linhas) {
    const row = sheet.addRow([l.rotulo, ...l.valores]);
    r.colunas.forEach((c, i) => {
      row.getCell(i + 2).numFmt = c.casas > 0 ? `#,##0.${'0'.repeat(c.casas)}` : '#,##0';
    });
  }
  const total = sheet.addRow(['Total', ...r.totais]);
  total.font = { name: FONTE, size: 11, bold: true };
  total.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E2F3' } };
  });
  r.colunas.forEach((c, i) => {
    total.getCell(i + 2).numFmt = c.casas > 0 ? `#,##0.${'0'.repeat(c.casas)}` : '#,##0';
  });

  sheet.columns.forEach((col, i) => {
    col.width = i === 0 ? 12 : 16;
  });
  sheet.views = [{ state: 'frozen', ySplit: 3 }];
  bordas(sheet, 3);
}

const BORDA = { style: 'thin' as const, color: { argb: 'FFBFBFBF' } };

function temConteudo(l: LancamentoCaminhao): boolean {
  return l.producaoDiaria != null || l.perdaDiaria != null || !!l.local?.trim() || !!l.observacao?.trim();
}

/** Uma aba por caminhão: só os dias com lançamento, em ordem de data, com o total no fim. */
function montarCaminhao(sheet: ExcelJS.Worksheet, lancamentos: LancamentoCaminhao[]) {
  sheet.getRow(1).values = ['Data', 'Dia', 'Local', 'Produção', 'Perda', 'Observação'];
  cabecalho(sheet, 1);

  const dias = lancamentos.filter(temConteudo).sort((a, b) => a.data.getTime() - b.data.getTime());
  for (const l of dias) {
    const dia = l.data.toLocaleDateString('pt-BR', { weekday: 'short', timeZone: 'UTC' }).replace('.', '');
    sheet.addRow([l.data, dia, l.local?.trim() ?? '', l.producaoDiaria, l.perdaDiaria, l.observacao?.trim() ?? '']);
  }

  const ultima = dias.length + 1;
  const total = sheet.addRow(['Total', '', '', null, null, '']);
  if (dias.length > 0) {
    total.getCell(4).value = { formula: `SUM(D2:D${ultima})`, result: dias.reduce((t, l) => t + (l.producaoDiaria ?? 0), 0) };
    total.getCell(5).value = { formula: `SUM(E2:E${ultima})`, result: dias.reduce((t, l) => t + (l.perdaDiaria ?? 0), 0) };
  }

  sheet.eachRow((row, n) => {
    if (n === 1) return;
    const ehTotal = n === ultima + 1;
    row.eachCell({ includeEmpty: true }, (cell, c) => {
      cell.font = { name: FONTE, size: 11, bold: ehTotal };
      cell.border = { top: BORDA, left: BORDA, bottom: BORDA, right: BORDA };
      cell.alignment = { vertical: 'middle', horizontal: c === 6 || c === 3 ? 'left' : 'center', wrapText: c === 6 };
      if (ehTotal) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E2F3' } };
    });
    row.getCell(1).numFmt = 'dd/mm/yyyy';
    row.getCell(4).numFmt = '#,##0';
    row.getCell(5).numFmt = '#,##0';
  });

  [12, 8, 16, 11, 9, 80].forEach((w, i) => {
    sheet.getColumn(i + 1).width = w;
  });
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: Math.max(ultima, 2), column: 6 } };
}

export async function gerarExcelCaminhoes(r: RelatorioSetor, lancamentos: LancamentoCaminhao[]): Promise<ExcelJS.Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Controle de Trilhos';
  workbook.created = new Date();

  montarResumo(workbook.addWorksheet('Resumo'), r);
  const nomes = [...new Set(lancamentos.map((l) => l.caminhao))].sort();
  for (const nome of nomes) {
    montarCaminhao(workbook.addWorksheet(nome), lancamentos.filter((l) => l.caminhao === nome));
  }


  return workbook.xlsx.writeBuffer();
}

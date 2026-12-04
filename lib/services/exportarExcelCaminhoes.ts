import ExcelJS from 'exceljs';
import type { RelatorioSetor } from '@/lib/services/relatorioSetor';

/** Um lançamento do caminhão de solda num dia (uma linha da aba "Lançamentos"). */
export interface LancamentoCaminhao {
  data: Date;
  caminhao: string;
  local: string | null;
  producaoDiaria: number | null;
  inicioMacro1: string | null;
  terminoMacro9: string | null;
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

/** Aba 2: uma linha por caminhão e dia, com macros, perda e a observação digitada no sistema. */
function montarLancamentos(sheet: ExcelJS.Worksheet, lancamentos: LancamentoCaminhao[]) {
  sheet.getRow(1).values = ['Data', 'Caminhão', 'Local', 'Produção', 'Início macro 1', 'Término macro 9', 'Perda', 'Observação'];
  cabecalho(sheet, 1);

  const ordenados = [...lancamentos].sort((a, b) => a.data.getTime() - b.data.getTime() || a.caminhao.localeCompare(b.caminhao));
  for (const l of ordenados) {
    const row = sheet.addRow([
      l.data,
      l.caminhao,
      l.local ?? '',
      l.producaoDiaria,
      l.inicioMacro1 ?? '',
      l.terminoMacro9 ?? '',
      l.perdaDiaria,
      l.observacao ?? '',
    ]);
    row.getCell(1).numFmt = 'dd/mm/yyyy';
    row.getCell(1).alignment = { horizontal: 'center' };
    row.getCell(8).alignment = { wrapText: true, vertical: 'top' };
  }

  const larguras = [13, 11, 18, 11, 15, 16, 9, 48];
  larguras.forEach((w, i) => {
    sheet.getColumn(i + 1).width = w;
  });
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 8 } };
  bordas(sheet, 1);
}

export async function gerarExcelCaminhoes(r: RelatorioSetor, lancamentos: LancamentoCaminhao[]): Promise<ExcelJS.Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Controle de Trilhos';
  workbook.created = new Date();

  montarResumo(workbook.addWorksheet('Resumo'), r);
  montarLancamentos(workbook.addWorksheet('Lançamentos'), lancamentos);

  workbook.eachSheet((sheet) => {
    sheet.eachRow((row) => {
      row.font = { ...row.font, name: FONTE, size: row.font?.size ?? 11 };
    });
  });

  return workbook.xlsx.writeBuffer();
}

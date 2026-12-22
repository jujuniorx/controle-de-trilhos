import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import { gerarRelatorioExcel } from '@/lib/services/exportarExcel';
import type { MovimentacaoRelatorio } from '@/lib/services/relatorio';

type GrupoTeste = {
  perfil: string;
  tipoMaterial: 'NOVO' | 'REEMPREGO' | 'SUCATA';
  classificacao?: 'G1' | 'G2' | 'G3' | null;
  tampao?: boolean;
  fabricante?: string | null;
  metros: number;
  pecas?: number;
  pesoCalculado?: number | null;
  pesoInformado?: number | null;
  medicoes?: { quantidade: number; metros: number; classificacaoSC?: 'SC1' | 'SC2' | 'SC3' | null }[];
};

function grupo(g: GrupoTeste) {
  return {
    perfil: g.perfil,
    tipoMaterial: g.tipoMaterial,
    classificacao: g.classificacao ?? null,
    tampao: g.tampao ?? false,
    fabricante: g.fabricante ?? null,
    metrosTotal: g.metros,
    pesoCalculado: g.pesoCalculado ?? null,
    pesoInformado: g.pesoInformado ?? null,
    medicoes: g.medicoes ?? [{ quantidade: g.pecas ?? 1, metros: g.metros, classificacaoSC: null }],
  };
}

function movimentacao(tipo: 'RECEBIMENTO' | 'REMETIDO', nf: string, grupos: GrupoTeste[], extra: Record<string, unknown> = {}) {
  return {
    tipo,
    tipoDocumento: 'NF',
    numeroDocumento: nf,
    tipoTransporte: 'CAMINHAO',
    dataMovimentacao: new Date(Date.UTC(2026, 8, 1)), // 01/09/2026
    placaCavalo: 'CAV1A23',
    placaCarreta: 'JDO7C06',
    placaCarreta2: null,
    origem: 'são carlos',
    destino: 'rumo - praia grande',
    transportadora: null,
    reservaPedido: '2100282834',
    remetidoDetalhe: tipo === 'REMETIDO' ? { tipoRemetido: 'TRANS' } : null,
    grupos: grupos.map(grupo),
    ...extra,
  } as unknown as MovimentacaoRelatorio;
}

/** Valor da célula; quando ela tem fórmula, o resultado que ela mostra. */
function valor(linha: ExcelJS.Row, coluna: number): unknown {
  const v = linha.getCell(coluna).value as unknown;
  return v !== null && typeof v === 'object' && 'result' in v ? (v as { result: unknown }).result : v;
}

async function lerAba(movs: MovimentacaoRelatorio[], aba: 'Recebidos' | 'Remetidos') {
  const buffer = await gerarRelatorioExcel(movs);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as Parameters<typeof workbook.xlsx.load>[0]);
  const sheet = workbook.getWorksheet(aba)!;
  // a planilha tem faixas coloridas e títulos antes dos dados: começa depois da linha que tem "Perfil"
  const todas = sheet.getRows(1, sheet.rowCount) ?? [];
  const titulo = todas.findIndex((l) => (l.values as unknown[]).some((v) => v === 'Perfil' || v === 'Descrição do perfil'));
  const linhas = todas.slice(titulo + 1, -1); // a última é a linha de totais
  return { sheet, linhas };
}

describe('Excel — aba Recebidos: uma linha por trilho dentro de cada nota', () => {
  it('junta reemprego e sucata do MESMO perfil na mesma linha; perfil diferente fica em outra linha', async () => {
    const mov = movimentacao('RECEBIMENTO', '343207-1', [
      { perfil: 'TR60', tipoMaterial: 'NOVO', fabricante: 'Pangang', metros: 100, pecas: 8, pesoCalculado: 6 },
      { perfil: 'TR55', tipoMaterial: 'REEMPREGO', classificacao: 'G1', metros: 12, pecas: 1, pesoCalculado: 0.66 },
      {
        perfil: 'TR55',
        tipoMaterial: 'SUCATA',
        metros: 494.2,
        medicoes: [
          { quantidade: 40, metros: 454.7, classificacaoSC: 'SC1' },
          { quantidade: 3, metros: 33.9, classificacaoSC: 'SC2' },
          { quantidade: 1, metros: 5.6, classificacaoSC: 'SC3' },
        ],
        pesoCalculado: 27.18,
      },
    ]);

    const { linhas } = await lerAba([mov], 'Recebidos');
    expect(linhas).toHaveLength(2);

    // TR-55 vem antes de TR-60 (ordem crescente de perfil)
    const [tr55, tr60] = linhas;
    expect(valor(tr55, 10)).toBe('TRILHOS TR-55');
    expect(valor(tr55, 11)).toBe('-'); // sem material NOVO → "-"
    expect(valor(tr55, 12)).toBe(45); // peças: 1 + 40 + 3 + 1
    expect(valor(tr55, 13)).toBe(0.66); // peso: só o que não é sucata
    expect(valor(tr55, 14)).toBe(12); // G1
    expect(valor(tr55, 17)).toBe(12); // Total reemprego
    expect(valor(tr55, 18)).toBe(454.7); // SC-1
    expect(valor(tr55, 19)).toBe(33.9); // SC-2 - L
    expect(valor(tr55, 20)).toBe(5.6); // SC-3
    expect(valor(tr55, 22)).toBe(494.2); // Total sucata
    expect(valor(tr55, 23)).toBe(0); // Novo
    expect(valor(tr55, 24)).toBe(506.2); // soma de metros do veículo

    expect(valor(tr60, 10)).toBe('TRILHOS TR-60');
    expect(valor(tr60, 11)).toBe('PANGANG');
    expect(valor(tr60, 24)).toBe(100);
  });

  it('dois grupos de reemprego do mesmo perfil (G1 e G2) viram uma linha só, cada um na sua coluna', async () => {
    const mov = movimentacao('RECEBIMENTO', '343208-1', [
      { perfil: 'TR68', tipoMaterial: 'REEMPREGO', classificacao: 'G1', metros: 12, pecas: 1 },
      { perfil: 'TR68', tipoMaterial: 'REEMPREGO', classificacao: 'G2', metros: 24, pecas: 2 },
    ]);

    const { linhas } = await lerAba([mov], 'Recebidos');
    expect(linhas).toHaveLength(1);
    expect(valor(linhas[0], 14)).toBe(12); // G1
    expect(valor(linhas[0], 15)).toBe(24); // G2
    expect(valor(linhas[0], 16)).toBe(0); // G3
    expect(valor(linhas[0], 17)).toBe(36); // Total reemprego
  });

  it('formato como na planilha: placa única, vagões "-", dia/mês com zero à esquerda', async () => {
    const mov = movimentacao('RECEBIMENTO', '343209-1', [{ perfil: 'TR57', tipoMaterial: 'REEMPREGO', classificacao: 'G1', metros: 10 }]);
    const { linhas } = await lerAba([mov], 'Recebidos');

    expect(valor(linhas[0], 7)).toBe('JDO7C06'); // só a carreta, sem "(cavalo)"
    expect(valor(linhas[0], 8)).toBe('-'); // Qtd. de vagões
    expect(valor(linhas[0], 9)).toBe('SÃO CARLOS');
    expect(linhas[0].getCell(1).numFmt).toBe('00'); // Dia: 01
    expect(linhas[0].getCell(2).numFmt).toBe('00'); // Mês: 09
    expect(valor(linhas[0], 1)).toBe(1);
    expect(valor(linhas[0], 2)).toBe(9);
  });
});

describe('Excel — aba Remetidos: uma linha por trilho e tipo de material', () => {
  it('usa as colunas da planilha: perfil "TRILHOS TR-xx", material, marca N/A, tipo de remetido', async () => {
    const mov = movimentacao('REMETIDO', '325005-1', [
      { perfil: 'TR57', tipoMaterial: 'REEMPREGO', classificacao: 'G1', tampao: true, metros: 551.34, pecas: 48, pesoCalculado: 31.426 },
    ]);

    const { linhas } = await lerAba([mov], 'Remetidos');
    expect(linhas).toHaveLength(1);
    const l = linhas[0];
    expect(valor(l, 6)).toBe('2100282834'); // Reserva/Pedido
    expect(valor(l, 8)).toBe('JDO7C06'); // Placa
    expect(valor(l, 9)).toBe('RUMO - PRAIA GRANDE'); // Destino
    expect(valor(l, 10)).toBe('TRILHOS TR-57'); // Perfil
    expect(valor(l, 11)).toBe('REEMPREGO G1'); // Tipo de material: a classificação, como na planilha da Paula
    expect(valor(l, 12)).toBe('N/A'); // Marca
    expect(valor(l, 13)).toBe('TRANS'); // Tipo de remetido
    expect(valor(l, 14)).toBe(48); // Peças
    expect(valor(l, 15)).toBe(551.34); // Metros
    expect(valor(l, 16)).toBe(31.426); // Toneladas
    expect(valor(l, 17)).toBe(''); // Baixa — Reserva (manual)
    expect(valor(l, 18)).toBe(''); // Depósito destino (manual)
    expect(valor(l, 19)).toBe(''); // Considerar real meta (manual)
  });

  it('mesmo trilho com materiais diferentes fica em linhas separadas; grupos iguais do mesmo trilho viram uma linha só', async () => {
    const mov = movimentacao('REMETIDO', '325095-1', [
      { perfil: 'TR60', tipoMaterial: 'REEMPREGO', classificacao: 'G1', metros: 100, pecas: 10, pesoCalculado: 6 },
      { perfil: 'TR60', tipoMaterial: 'REEMPREGO', classificacao: 'G1', metros: 50, pecas: 5, pesoCalculado: 3 },
      { perfil: 'TR60', tipoMaterial: 'NOVO', fabricante: 'Pangang', metros: 30, pecas: 3, pesoInformado: 1.8 },
      { perfil: 'TR68', tipoMaterial: 'SUCATA', metros: 20, pecas: 2, pesoCalculado: 1.36 },
    ]);

    const { linhas } = await lerAba([mov], 'Remetidos');
    expect(linhas).toHaveLength(3);

    const [novo60, reemprego60, sucata68] = linhas;
    expect(valor(novo60, 11)).toBe('NOVO');
    expect(valor(novo60, 12)).toBe('PANGANG');
    expect(valor(novo60, 16)).toBe(1.8); // peso da NF quando informado

    expect(valor(reemprego60, 10)).toBe('TRILHOS TR-60');
    expect(valor(reemprego60, 11)).toBe('REEMPREGO G1');
    expect(valor(reemprego60, 14)).toBe(15); // 10 + 5
    expect(valor(reemprego60, 15)).toBe(150); // 100 + 50
    expect(valor(reemprego60, 16)).toBe(9); // 6 + 3

    expect(valor(sucata68, 10)).toBe('TRILHOS TR-68');
    expect(valor(sucata68, 11)).toBe('SUCATA');
  });

  it('pré-cadastro aguardando chegada (sem grupos) gera uma linha com os campos de material em branco', async () => {
    const mov = movimentacao('REMETIDO', '484-1', [], { dataMovimentacao: null });
    const { linhas } = await lerAba([mov], 'Remetidos');
    expect(linhas).toHaveLength(1);
    expect(valor(linhas[0], 10)).toBe(''); // Perfil
    expect(valor(linhas[0], 13)).toBe('TRANS'); // Tipo de remetido, já conhecido
    expect(valor(linhas[0], 15)).toBeNull(); // Metros
  });

  it('Diversos (TOCO): perfil "TOCO", sucata, Peças e Metros com "-"; Toneladas "-" até o Administrativo pesar', async () => {
    const mov = movimentacao('REMETIDO', '347212-1', [
      { perfil: 'TOCO', tipoMaterial: 'SUCATA', metros: 0, medicoes: [] },
    ]);
    const { linhas } = await lerAba([mov], 'Remetidos');
    expect(linhas).toHaveLength(1);
    const l = linhas[0];
    expect(valor(l, 10)).toBe('TOCO'); // Perfil
    expect(valor(l, 11)).toBe('SUCATA'); // Tipo de material
    expect(valor(l, 12)).toBe('N/A'); // Marca
    expect(valor(l, 13)).toBe('TRANS'); // Tipo de remetido
    expect(valor(l, 14)).toBe('-'); // Peças
    expect(valor(l, 15)).toBe('-'); // Metros
    expect(valor(l, 16)).toBe('-'); // Toneladas (ainda sem pesagem)
  });

  it('Diversos (TOCO) com o peso da pesagem informado mostra as toneladas e continua com "-" em Peças e Metros', async () => {
    const mov = movimentacao('REMETIDO', '347212-1', [
      { perfil: 'TOCO', tipoMaterial: 'SUCATA', metros: 0, medicoes: [], pesoInformado: 28.7 },
    ]);
    const { linhas } = await lerAba([mov], 'Remetidos');
    expect(valor(linhas[0], 14)).toBe('-');
    expect(valor(linhas[0], 15)).toBe('-');
    expect(valor(linhas[0], 16)).toBe(28.7);
  });

  it('Diversos (TOCO) fica depois dos perfis TR na mesma nota', async () => {
    const mov = movimentacao('REMETIDO', '1-1', [
      { perfil: 'TOCO', tipoMaterial: 'SUCATA', metros: 0, medicoes: [] },
      { perfil: 'TR68', tipoMaterial: 'SUCATA', metros: 20, pecas: 2, pesoCalculado: 1.36 },
    ]);
    const { linhas } = await lerAba([mov], 'Remetidos');
    expect(linhas.map((l) => valor(l, 10))).toEqual(['TRILHOS TR-68', 'TOCO']);
  });
});

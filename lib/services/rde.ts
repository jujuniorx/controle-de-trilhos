import { prisma } from '@/lib/db';
import { ENVIO_DO_SISTEMA_DESDE, PRIMEIRO_RDE, curva, estoqueContabil, estoqueNovo, estoqueReemprego, indicador, toneladasDeEnvio, type DiaSerie, type Rde } from '@/lib/domain/rde';
import { ehFeriadoNacional } from '@/lib/domain/lerMotivo';
import { fatorPerfil, saldosAte } from '@/lib/estoque/trilhos';
import { montarEstoqueTrilhos } from '@/lib/services/estoqueTrilhos';
import { estaleiroPorDia } from '@/lib/services/relatorioEstaleiro';
import { geracaoPorDia } from '@/lib/services/relatorioGeracao';
import { conjuntoFeriados, ehDiaUtil, somarDias } from '@/lib/usina/diasUteis';

const iso = (d: Date) => d.toISOString().slice(0, 10);
const dataBanco = (s: string) => new Date(`${s}T00:00:00.000Z`);

/** Toneladas enviadas em cada dia do ano: planilha até novembro de 2026, remetidos conferidos do sistema depois. */
async function envioPorDia(ano: number, ate: string): Promise<{ dias: DiaSerie[]; aConferir: number }> {
  const inicio = `${ano}-01-01`;
  const deSistema = inicio > ENVIO_DO_SISTEMA_DESDE ? inicio : ENVIO_DO_SISTEMA_DESDE;
  const faixa = { gte: dataBanco(deSistema), lte: new Date(`${ate}T23:59:59Z`) };
  const [historico, movs, aConferir] = await Promise.all([
    prisma.envioTrilhoHistorico.findMany({ where: { data: { gte: dataBanco(inicio), lte: dataBanco(ate), lt: dataBanco(ENVIO_DO_SISTEMA_DESDE) } } }),
    prisma.movimentacao.findMany({
      where: { tipo: 'REMETIDO', status: 'CONFERIDO', dataMovimentacao: faixa },
      select: { dataMovimentacao: true, tipoTransporte: true, grupos: { select: { tipoMaterial: true, perfil: true, metrosTotal: true, pesoInformado: true, pesoCalculado: true } } },
    }),
    prisma.movimentacao.count({ where: { status: 'PENDENTE_CONFERENCIA', dataMovimentacao: { gte: dataBanco(PRIMEIRO_RDE), lte: faixa.lte } } }),
  ]);
  const mapa = new Map<string, number>(historico.map((h) => [iso(h.data), Number(h.toneladas)]));
  for (const m of movs) {
    if (!m.dataMovimentacao) continue;
    const grupos = m.grupos.map((g) => ({
      tipoMaterial: g.tipoMaterial as string,
      metros: Number(g.metrosTotal),
      toneladas: Number(g.pesoInformado ?? 0) || Number(g.pesoCalculado ?? 0) || Number(g.metrosTotal) * fatorPerfil(g.perfil),
    }));
    const d = iso(m.dataMovimentacao);
    mapa.set(d, (mapa.get(d) ?? 0) + toneladasDeEnvio(m.tipoTransporte, grupos));
  }
  const dias: DiaSerie[] = [];
  for (let d = inicio; d <= `${ano}-12-31`; d = somarDias(d, 1)) dias.push({ data: d, real: mapa.get(d) ?? 0, meta: 0 });
  return { dias, aConferir };
}

function diasUteis(inicio: string, fim: string): number {
  const feriados = conjuntoFeriados();
  let n = 0;
  for (let d = inicio; d <= fim; d = somarDias(d, 1)) if (ehDiaUtil(d, feriados) && !ehFeriadoNacional(d)) n++;
  return n;
}

export interface RdeDoDia {
  rde: Rde;
  /** Movimentações até o dia que ainda não foram conferidas e por isso ficam fora do envio e do estoque. */
  aConferir: number;
  temSaldoInicial: boolean;
}

/** RDE do dia `ate` (D-1): produção acumulada no ano e estoque no fechamento do dia. */
export async function montarRde(ate: string): Promise<RdeDoDia> {
  const ano = Number(ate.slice(0, 4));
  const [soldas, geracao, envio, estoque] = await Promise.all([estaleiroPorDia(ano), geracaoPorDia(ano, ate), envioPorDia(ano, ate), montarEstoqueTrilhos()]);
  const saldos = saldosAte(estoque.lancamentos, ate);
  const uteis = { ate: diasUteis(`${ano}-01-01`, ate), ano: diasUteis(`${ano}-01-01`, `${ano}-12-31`) };
  return {
    rde: {
      ate,
      indicadores: [
        indicador('Soldas', 'und', soldas, ate, uteis),
        indicador('Geração', 'm', geracao, ate, uteis),
        indicador('Envio de trilho', 't', envio.dias, ate, uteis),
      ],
      curvas: [curva('Soldas da usina', 'und', soldas, ate), curva('Geração de trilho', 'm', geracao, ate)],
      novo: estoqueNovo(saldos),
      contabil: estoqueContabil(estoque.sap),
      contabilEm: estoque.sapAtualizadoEm?.slice(0, 10) ?? null,
      reemprego: estoqueReemprego(saldos),
    },
    aConferir: envio.aConferir,
    temSaldoInicial: estoque.temSaldoInicial,
  };
}

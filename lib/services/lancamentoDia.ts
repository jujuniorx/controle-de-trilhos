import { prisma } from '@/lib/db';
import { CAMINHOES_ATIVOS, COMPOSICOES } from '@/lib/services/usina';
import { somarDias } from '@/lib/usina/diasUteis';

const dataBanco = (iso: string) => new Date(`${iso}T00:00:00Z`);
const inicioDoMes = (iso: string) => `${iso.slice(0, 8)}01`;
const s = (v: unknown) => (v === null || v === undefined ? null : String(v));

/**
 * O que a tela de lançamento do dia precisa de cada setor: o valor do dia, o do dia anterior ("Repetir ontem"),
 * se o item já foi lançado e o acumulado do mês até o dia.
 */
export async function lancamentoDoDia(data: string) {
  const ontem = somarDias(data, -1);
  const mes = { gte: dataBanco(inicioDoMes(data)), lte: dataBanco(data) };
  const dois = { in: [dataBanco(ontem), dataBanco(data)] };
  const [caminhoes, mesCaminhoes, serra, mesSerra, estaleiro, mesEstaleiro, obsEstaleiro] = await Promise.all([
    prisma.caminhaoSoldaDia.findMany({ where: { data: dois } }),
    prisma.caminhaoSoldaDia.groupBy({ by: ['caminhao'], where: { data: mes }, _sum: { producaoDiaria: true, perdaDiaria: true } }),
    prisma.composicaoDia.findMany({ where: { data: dois } }),
    prisma.composicaoDia.groupBy({ by: ['ativo'], where: { data: mes }, _sum: { barras: true } }),
    prisma.estaleiroDia.findMany({ where: { data: dois } }),
    prisma.estaleiroDia.aggregate({ where: { data: mes }, _sum: { soldas: true, cortes: true } }),
    prisma.observacaoSetorDia.findMany({ where: { data: dois, setor: 'estaleiro' } }),
  ]);
  const doDia = <T extends { data: Date }>(lista: T[], dia: string, f: (x: T) => boolean = () => true) => lista.find((x) => x.data.toISOString().slice(0, 10) === dia && f(x)) ?? null;

  return {
    caminhoes: CAMINHOES_ATIVOS.map((c) => {
      const hoje = doDia(caminhoes, data, (x) => x.caminhao === c);
      const ant = doDia(caminhoes, ontem, (x) => x.caminhao === c);
      const m = mesCaminhoes.find((x) => x.caminhao === c)?._sum;
      const campos = (r: typeof hoje) => ({
        producao: s(r?.producaoDiaria),
        perda: s(r?.perdaDiaria),
        local: r?.local ?? null,
        sub: r?.sub ?? null,
        inicio: r?.inicioMacro1 ?? null,
        termino: r?.terminoMacro9 ?? null,
        observacao: r?.observacao ?? null,
      });
      const v = campos(hoje);
      return {
        caminhao: c,
        hoje: v,
        ontem: campos(ant),
        lancado: Object.values(v).some((x) => x !== null && x !== ''),
        mes: { soldas: m?.producaoDiaria ?? 0, reprovadas: m?.perdaDiaria ?? 0 },
      };
    }),
    serra: COMPOSICOES.map((a) => {
      const hoje = doDia(serra, data, (x) => x.ativo === a);
      const ant = doDia(serra, ontem, (x) => x.ativo === a);
      const campos = (r: typeof hoje) => ({ barras: s(r?.barras), jacares: s(r?.jacares), observacao: r?.observacao ?? null });
      const v = campos(hoje);
      return { ativo: a, hoje: v, ontem: campos(ant), lancado: Object.values(v).some((x) => x !== null && x !== ''), mes: { barras: mesSerra.find((x) => x.ativo === a)?._sum.barras ?? 0 } };
    }),
    estaleiro: (() => {
      const hoje = doDia(estaleiro, data);
      const ant = doDia(estaleiro, ontem);
      const obsHoje = doDia(obsEstaleiro, data)?.texto ?? null;
      const obsOntem = doDia(obsEstaleiro, ontem)?.texto ?? null;
      const v = { soldas: s(hoje?.soldas), cortes: s(hoje?.cortes), observacao: obsHoje };
      return {
        hoje: v,
        ontem: { soldas: s(ant?.soldas), cortes: s(ant?.cortes), observacao: obsOntem },
        lancado: Object.values(v).some((x) => x !== null && x !== ''),
        mes: { soldas: mesEstaleiro._sum.soldas ?? 0, cortes: mesEstaleiro._sum.cortes ?? 0 },
      };
    })(),
  };
}

export type LancamentoDoDia = Awaited<ReturnType<typeof lancamentoDoDia>>;

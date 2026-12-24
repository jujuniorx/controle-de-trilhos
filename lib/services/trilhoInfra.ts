import { prisma } from '@/lib/db';
import { guardarNaLixeira } from '@/lib/services/descarte';
import { parametros } from '@/lib/services/configuracao';
import { lancamentosDaGeracao, metrosManual, type LancamentoInfra } from '@/lib/domain/trilhoInfra';

export interface NovoTrilhoInfra {
  data: string; // AAAA-MM-DD
  ativo: 'W61' | 'W62' | null;
  metros: number | null;
  trecho: string | null;
  barras: number;
  observacao: string | null;
}

export async function lancarTrilhoInfra(n: NovoTrilhoInfra): Promise<void> {
  await prisma.trilhoInfra.create({ data: { ...n, data: new Date(`${n.data}T00:00:00Z`) } });
}

/** Lançamentos do ano da data pedida, do mais novo para o mais antigo. */
export async function trilhosInfraDoAno(data: string) {
  const ano = Number(data.slice(0, 4));
  const linhas = await prisma.trilhoInfra.findMany({
    where: { data: { gte: new Date(Date.UTC(ano, 0, 1)), lt: new Date(Date.UTC(ano + 1, 0, 1)) } },
    orderBy: [{ data: 'desc' }, { criadoEm: 'desc' }],
  });
  return linhas.map((l) => ({ id: l.id, data: l.data.toISOString().slice(0, 10), ativo: l.ativo, trecho: l.trecho, barras: l.barras, metros: l.metros == null ? null : Number(l.metros), observacao: l.observacao }));
}

/** Todo o trilho infra entre duas datas (inclusive): linhas marcadas na geração e lançamentos avulsos. */
export async function lancamentosInfra(de: Date, ate: Date): Promise<LancamentoInfra[]> {
  const faixa = { gte: de, lte: ate };
  const [avulsos, geracao, { metrosPorBarra }] = await Promise.all([
    prisma.trilhoInfra.findMany({ where: { data: faixa } }),
    prisma.geracaoDia.findMany({ where: { data: faixa, carretas: { some: { infra: true } } }, include: { carretas: { orderBy: { ordem: 'asc' } } } }),
    parametros(),
  ]);
  return [
    ...avulsos.map((l) => ({
      data: iso(l.data), barras: l.barras, metros: metrosManual(l.barras, l.metros, metrosPorBarra),
      sub: null, km: l.trecho, ativo: l.ativo, equipe: null, observacao: l.observacao,
    })),
    ...lancamentosDaGeracao(geracao.map((d) => ({ ...d, data: iso(d.data) }))),
  ];
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Apaga um lançamento; vai para a Lixeira e pode ser restaurado. */
export async function apagarTrilhoInfra(id: string, por: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const registro = await tx.trilhoInfra.findUnique({ where: { id } });
    if (!registro) return;
    const dia = registro.data.toISOString().slice(0, 10).split('-').reverse().join('/');
    await guardarNaLixeira(tx, { tipo: 'Trilho infra', rotulo: [dia, registro.ativo, `${registro.barras} barras`].filter(Boolean).join(', '), por, passos: [{ acao: 'criar', modelo: 'TrilhoInfra', registros: [registro] }] });
    await tx.trilhoInfra.delete({ where: { id } });
  });
}

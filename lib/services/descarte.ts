import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { ErroRegraNegocio } from '@/lib/services/errors';
import { prepararRegistro } from '@/lib/domain/descarte';
import { recalcularGrupo } from '@/lib/services/medicoes';

/**
 * Lixeira geral: antes de apagar, guarda o que é preciso para desfazer.
 * "criar" recria os registros (na ordem: primeiro o pai); "atualizar" devolve os valores antigos.
 */
export type Passo =
  | { acao: 'criar'; modelo: string; registros: object[] }
  | { acao: 'atualizar'; modelo: string; id: string; dados: object }
  | { acao: 'recalcular'; grupoId: string };

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
type Delegado = {
  createMany(a: { data: unknown[] }): Promise<unknown>;
  update(a: { where: { id?: string; codigo?: string }; data: unknown }): Promise<unknown>;
};
const delegado = (tx: Tx, modelo: string) => (tx as unknown as Record<string, Delegado>)[modelo[0].toLowerCase() + modelo.slice(1)];

export async function guardarNaLixeira(tx: Tx, item: { tipo: string; rotulo: string; por: string; passos: Passo[] }): Promise<void> {
  await tx.itemDescartado.create({
    data: {
      tipo: item.tipo,
      rotulo: item.rotulo.slice(0, 200),
      excluidoPorNome: item.por,
      passos: JSON.parse(JSON.stringify(item.passos)) as Prisma.InputJsonValue,
    },
  });
}

export function listarDescartados() {
  return prisma.itemDescartado.findMany({
    where: { restauradoEm: null },
    orderBy: { excluidoEm: 'desc' },
    select: { id: true, tipo: true, rotulo: true, excluidoPorNome: true, excluidoEm: true },
  });
}

export async function restaurarDescartado(id: string, ator: { userId: string; nome: string }): Promise<string> {
  const item = await prisma.itemDescartado.findUnique({ where: { id } });
  if (!item || item.restauradoEm) throw new ErroRegraNegocio('Este item não está mais na lixeira.');
  try {
    await prisma.$transaction(async (tx) => {
      // Marca primeiro: dois toques ao mesmo tempo não restauram duas vezes.
      const marcado = await tx.itemDescartado.updateMany({ where: { id, restauradoEm: null }, data: { restauradoEm: new Date() } });
      if (marcado.count === 0) throw new ErroRegraNegocio('Este item não está mais na lixeira.');
      for (const p of item.passos as unknown as Passo[]) {
        if (p.acao === 'recalcular') {
          await recalcularGrupo(tx, p.grupoId, ator);
          continue;
        }
        const d = delegado(tx, p.modelo);
        if (p.acao === 'criar') {
          if (p.registros.length) await d.createMany({ data: p.registros.map((r) => prepararRegistro(p.modelo, r as Record<string, unknown>)) });
        } else {
          await d.update({ where: { id: p.id }, data: prepararRegistro(p.modelo, p.dados as Record<string, unknown>) });
        }
      }
    });
  } catch (e) {
    if (e instanceof ErroRegraNegocio) throw e;
    console.error('[lixeira] falha ao restaurar', e);
    throw new ErroRegraNegocio('Não deu para restaurar: já existe outro registro no lugar ou o item de origem foi apagado. Restaure primeiro o que ele pertence.');
  }
  return item.rotulo;
}

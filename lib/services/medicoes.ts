import { guardarNaLixeira } from '@/lib/services/descarte';
import { calcularPeso, calcularPesoEstimado } from '@/lib/services/calculo';
import { ErroRegraNegocio } from '@/lib/services/errors';
import { prisma } from '@/lib/db';
import { Decimal } from '@prisma/client/runtime/library';

interface UsuarioAcao {
  userId: string;
  nome: string;
}

/**
 * Recalcula a metragem e o peso do grupo a partir das medições que ficaram.
 * Mudou medida de recebimento já conferido: a conferência é reaberta (mesma regra das outras correções).
 */
export async function recalcularGrupo(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  grupoId: string,
  autor: { userId: string; nome: string },
) {
  const grupo = await tx.grupo.findUniqueOrThrow({ where: { id: grupoId } });
  const medicoes = await tx.medicao.findMany({ where: { grupoId } });
  const metrosTotal = Math.round(medicoes.reduce((acc, m) => acc + Number(m.metros), 0) * 100) / 100;
  // Sucata é estimativa e não pode travar; nos demais, sem fator cadastrado não dá para calcular o peso.
  const calcular = grupo.tipoMaterial === 'SUCATA' ? calcularPesoEstimado : calcularPeso;
  // Diversos (TOCO) não tem fator: o peso dele só existe depois da pesagem.
  const pesoCalculado = grupo.perfil === 'TOCO' ? null : await calcular(metrosTotal, grupo.perfil);
  await tx.grupo.update({ where: { id: grupoId }, data: { metrosTotal: new Decimal(metrosTotal), pesoCalculado } });

  const { count } = await tx.movimentacao.updateMany({
    where: { id: grupo.movimentacaoId, status: 'CONFERIDO' },
    data: { status: 'PENDENTE_CONFERENCIA', conferidoPorId: null, conferidoEm: null },
  });
  if (count > 0) {
    await tx.historicoAlteracao.create({
      data: {
        movimentacaoId: grupo.movimentacaoId,
        usuarioId: autor.userId,
        usuarioNome: autor.nome,
        acao: 'REABERTURA',
        campo: 'status',
        valorAntigo: 'CONFERIDO',
        valorNovo: 'PENDENTE_CONFERENCIA',
      },
    });
  }
}

/** Busca a medição garantindo que ela pertence ao recebimento informado. */
async function medicaoDoRecebimento(movimentacaoId: string, medicaoId: string) {
  const medicao = await prisma.medicao.findUnique({ where: { id: medicaoId }, include: { grupo: true } });
  if (!medicao || medicao.grupo.movimentacaoId !== movimentacaoId) {
    throw new ErroRegraNegocio('Medição não encontrada neste recebimento.');
  }
  return medicao;
}

/** Corrige quantidade e comprimento de uma medição. Fica registrado no histórico com o valor antigo e o novo. */
export async function editarMedicao(
  movimentacaoId: string,
  medicaoId: string,
  usuario: UsuarioAcao,
  novo: { quantidade: number; comprimento: number },
): Promise<void> {
  const atual = await medicaoDoRecebimento(movimentacaoId, medicaoId);
  const metros = Math.round(novo.quantidade * novo.comprimento * 100) / 100;
  const antes = `${atual.quantidade} × ${Number(atual.comprimento)} m`;
  const depois = `${novo.quantidade} × ${novo.comprimento} m`;
  await prisma.$transaction(async (tx) => {
    await tx.medicao.update({
      where: { id: medicaoId },
      data: { quantidade: novo.quantidade, comprimento: new Decimal(novo.comprimento), metros: new Decimal(metros) },
    });
    await recalcularGrupo(tx, atual.grupoId, usuario);
    await tx.historicoAlteracao.create({
      data: { movimentacaoId, usuarioId: usuario.userId, usuarioNome: usuario.nome, acao: 'MEDICAO_EDITADA', campo: 'medição', valorAntigo: antes, valorNovo: depois },
    });
  });
}

/** Apaga uma medição errada. Fica registrada no histórico com o que foi removido. */
export async function removerMedicao(movimentacaoId: string, medicaoId: string, usuario: UsuarioAcao): Promise<void> {
  const atual = await medicaoDoRecebimento(movimentacaoId, medicaoId);
  const antes = `${atual.quantidade} × ${Number(atual.comprimento)} m`;
  await prisma.$transaction(async (tx) => {
    const medicao = await tx.medicao.findUniqueOrThrow({ where: { id: medicaoId } });
    await guardarNaLixeira(tx, {
      tipo: 'Medida do recebido',
      rotulo: antes,
      por: usuario.nome,
      passos: [
        { acao: 'criar', modelo: 'Medicao', registros: [medicao] },
        { acao: 'recalcular', grupoId: atual.grupoId },
      ],
    });
    await tx.medicao.delete({ where: { id: medicaoId } });
    await recalcularGrupo(tx, atual.grupoId, usuario);
    await tx.historicoAlteracao.create({
      data: { movimentacaoId, usuarioId: usuario.userId, usuarioNome: usuario.nome, acao: 'MEDICAO_REMOVIDA', campo: 'medição', valorAntigo: antes },
    });
  });
}

/** Acrescenta uma medição a um grupo do recebimento. */
export async function adicionarMedicao(
  movimentacaoId: string,
  usuario: UsuarioAcao,
  nova: { grupoId: string; quantidade: number; comprimento: number },
) {
  const grupo = await prisma.grupo.findUnique({ where: { id: nova.grupoId }, select: { movimentacaoId: true } });
  if (!grupo || grupo.movimentacaoId !== movimentacaoId) {
    throw new ErroRegraNegocio('Grupo não encontrado ou não pertence a este recebimento');
  }
  const metros = Math.round(nova.quantidade * nova.comprimento * 100) / 100;
  return prisma.$transaction(async (tx) => {
    const medicao = await tx.medicao.create({
      data: {
        clientId: crypto.randomUUID(),
        grupoId: nova.grupoId,
        modo: 'INDIVIDUAL',
        quantidade: nova.quantidade,
        comprimento: new Decimal(nova.comprimento),
        metros: new Decimal(metros),
      },
    });
    await recalcularGrupo(tx, nova.grupoId, usuario);
    await tx.historicoAlteracao.create({
      data: { movimentacaoId, usuarioId: usuario.userId, usuarioNome: usuario.nome, acao: 'MEDICAO_ADICIONADA' },
    });
    return medicao;
  });
}

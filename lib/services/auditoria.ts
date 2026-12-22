import { prisma } from '@/lib/db';

/** Registra quem fez o quê. Falha de auditoria nunca deve derrubar a ação principal. */
export async function registrarAuditoria(
  ator: { userId: string; nome: string },
  acao: string,
  descricao: string,
): Promise<void> {
  try {
    await prisma.logAuditoria.create({
      data: { usuarioId: ator.userId, usuarioNome: ator.nome, acao, descricao },
    });
  } catch (e) {
    console.error('Falha ao registrar auditoria', e);
  }
}

/** O que mexe com contas e entrada: é o que o dono acompanha em Usuários > Segurança. */
const ACOES_DE_CONTA = ['Entrada bloqueada', 'Conta criada', 'Conta desativada', 'Conta reativada', 'Senha redefinida', 'Senha trocada', 'Tipo de conta alterado', 'Acessos alterados', 'Aparelhos desconectados'];
export function listarAvisosDeConta(limite = 8) {
  return prisma.logAuditoria.findMany({ where: { acao: { in: ACOES_DE_CONTA } }, orderBy: { criadoEm: 'desc' }, take: limite });
}

export function listarAuditoria(limite = 200) {
  return prisma.logAuditoria.findMany({ orderBy: { criadoEm: 'desc' }, take: limite });
}

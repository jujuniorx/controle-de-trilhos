import argon2 from 'argon2';
import crypto from 'crypto';
import { prisma } from '@/lib/db';
import { limparTentativas, podeTentar } from '@/lib/services/tentativas';

export async function hashSegredo(valor: string): Promise<string> {
  return argon2.hash(valor);
}

/**
 * Nunca deixa um erro do argon2 (ex.: hash mal configurado/corrompido no
 * ambiente) vazar como exceção não tratada — isso derrubaria a Server Action
 * antes mesmo de registrar a tentativa no controle de força bruta. Falha
 * fechado: hash inválido é tratado como "não bate", nunca como sucesso.
 */
export async function verificarSegredo(valor: string, hash: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, valor);
  } catch {
    return false;
  }
}

let hashFicticio: Promise<string> | null = null;

/** Gasta o mesmo tempo de uma verificação real quando o usuário não existe (evita descobrir contas pelo tempo de resposta). */
export async function gastarTempoDeVerificacao(valor: string): Promise<void> {
  hashFicticio ??= argon2.hash(crypto.randomUUID());
  await argon2.verify(await hashFicticio, valor).catch(() => false);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function criarSessao(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 12); // 12 horas: sessão curta para computador compartilhado
  await prisma.session.create({ data: { userId, tokenHash: hashToken(token), expiresAt } });
  return { token, expiresAt };
}

export async function validarSessao(
  token: string,
): Promise<{ userId: string; nome: string; role: 'ADMIN' | 'DONO' | 'PORTARIA' | 'TRILHEIRO' | 'MANUTENCAO'; extras: string[] } | null> {
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { nome: true, role: true, ativo: true, setoresExtras: true } } },
  });
  if (!session || session.revokedAt || session.expiresAt < new Date()) return null;
  if (!session.user.ativo) return null; // conta desativada perde o acesso na hora
  return { userId: session.userId, nome: session.user.nome, role: session.user.role, extras: session.user.setoresExtras ?? [] };
}

export async function revogarSessao(token: string): Promise<void> {
  await prisma.session.updateMany({ where: { tokenHash: hashToken(token) }, data: { revokedAt: new Date() } });
}

/**
 * Troca a senha de um usuário já autenticado (Bloco 3) — exige a senha atual
 * (reautenticação), nunca loga senha/hash. Erros são mensagens genéricas de
 * propósito (não revelam se o usuário existe) — mas aqui o userId já vem de
 * uma sessão válida (requireAdmin), então o único jeito de "senhaAtual errada"
 * é o próprio usuário ter digitado errado.
 */
export async function trocarSenha(
  userId: string,
  senhaAtual: string,
  novaSenha: string,
  tokenAtual?: string,
): Promise<{ ok: boolean; erro?: string }> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return { ok: false, erro: 'Usuário não encontrado.' };

  // Quem pega o computador aberto não pode ficar testando a senha atual.
  const freio = `troca-senha:${userId}`;
  if (!(await podeTentar([{ chave: freio, maximo: 5 }]))) return { ok: false, erro: 'Muitas tentativas. Espere 15 minutos.' };
  const senhaAtualValida = await verificarSegredo(senhaAtual, user.senhaHash);
  if (!senhaAtualValida) return { ok: false, erro: 'Senha atual incorreta.' };

  await prisma.user.update({ where: { id: userId }, data: { senhaHash: await hashSegredo(novaSenha) } });
  await limparTentativas([freio]);
  // Se alguém estava usando a senha antiga em outro aparelho, cai agora. Só este continua conectado.
  await prisma.session.updateMany({ where: { userId, revokedAt: null, ...(tokenAtual ? { NOT: { tokenHash: hashToken(tokenAtual) } } : {}) }, data: { revokedAt: new Date() } });
  return { ok: true };
}

/** Pessoas com sessão aberta agora (uma pessoa pode estar em mais de um aparelho). */
export async function contarSessoesAbertas(): Promise<{ aparelhos: number; pessoas: number }> {
  const abertas = await prisma.session.groupBy({ by: ['userId'], where: { revokedAt: null, expiresAt: { gt: new Date() } }, _count: { _all: true } });
  return { pessoas: abertas.length, aparelhos: abertas.reduce((n, a) => n + a._count._all, 0) };
}

/** Todo mundo precisa entrar de novo, menos quem apertou o botão (neste aparelho). */
export async function desconectarTodos(tokenAtual: string | undefined): Promise<number> {
  const { count } = await prisma.session.updateMany({
    where: { revokedAt: null, expiresAt: { gt: new Date() }, ...(tokenAtual ? { NOT: { tokenHash: hashToken(tokenAtual) } } : {}) },
    data: { revokedAt: new Date() },
  });
  return count;
}

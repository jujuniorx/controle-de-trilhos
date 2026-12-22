import { prisma } from '@/lib/db';
import { verificarSegredo, criarSessao, gastarTempoDeVerificacao } from '@/lib/services/auth';
import { registrarAuditoria } from '@/lib/services/auditoria';
import { contarTentativa, limparTentativas } from '@/lib/services/tentativas';

export interface ResultadoLogin {
  ok: boolean;
  token?: string;
  expiresAt?: Date;
  erro?: string;
}

/**
 * Login por usuário OU e-mail no mesmo campo (Bloco 3) — a conta de teste
 * original só tem e-mail; contas novas têm username. Identificador normalizado
 * em minúsculas: e-mails já eram case-insensitive na prática (ninguém digita
 * domínio em caixa alta de propósito) e usernames nascem em minúsculas pelo
 * script de criação, então comparar em minúsculas nunca rejeita um login
 * válido e evita o usuário "Paula" não bater com "paula".
 */
export async function autenticar(identificador: string, senha: string, ip = 'desconhecido'): Promise<ResultadoLogin> {
  // Tamanho máximo: um texto gigante só serviria para gastar o servidor no cálculo da senha.
  const chave = identificador.trim().toLowerCase().slice(0, 120);
  if (!chave || !senha || senha.length > 200) return { ok: false, erro: 'Usuário/e-mail ou senha inválidos.' };
  // Por usuário E computador (quem erra só trava a própria tentativa), por computador (testar a mesma senha em várias contas)
  // e por conta (tentativas vindas de vários computadores).
  const chaveIp = `${chave}@${ip}`;
  const { pode, ultima } = await contarTentativa([{ chave: chaveIp, maximo: 5 }, { chave: `computador@${ip}`, maximo: 40 }, { chave, maximo: 20 }]);
  if (!pode) {
    return { ok: false, erro: 'Conta temporariamente bloqueada. Tente novamente mais tarde.' };
  }
  const agora = new Date();

  const user = await prisma.user.findFirst({
    where: { OR: [{ email: { equals: chave, mode: 'insensitive' } }, { username: { equals: chave, mode: 'insensitive' } }] },
  });
  const senhaValida = user ? await verificarSegredo(senha, user.senhaHash) : (await gastarTempoDeVerificacao(senha), false);

  // Conta desativada é tratada como credencial inválida (não revela que a conta existe).
  if (!user || !user.ativo || !senhaValida) {
    // Fica em Usuários > Segurança, para o dono ver.
    if (ultima && user?.ativo) await registrarAuditoria({ userId: user.id, nome: user.nome }, 'Entrada bloqueada', `5 senhas erradas seguidas na conta de ${user.nome}`);
    return { ok: false, erro: 'Usuário/e-mail ou senha inválidos.' };
  }

  await limparTentativas([chaveIp, chave, `computador@${ip}`]);
  // Registra o último acesso (a tela de Usuários mostra). Falha aqui não pode impedir o login.
  await prisma.user.update({ where: { id: user.id }, data: { ultimoLoginEm: agora } }).catch(() => undefined);
  const { token, expiresAt } = await criarSessao(user.id);
  return { ok: true, token, expiresAt };
}

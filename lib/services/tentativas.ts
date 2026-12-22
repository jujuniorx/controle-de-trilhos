import crypto from 'crypto';
import { prisma } from '@/lib/db';

/**
 * Freio contra adivinhação de senha e de código. A tentativa é contada ANTES de conferir a senha e numa única operação do
 * banco: mil pedidos ao mesmo tempo contam mil vezes (ler e depois gravar deixava passar os que chegavam juntos).
 */
export const BLOQUEIO_MINUTOS = 15;

export interface Freio {
  /** nome do que está sendo tentado (conta, código, computador) */ chave: string;
  /** quantas tentativas cabem antes de bloquear */ maximo: number;
  minutos?: number;
}

/** Conta a tentativa e devolve em que número ela está. */
async function contar({ chave, maximo, minutos = BLOQUEIO_MINUTOS }: Freio): Promise<number> {
  const agora = new Date(), ate = new Date(agora.getTime() + minutos * 60_000), umDiaAtras = new Date(agora.getTime() - 24 * 3600_000);
  // Recomeça do 1 quando o bloqueio venceu ou quando a última tentativa foi há mais de um dia.
  const [linha] = await prisma.$queryRaw<{ tentativas: number }[]>`
    INSERT INTO "LoginAttempt" AS a ("id", "identificador", "tentativas", "bloqueadoAte", "atualizadoEm")
    VALUES (${crypto.randomUUID()}, ${chave.slice(0, 200)}, 1, NULL, ${agora})
    ON CONFLICT ("identificador") DO UPDATE SET
      "tentativas" = CASE WHEN a."bloqueadoAte" <= ${agora} OR (a."bloqueadoAte" IS NULL AND a."atualizadoEm" < ${umDiaAtras}) THEN 1 ELSE LEAST(a."tentativas" + 1, 1000000) END,
      "bloqueadoAte" = CASE
        WHEN a."bloqueadoAte" > ${agora} THEN a."bloqueadoAte"
        WHEN a."bloqueadoAte" <= ${agora} OR a."atualizadoEm" < ${umDiaAtras} THEN NULL
        WHEN a."tentativas" + 1 >= ${maximo} THEN ${ate}
        ELSE NULL END,
      "atualizadoEm" = ${agora}
    RETURNING "tentativas"`;
  return linha?.tentativas ?? Infinity;
}

/**
 * Conta em todos os freios, do mais específico para o mais geral, e para no primeiro que barrar.
 * `pode`: ainda vale conferir a senha. `ultima`: esta é a última antes do bloqueio no primeiro freio.
 */
export async function contarTentativa(freios: Freio[]): Promise<{ pode: boolean; ultima: boolean }> {
  let ultima = false;
  for (const [i, f] of freios.entries()) {
    const n = await contar(f);
    if (n > f.maximo) return { pode: false, ultima: false };
    if (i === 0) ultima = n === f.maximo;
  }
  return { pode: true, ultima };
}

export const podeTentar = async (freios: Freio[]): Promise<boolean> => (await contarTentativa(freios)).pode;

/** Acertou: a contagem volta ao zero. */
export async function limparTentativas(chaves: string[]): Promise<void> {
  await prisma.loginAttempt.deleteMany({ where: { identificador: { in: chaves } } });
}

/** Dia de Brasília, para os limites que valem o dia inteiro. */
const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

/**
 * Freios de um código curto, igual para a equipe toda (Pátio e Produção): 5 por aparelho e 30 no total a cada 15 minutos,
 * e no máximo 60 erros por dia somando todo mundo. Sem o limite do dia, um código de 4 números cairia em poucos dias.
 * Quem já está conectado não é afetado: o limite vale só para entrar de novo.
 */
export function freiosDoCodigo(nome: string, ip: string): Freio[] {
  return [
    { chave: `${nome}@${ip}`, maximo: 5 },
    { chave: nome, maximo: 30 },
    { chave: `${nome}#${hoje()}`, maximo: 60, minutos: 24 * 60 },
  ];
}

/** Faxina: linhas velhas de contagem, sessões e acessos vencidos há mais de 30 dias. Roda na rotina diária. */
export async function limparAcessosVencidos(): Promise<void> {
  const umDia = new Date(Date.now() - 24 * 3600_000), mes = new Date(Date.now() - 30 * 24 * 3600_000);
  const vencido = { OR: [{ expiresAt: { lt: mes } }, { revokedAt: { lt: mes } }] };
  await prisma.$transaction([
    prisma.loginAttempt.deleteMany({ where: { atualizadoEm: { lt: umDia }, OR: [{ bloqueadoAte: null }, { bloqueadoAte: { lt: new Date() } }] } }),
    prisma.session.deleteMany({ where: vencido }),
    prisma.patioAcessoToken.deleteMany({ where: vencido }),
  ]);
}

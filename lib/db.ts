import { Prisma, PrismaClient } from '@prisma/client';
import { corrigirTexto } from '@/lib/domain/ortografia';

/**
 * Banco remoto (Neon) "dorme" quando fica parado: a primeira consulta depois disso às vezes falha
 * ("Can't reach database server", "Server has closed the connection") e a tela mostra "This page
 * couldn't load" até recarregar. Só LEITURAS são repetidas (até 3 tentativas), porque repetir uma
 * escrita poderia gravar duas vezes; as escritas do Pátio já têm a fila offline que tenta de novo.
 */
const CODIGOS_TRANSITORIOS = new Set(['P1001', 'P1002', 'P1008', 'P1017', 'P2024']);
const OPERACOES_DE_LEITURA = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
]);
const ESPERAS_MS = [400, 1200];

/**
 * Campos de texto livre (observações): ao gravar, as palavras escritas sem acento de uma lista fechada são corrigidas
 * ("MAQUINA" vira "MÁQUINA", "CWO1" vira "CW01"). Vale para qualquer tela que salve uma observação.
 */
const CAMPOS_TEXTO_LIVRE = ['observacao', 'observacaoPortaria', 'texto', 'materialPrevisto', 'justificativaCorte', 'detalhamento'];
const OPERACOES_DE_ESCRITA = new Set(['create', 'createMany', 'createManyAndReturn', 'update', 'updateMany', 'updateManyAndReturn', 'upsert']);

function corrigirDados(dados: unknown): void {
  if (Array.isArray(dados)) {
    for (const d of dados) corrigirDados(d);
    return;
  }
  if (!dados || typeof dados !== 'object') return;
  const d = dados as Record<string, unknown>;
  for (const campo of CAMPOS_TEXTO_LIVRE) {
    if (typeof d[campo] === 'string') d[campo] = corrigirTexto(d[campo] as string);
  }
}

function corrigirTextosLivres(operation: string, args: unknown): void {
  if (!OPERACOES_DE_ESCRITA.has(operation) || !args || typeof args !== 'object') return;
  const a = args as { data?: unknown; create?: unknown; update?: unknown };
  corrigirDados(a.data);
  corrigirDados(a.create);
  corrigirDados(a.update);
}

export function erroTransitorioDeBanco(erro: unknown): boolean {
  if (erro instanceof Prisma.PrismaClientInitializationError) return true;
  if (erro instanceof Prisma.PrismaClientKnownRequestError && CODIGOS_TRANSITORIOS.has(erro.code)) return true;
  const msg = erro instanceof Error ? erro.message : '';
  return /closed the connection|can't reach database|connection (?:terminated|reset|timed out)|ECONNRESET|ETIMEDOUT/i.test(msg);
}

function criarCliente() {
  const base = new PrismaClient({
    errorFormat: 'pretty',
    // O padrão (5 s) estoura em cargas grandes no banco remoto; transação que estoura volta atrás e o
    // recebimento nunca salva. 30 s dá folga sem prender conexões.
    transactionOptions: { timeout: 30_000, maxWait: 10_000 },
  });

  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ operation, args, query }) {
          if (!OPERACOES_DE_LEITURA.has(operation)) {
            corrigirTextosLivres(operation, args);
            return query(args);
          }
          for (let tentativa = 0; ; tentativa++) {
            try {
              return await query(args);
            } catch (erro) {
              if (tentativa >= ESPERAS_MS.length || !erroTransitorioDeBanco(erro)) throw erro;
              await new Promise((r) => setTimeout(r, ESPERAS_MS[tentativa]));
            }
          }
        },
      },
    },
  });
}

type Cliente = ReturnType<typeof criarCliente>;
/** Cliente dentro de uma transação interativa (`prisma.$transaction(async (tx) => …)`). */
export type ClienteTransacao = Omit<Cliente, '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'>;
const globalForPrisma = globalThis as unknown as { prisma?: Cliente };

export const prisma = globalForPrisma.prisma ?? criarCliente();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
else {
  // Acorda a conexão logo na subida da função
  prisma.$connect().catch(() => {
    // a primeira consulta tenta de novo (ver acima)
  });
}

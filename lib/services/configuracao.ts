import { cache } from 'react';
import { prisma } from '@/lib/db';
import { registrarAuditoria } from '@/lib/services/auditoria';
import {
  copiarMetas,
  lerCadastros,
  lerMetas,
  lerParametros,
  metasPadrao,
  type Cadastros,
  type MetasAno,
  type Parametros,
} from '@/lib/config/padroes';

const chaveMetas = (ano: number) => `metas:${ano}`;

async function ler(chave: string): Promise<unknown> {
  try {
    const linha = await prisma.configuracao.findUnique({ where: { chave } });
    return linha?.valor ?? null;
  } catch (e) {
    // Banco fora ou tabela ainda não criada: as telas seguem com os valores padrão.
    console.error('Falha ao ler configuração', chave, e);
    return null;
  }
}

/**
 * Metas do ano. Ano sem metas salvas herda as do ano anterior (sem os períodos fora da meta,
 * que são datados); sem nenhum dos dois, vale o padrão.
 */
export const metasDoAno = cache(async (ano: number): Promise<MetasAno> => {
  const salvo = await ler(chaveMetas(ano));
  if (salvo) return lerMetas(ano, salvo);
  const anterior = await ler(chaveMetas(ano - 1));
  if (anterior) return lerMetas(ano, copiarMetas(lerMetas(ano - 1, anterior), ano));
  return metasPadrao(ano);
});

/** Se o ano já tem metas próprias salvas (senão a tela avisa que são herdadas ou padrão). */
export async function metasSalvasDoAno(ano: number): Promise<boolean> {
  return (await ler(chaveMetas(ano))) !== null;
}

export const parametros = cache(async (): Promise<Parametros> => lerParametros(await ler('parametros')));
export const cadastros = cache(async (): Promise<Cadastros> => lerCadastros(await ler('cadastros')));

async function gravar(chave: string, valor: object, ator: { userId: string; nome: string }, descricao: string) {
  const json = JSON.parse(JSON.stringify(valor));
  await prisma.configuracao.upsert({
    where: { chave },
    update: { valor: json, atualizadoPor: ator.nome },
    create: { chave, valor: json, atualizadoPor: ator.nome },
  });
  await registrarAuditoria(ator, 'CONFIGURACAO', descricao);
}

export async function salvarMetas(m: MetasAno, ator: { userId: string; nome: string }, resumo: string) {
  const limpo = lerMetas(m.ano, m);
  await gravar(chaveMetas(m.ano), limpo, ator, `Metas de ${m.ano}: ${resumo}`);
  return limpo;
}

export async function salvarParametros(p: Partial<Parametros>, ator: { userId: string; nome: string }, resumo: string) {
  const limpo = lerParametros({ ...(await parametros()), ...p });
  await gravar('parametros', limpo, ator, `Avançado: ${resumo}`);
  return limpo;
}

export async function salvarCadastros(c: Cadastros, ator: { userId: string; nome: string }, resumo: string) {
  const limpo = lerCadastros(c);
  await gravar('cadastros', limpo, ator, `Cadastros: ${resumo}`);
  return limpo;
}

/** Últimas alterações feitas na tela Configurações. */
export async function historicoConfiguracoes(limite = 12) {
  try {
    return await prisma.logAuditoria.findMany({ where: { acao: 'CONFIGURACAO' }, orderBy: { criadoEm: 'desc' }, take: limite });
  } catch {
    return [];
  }
}

/** Última vez que cada chave foi salva (para mostrar "alterado por ... em ..."). */
export async function quandoFoiSalvo(chave: string): Promise<{ em: Date; por: string | null } | null> {
  try {
    const l = await prisma.configuracao.findUnique({ where: { chave }, select: { atualizadoEm: true, atualizadoPor: true } });
    return l ? { em: l.atualizadoEm, por: l.atualizadoPor } : null;
  } catch {
    return null;
  }
}

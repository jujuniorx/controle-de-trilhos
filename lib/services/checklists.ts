// Cadastro dos checklists da equipe do trilheiro (leitura e gravação).
import { prisma } from '@/lib/db';

const selecao = { id: true, nome: true, ativo: true } as const;

/** Todos, com quantas perguntas estão valendo e quantos envios já chegaram. */
export async function listarCadastro() {
  const [lista, perguntas, envios] = await Promise.all([
    prisma.checklist.findMany({ orderBy: [{ ativo: 'desc' }, { criadoEm: 'asc' }], select: selecao }),
    prisma.checklistPergunta.groupBy({ by: ['checklistId'], where: { ativa: true }, _count: { _all: true } }),
    prisma.checklistEnvio.groupBy({ by: ['checklistId'], _count: { _all: true } }),
  ]);
  return lista.map((c) => ({
    ...c,
    perguntas: perguntas.find((p) => p.checklistId === c.id)?._count._all ?? 0,
    envios: envios.find((e) => e.checklistId === c.id)?._count._all ?? 0,
  }));
}

export async function checklistCadastrado(id: string) {
  return prisma.checklist.findUnique({ where: { id }, select: selecao });
}

/** Os que a equipe pode preencher agora (ligados e com pelo menos uma pergunta). */
export async function checklistsParaPreencher() {
  const lista = await listarCadastro();
  return lista.filter((c) => c.ativo && c.perguntas > 0);
}

async function nomeRepetido(nome: string, menos?: string) {
  const outros = await prisma.checklist.findMany({ select: { id: true, nome: true } });
  return outros.some((o) => o.id !== menos && o.nome.toLowerCase() === nome.toLowerCase());
}

export async function criarChecklist(nome: string): Promise<{ ok: true; id: string } | { ok: false; erro: string }> {
  if (await nomeRepetido(nome)) return { ok: false, erro: 'Já existe um checklist com esse nome.' };
  const c = await prisma.checklist.create({ data: { nome }, select: { id: true } });
  return { ok: true, id: c.id };
}

export async function renomearChecklist(id: string, nome: string): Promise<{ ok: true } | { ok: false; erro: string }> {
  if (await nomeRepetido(nome, id)) return { ok: false, erro: 'Já existe um checklist com esse nome.' };
  await prisma.checklist.update({ where: { id }, data: { nome } });
  return { ok: true };
}

export async function ligarChecklist(id: string, ativo: boolean): Promise<void> {
  await prisma.checklist.update({ where: { id }, data: { ativo } });
}

/** Apaga o checklist e as perguntas dele. Os envios já recebidos continuam guardados. */
export async function apagarChecklist(id: string): Promise<void> {
  await prisma.$transaction([prisma.checklistPergunta.deleteMany({ where: { checklistId: id } }), prisma.checklist.deleteMany({ where: { id } })]);
}

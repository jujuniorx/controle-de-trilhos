import { prisma } from '@/lib/db';

/** Observação da imagem do relatório de um setor num ano (ou null se não houver). */
export async function buscarObservacaoRelatorio(setor: string, ano: number): Promise<string | null> {
  const obs = await prisma.observacaoRelatorio.findUnique({ where: { setor_ano: { setor, ano } } });
  return obs?.texto ?? null;
}

/** Grava a observação; texto vazio apaga (a imagem fica sem a faixa de observação). */
export async function salvarObservacaoRelatorio(setor: string, ano: number, texto: string, autor: string): Promise<void> {
  const limpo = texto.trim().slice(0, 500);
  if (!limpo) {
    await prisma.observacaoRelatorio.deleteMany({ where: { setor, ano } });
    return;
  }
  await prisma.observacaoRelatorio.upsert({
    where: { setor_ano: { setor, ano } },
    create: { setor, ano, texto: limpo, atualizadoPor: autor },
    update: { texto: limpo, atualizadoPor: autor },
  });
}

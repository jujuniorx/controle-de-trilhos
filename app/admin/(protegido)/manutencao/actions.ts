'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { ativarPergunta, moverPergunta, salvarPergunta } from '@/lib/services/manutencaoExtras';
import { ITENS_LOBSTER, PARTES_TRILHEIRO } from '@/lib/domain/manutencaoTrilheiro';
import { GRUPOS_CHECKLIST, TIPOS_PERGUNTA } from '@/lib/domain/manutencaoExtras';

export type ResultadoPergunta = { ok: boolean; erro?: string; mensagem?: string; quando?: number };

const perguntaSchema = z
  .object({
    id: z.string().max(40),
    texto: z.string().trim().min(3, 'Escreva a pergunta.').max(120, 'Pergunta muito longa.'),
    grupo: z.enum(GRUPOS_CHECKLIST.map((g) => g.id) as [string, ...string[]], 'Escolha se é do trilheiro ou da Lobster.'),
    tipo: z.enum(TIPOS_PERGUNTA.map((t) => t.id) as [string, ...string[]], 'Escolha o tipo de resposta.'),
    dica: z.string().trim().max(120, 'Texto muito longo.'),
    parte: z.union([z.literal(''), z.enum(PARTES_TRILHEIRO.map((p) => p.id) as [string, ...string[]])]),
    item: z.union([z.literal(''), z.enum(ITENS_LOBSTER.map((i) => i.id) as [string, ...string[]])]),
    avisaManutencao: z.boolean(),
    obrigatoria: z.boolean(),
  })
  .refine((d) => !d.avisaManutencao || d.tipo !== 'OK_PROBLEMA' || !!d.parte, { message: 'Informe a parte em que o problema entra na fila da manutenção.' });

const atualizar = () => {
  revalidatePath('/admin/manutencao/checklists/perguntas');
  revalidatePath('/manutencao/checklist');
};

export async function salvarPerguntaAction(_p: ResultadoPergunta | null, f: FormData): Promise<ResultadoPergunta> {
  await requireAdmin();
  const lido = perguntaSchema.safeParse({
    id: String(f.get('id') ?? ''),
    texto: String(f.get('texto') ?? ''),
    grupo: String(f.get('grupo') ?? ''),
    tipo: String(f.get('tipo') ?? ''),
    dica: String(f.get('dica') ?? ''),
    parte: String(f.get('parte') ?? ''),
    item: String(f.get('item') ?? ''),
    avisaManutencao: f.get('avisaManutencao') === 'on',
    obrigatoria: f.get('obrigatoria') === 'on',
  });
  if (!lido.success) return { ok: false, erro: lido.error.issues[0]?.message ?? 'Confira a pergunta.' };
  const d = lido.data;
  const ehProblema = d.tipo === 'OK_PROBLEMA';
  await salvarPergunta(d.id || null, {
    texto: d.texto,
    grupo: d.grupo,
    tipo: d.tipo,
    dica: d.dica || null,
    avisaManutencao: ehProblema && d.avisaManutencao,
    parte: ehProblema ? d.parte || null : null,
    item: ehProblema && d.parte === 'LOBSTER' ? d.item || 'OUTRO' : null,
    obrigatoria: d.obrigatoria,
  });
  atualizar();
  return { ok: true, mensagem: d.id ? 'Pergunta salva.' : 'Pergunta adicionada no fim da lista.', quando: Date.now() };
}

const idSchema = z.string().min(1).max(40);

export async function moverPerguntaAction(f: FormData): Promise<void> {
  await requireAdmin();
  const id = idSchema.safeParse(f.get('id'));
  const dir = f.get('dir') === 'SUBIR' ? 'SUBIR' : 'DESCER';
  if (!id.success) return;
  await moverPergunta(id.data, dir);
  atualizar();
}

export async function ativarPerguntaAction(f: FormData): Promise<void> {
  await requireAdmin();
  const id = idSchema.safeParse(f.get('id'));
  if (!id.success) return;
  await ativarPergunta(id.data, f.get('ativa') === '1');
  atualizar();
}

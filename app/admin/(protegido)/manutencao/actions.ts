'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { ID_DESCARGA, ativarPergunta, moverPergunta, salvarPergunta } from '@/lib/services/manutencaoExtras';
import { ITENS_LOBSTER, PARTES_TRILHEIRO } from '@/lib/domain/manutencaoTrilheiro';
import { GRUPOS_CHECKLIST, TIPOS_PERGUNTA } from '@/lib/domain/manutencaoExtras';
import { criarChecklist, apagarChecklist, apagarEnvio, ligarChecklist, renomearChecklist } from '@/lib/services/checklists';
import { redirect } from 'next/navigation';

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
    checklistId: z.string().min(1).max(40),
  })
  .refine((d) => !d.avisaManutencao || d.tipo !== 'OK_PROBLEMA' || !!d.parte, { message: 'Informe a parte em que o problema entra na fila da manutenção.' });

const atualizar = () => {
  revalidatePath('/admin/manutencao/checklists');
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
    checklistId: String(f.get('checklistId') ?? '') || ID_DESCARGA,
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
  }, d.checklistId);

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

const nomeSchema = z.string().trim().min(3, 'Dê um nome ao checklist.').max(60, 'Nome muito longo.');

export async function criarChecklistAction(_p: ResultadoPergunta | null, f: FormData): Promise<ResultadoPergunta> {
  await requireAdmin();
  const nome = nomeSchema.safeParse(String(f.get('nome') ?? ''));
  if (!nome.success) return { ok: false, erro: nome.error.issues[0]?.message ?? 'Confira o nome.' };
  const r = await criarChecklist(nome.data);
  if (!r.ok) return r;
  atualizar();
  redirect(`/admin/manutencao/checklists/perguntas?c=${r.id}`);
}

export async function renomearChecklistAction(_p: ResultadoPergunta | null, f: FormData): Promise<ResultadoPergunta> {
  await requireAdmin();
  const id = String(f.get('id') ?? '');
  const nome = nomeSchema.safeParse(String(f.get('nome') ?? ''));
  if (!id || !nome.success) return { ok: false, erro: (!nome.success && nome.error.issues[0]?.message) || 'Confira o nome.' };
  const r = await renomearChecklist(id, nome.data);
  if (!r.ok) return r;
  atualizar();
  return { ok: true, mensagem: 'Nome salvo.', quando: Date.now() };
}

export async function ligarChecklistAction(f: FormData): Promise<void> {
  await requireAdmin();
  const id = String(f.get('id') ?? '');
  if (!id || id === ID_DESCARGA) return;
  await ligarChecklist(id, f.get('ativo') === '1');
  atualizar();
}

export async function apagarChecklistAction(f: FormData): Promise<void> {
  const sessao = await requireAdmin();
  const id = String(f.get('id') ?? '');
  if (!id || id === ID_DESCARGA) return;
  await apagarChecklist(id, sessao.nome);
  atualizar();
  redirect('/admin/manutencao/checklists');
}

export async function apagarEnvioAction(f: FormData): Promise<void> {
  const sessao = await requireAdmin();
  const id = String(f.get('id') ?? '');
  if (!id) return;
  await apagarEnvio(id, sessao.nome);
  atualizar();
  redirect('/admin/manutencao/checklists');
}

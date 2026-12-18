'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { revogarSessao } from '@/lib/services/auth';
import { podeAtender, podeTudo, requireManutencao } from '@/lib/services/requireManutencao';
import {
  apagarDefeito,
  assumirDefeito,
  concluirDefeito,
  criarDefeito,
  criarPlano,
  desativarPlano,
  registrarPreventiva,
} from '@/lib/services/manutencaoTrilheiro';
import { ITENS_LOBSTER, PARTES_TRILHEIRO, TRILHEIROS_MANUT, lerMinutos } from '@/lib/domain/manutencaoTrilheiro';
import { hojeSP } from '@/lib/services/relatorioSetor';

export interface ResultadoManut {
  ok: boolean;
  erro?: string;
  mensagem?: string;
  quando?: number;
}

const atualizar = () => revalidatePath('/manutencao', 'layout');

export async function sairManutencaoAction(): Promise<void> {
  const jar = await cookies();
  const token = jar.get('sessao_admin')?.value;
  if (token) {
    try {
      await revogarSessao(token);
    } catch {
      /* mesmo se falhar, o cookie sai */
    }
  }
  jar.delete('sessao_admin');
  redirect('/manutencao/login');
}

// Foto já reduzida no celular: JPEG em base64, no máximo ~700 KB.
const FOTO_MAX = 950_000;
const fotoSchema = z
  .string()
  .max(FOTO_MAX, 'A foto ficou grande demais. Tente de novo.')
  .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/, 'Foto inválida.');

const defeitoSchema = z.object({
  trilheiro: z.enum(TRILHEIROS_MANUT, 'Escolha o trilheiro.'),
  parte: z.enum(PARTES_TRILHEIRO.map((p) => p.id) as [string, ...string[]], 'Escolha onde está o problema.'),
  item: z.union([z.literal(''), z.enum(ITENS_LOBSTER.map((i) => i.id) as [string, ...string[]])]).optional(),
  gravidade: z.enum(['PAROU', 'RESTRICAO', 'AVISO'], 'Diga como está o trilheiro.'),
  descricao: z.string().trim().min(3, 'Escreva o que aconteceu.').max(1000, 'Texto muito longo.'),
  foto: z.union([z.literal(''), fotoSchema]).optional(),
}).refine((d) => d.parte !== 'LOBSTER' || !!d.item, { message: 'Escolha o que deu na Lobster.' });

export async function relatarDefeitoAction(_prev: ResultadoManut | null, formData: FormData): Promise<ResultadoManut> {
  const ator = await requireManutencao();
  const lido = defeitoSchema.safeParse({
    trilheiro: formData.get('trilheiro'),
    parte: formData.get('parte'),
    item: formData.get('item') ?? '',
    gravidade: formData.get('gravidade'),
    descricao: formData.get('descricao'),
    foto: formData.get('foto') ?? '',
  });
  if (!lido.success) return { ok: false, erro: lido.error.issues[0]?.message ?? 'Confira o que foi preenchido.' };
  const { foto, item, ...d } = lido.data;
  const id = await criarDefeito(
    { ...d, item: item || null, foto: foto ? { mime: 'image/jpeg', dados: foto.slice(foto.indexOf(',') + 1) } : null },
    ator,
  );
  atualizar();
  redirect(`/manutencao/defeito/${id}?novo=1`);
}

const idSchema = z.string().min(1).max(40);

export async function assumirDefeitoAction(formData: FormData): Promise<void> {
  const ator = await requireManutencao();
  if (!podeAtender(ator.role)) return;
  const id = idSchema.safeParse(formData.get('id'));
  if (!id.success) return;
  await assumirDefeito(id.data, ator);
  atualizar();
}

const conclusaoSchema = z.object({
  id: idSchema,
  servico: z.string().trim().min(3, 'Escreva o que foi feito.').max(1000, 'Texto muito longo.'),
  pecas: z.string().trim().max(300, 'Texto muito longo.'),
  tempo: z.string().trim().max(20),
  feitoPor: z.string().trim().min(2, 'Diga quem fez o serviço.').max(120, 'Texto muito longo.'),
});

export async function concluirDefeitoAction(_prev: ResultadoManut | null, formData: FormData): Promise<ResultadoManut> {
  const ator = await requireManutencao();
  if (!podeAtender(ator.role)) return { ok: false, erro: 'Só a manutenção conclui defeitos.' };
  const lido = conclusaoSchema.safeParse(Object.fromEntries(['id', 'servico', 'pecas', 'tempo', 'feitoPor'].map((k) => [k, String(formData.get(k) ?? '')])));
  if (!lido.success) return { ok: false, erro: lido.error.issues[0]?.message ?? 'Confira o que foi preenchido.' };
  const minutos = lerMinutos(lido.data.tempo);
  if (minutos !== null && (Number.isNaN(minutos) || minutos > 24 * 60 * 7)) return { ok: false, erro: 'Tempo inválido. Escreva como 2h30, 45 ou 1h.' };
  const r = await concluirDefeito(
    lido.data.id,
    { servico: lido.data.servico, pecas: lido.data.pecas || null, minutos, feitoPor: lido.data.feitoPor },
    ator,
  );
  if (!r.ok) return { ok: false, erro: r.erro };
  atualizar();
  return { ok: true, mensagem: 'Defeito concluído. A equipe do trilheiro foi avisada.', quando: Date.now() };
}

export async function apagarDefeitoAction(formData: FormData): Promise<void> {
  const ator = await requireManutencao();
  const id = idSchema.safeParse(formData.get('id'));
  if (!id.success) return;
  const r = await apagarDefeito(id.data, { ...ator, podeTudo: podeTudo(ator.role), ehDono: ator.role === 'DONO' });
  if (!r.ok) return;
  atualizar();
  redirect('/manutencao');
}

const planoSchema = z.object({
  trilheiro: z.enum(TRILHEIROS_MANUT, 'Escolha o trilheiro.'),
  nome: z.string().trim().min(3, 'Diga qual é a preventiva.').max(80, 'Nome muito longo.'),
  modo: z.enum(['DIAS', 'PASSAGEM']),
  dias: z.string().trim().max(4),
});

export async function criarPlanoAction(_prev: ResultadoManut | null, formData: FormData): Promise<ResultadoManut> {
  const ator = await requireManutencao();
  if (!podeAtender(ator.role)) return { ok: false, erro: 'Só a manutenção cadastra preventivas.' };
  const lido = planoSchema.safeParse(Object.fromEntries(['trilheiro', 'nome', 'modo', 'dias'].map((k) => [k, String(formData.get(k) ?? '')])));
  if (!lido.success) return { ok: false, erro: lido.error.issues[0]?.message ?? 'Confira o que foi preenchido.' };
  let intervaloDias: number | null = null;
  if (lido.data.modo === 'DIAS') {
    intervaloDias = Number(lido.data.dias);
    if (!Number.isInteger(intervaloDias) || intervaloDias < 1 || intervaloDias > 730) return { ok: false, erro: 'Diga de quantos em quantos dias (1 a 730).' };
  }
  await criarPlano({ trilheiro: lido.data.trilheiro, nome: lido.data.nome, intervaloDias }, ator);
  atualizar();
  return { ok: true, mensagem: 'Preventiva cadastrada.', quando: Date.now() };
}

export async function desativarPlanoAction(formData: FormData): Promise<void> {
  const ator = await requireManutencao();
  if (!podeAtender(ator.role)) return;
  const id = idSchema.safeParse(formData.get('id'));
  if (!id.success) return;
  await desativarPlano(id.data);
  atualizar();
}

const feitaSchema = z.object({
  planoId: idSchema,
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.'),
  feitoPor: z.string().trim().min(2, 'Diga quem fez.').max(120, 'Texto muito longo.'),
  tempo: z.string().trim().max(20),
  observacao: z.string().trim().max(500, 'Texto muito longo.'),
});

export async function registrarPreventivaAction(_prev: ResultadoManut | null, formData: FormData): Promise<ResultadoManut> {
  const ator = await requireManutencao();
  if (!podeAtender(ator.role)) return { ok: false, erro: 'Só a manutenção registra preventivas.' };
  const lido = feitaSchema.safeParse(Object.fromEntries(['planoId', 'data', 'feitoPor', 'tempo', 'observacao'].map((k) => [k, String(formData.get(k) ?? '')])));
  if (!lido.success) return { ok: false, erro: lido.error.issues[0]?.message ?? 'Confira o que foi preenchido.' };
  if (lido.data.data > hojeSP()) return { ok: false, erro: 'A data não pode ser no futuro.' };
  const minutos = lerMinutos(lido.data.tempo);
  if (minutos !== null && (Number.isNaN(minutos) || minutos > 24 * 60 * 7)) return { ok: false, erro: 'Tempo inválido. Escreva como 2h30, 45 ou 1h.' };
  const r = await registrarPreventiva(
    { planoId: lido.data.planoId, data: lido.data.data, feitoPor: lido.data.feitoPor, minutos, observacao: lido.data.observacao || null },
    ator,
  );
  if (!r.ok) return { ok: false, erro: r.erro };
  atualizar();
  return { ok: true, mensagem: 'Preventiva registrada.', quando: Date.now() };
}

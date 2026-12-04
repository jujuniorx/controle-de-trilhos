'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { salvarEscalaDoMes } from '@/lib/services/usina';
import { lerMudanca, mesValido } from '@/lib/usina/escala';
import { listarSituacoes, salvarSituacao, mudarAtivaSituacao, apagarSituacao } from '@/lib/services/situacoesEscala';

export interface ResultadoEscala {
  ok: boolean;
  erro?: string;
}

function atualizar() {
  revalidatePath('/admin/escala');
}

export async function salvarEscalaAction(_: ResultadoEscala | undefined, formData: FormData): Promise<ResultadoEscala> {
  await requireAdmin();
  const mes = String(formData.get('mes') ?? '');
  if (!mesValido(mes)) return { ok: false, erro: 'Mês inválido.' };
  let bruto: unknown;
  try {
    bruto = JSON.parse(String(formData.get('dados') ?? '{}'));
  } catch {
    return { ok: false, erro: 'Não foi possível ler a escala. Recarregue a página e tente de novo.' };
  }
  const permitidos = new Set((await listarSituacoes()).map((x) => x.codigo));
  await salvarEscalaDoMes(mes, lerMudanca(mes, bruto, permitidos));
  atualizar();
  return { ok: true };
}

/** Cria ou edita uma situação (nome, letra e cor). */
export async function salvarSituacaoAction(dados: { codigo?: string; nome: string; letra: string; cor: string }): Promise<ResultadoEscala> {
  await requireAdmin();
  const r = await salvarSituacao(dados);
  if (r.ok) atualizar();
  return r;
}

export async function mudarAtivaSituacaoAction(codigo: string, ativa: boolean): Promise<ResultadoEscala> {
  await requireAdmin();
  const r = await mudarAtivaSituacao(String(codigo), Boolean(ativa));
  if (r.ok) atualizar();
  return r;
}

export async function apagarSituacaoAction(codigo: string): Promise<ResultadoEscala> {
  await requireAdmin();
  const r = await apagarSituacao(String(codigo));
  if (r.ok) atualizar();
  return r;
}

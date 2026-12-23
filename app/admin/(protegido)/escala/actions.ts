'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { salvarEscalaDoMes } from '@/lib/services/usina';
import { lerMudanca, mesValido } from '@/lib/usina/escala';
import { listarSituacoes, salvarSituacao, mudarAtivaSituacao, apagarSituacao } from '@/lib/services/situacoesEscala';
import { listarLinhas, editarLinhas, type PedidoLinhas } from '@/lib/services/linhasEscala';

export interface ResultadoEscala {
  ok: boolean;
  erro?: string;
  /** Versão do mês depois de salvar. */
  versao?: string;
  /** Alguém salvou depois que a tela abriu: nada foi gravado. */
  conflito?: boolean;
}

function atualizar() {
  revalidatePath('/admin/escala');
}

export async function salvarEscalaAction(_: ResultadoEscala | undefined, formData: FormData): Promise<ResultadoEscala> {
  const sessao = await requireAdmin();
  const mes = String(formData.get('mes') ?? '');
  if (!mesValido(mes)) return { ok: false, erro: 'Mês inválido.' };
  let bruto: unknown;
  try {
    bruto = JSON.parse(String(formData.get('dados') ?? '{}'));
  } catch {
    return { ok: false, erro: 'Não foi possível ler a escala. Recarregue a página e tente de novo.' };
  }
  const [situacoes, linhas] = await Promise.all([listarSituacoes(), listarLinhas()]);
  const permitidos = new Set(situacoes.map((x) => x.codigo));
  const base = formData.get('versao');
  const r = await salvarEscalaDoMes(mes, lerMudanca(mes, bruto, permitidos, new Set(linhas.itens.map((i) => i.id))), {
    base: typeof base === 'string' ? base : undefined,
    por: sessao.nome,
  });
  if (!r.ok) {
    const quem = r.conflito.por || 'Outra pessoa';
    const hora = r.conflito.versao
      ? new Date(r.conflito.versao).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })
      : '';
    return {
      ok: false,
      conflito: true,
      erro: `Não foi salvo: ${quem} salvou a escala${hora ? ` às ${hora}` : ''}, depois que você abriu esta tela. Carregue a versão nova e refaça a sua parte.`,
    };
  }
  atualizar();
  return { ok: true, versao: r.versao };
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
  const sessao = await requireAdmin();
  const r = await apagarSituacao(String(codigo), sessao.nome);
  if (r.ok) atualizar();
  return r;
}

/** Grupos e linhas da escala: criar, renomear, mover, desativar e apagar. */
export async function editarLinhasAction(pedido: PedidoLinhas): Promise<ResultadoEscala> {
  const sessao = await requireAdmin();
  const r = await editarLinhas(pedido, sessao.nome);
  if (r.ok) atualizar();
  return r;
}

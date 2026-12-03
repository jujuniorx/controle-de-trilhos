'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { pesoSucataRealSchema } from '@/lib/validation/conferencia';
import { informarPesoSucataReal, conferirRecebimento, informarEquipeGeracao, ConferenciaError, type EquipeGeracaoConferencia } from '@/lib/services/conferencia';
import { enviarDocumentoPesagem, obterUrlTemporariaDocumento, DocumentoPesagemError } from '@/lib/services/documentoPesagem';
import { informarNumeroDocumentoRemetido } from '@/lib/services/remetido';
import { ErroRegraNegocio } from '@/lib/services/errors';
import { NF_REGEX, MSG_NF_INVALIDA } from '@/lib/validation/recebimento';
import { editarDadosRecebimentoSchema, type EditarDadosRecebimentoEntrada } from '@/lib/validation/recebimentoEdicao';
import { editarDadosRecebimento } from '@/lib/services/recebimentoEdicao';

export interface AcaoResultado {
  ok: boolean;
  erro?: string;
}

export interface AcaoUrlResultado {
  ok: boolean;
  url?: string;
  erro?: string;
}

async function usuarioAtual() {
  const { userId } = await requireAdmin();
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  return { userId, nome: user.nome };
}

function mensagemErro(erro: unknown): string {
  if (erro instanceof ConferenciaError || erro instanceof DocumentoPesagemError) return erro.message;
  return 'Não foi possível concluir a ação. Tente novamente.';
}

export async function informarPesoSucataAction(movimentacaoId: string, peso: number): Promise<AcaoResultado> {
  const parsed = pesoSucataRealSchema.safeParse(peso);
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Peso inválido.' };
  }

  const usuario = await usuarioAtual();
  try {
    await informarPesoSucataReal(movimentacaoId, parsed.data, usuario);
    return { ok: true };
  } catch (erro) {
    return { ok: false, erro: mensagemErro(erro) };
  }
}

/** Corrige a NF principal do recebimento. Se já estava conferido, a conferência é reaberta (mesma regra do resto). */
export async function informarNumeroDocumentoRecebimentoAction(movimentacaoId: string, numeroDocumento: string): Promise<AcaoResultado> {
  // Em branco = deixar sem NF (sem apagar o recebimento). Admin-only, como o resto da tela.
  const nf = numeroDocumento.trim();
  if (nf !== '' && !NF_REGEX.test(nf)) return { ok: false, erro: MSG_NF_INVALIDA };
  const { userId } = await requireAdmin();
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  try {
    await informarNumeroDocumentoRemetido(movimentacaoId, nf === '' ? null : nf, { userId, nome: user.nome });
    return { ok: true };
  } catch (erro) {
    return { ok: false, erro: erro instanceof ErroRegraNegocio ? erro.message : 'Não foi possível salvar a nota fiscal.' };
  }
}

/** Corrige data, origem, transporte, placas, responsável e observação. Admin-only; reabre a conferência se já estava conferido. */
export async function editarDadosRecebimentoAction(movimentacaoId: string, dados: EditarDadosRecebimentoEntrada): Promise<AcaoResultado> {
  const usuario = await usuarioAtual();
  const parsed = editarDadosRecebimentoSchema.safeParse(dados);
  if (!parsed.success) return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' };
  try {
    await editarDadosRecebimento(movimentacaoId, parsed.data, usuario);
    return { ok: true };
  } catch (erro) {
    return { ok: false, erro: erro instanceof ErroRegraNegocio ? erro.message : 'Não foi possível salvar os dados.' };
  }
}

/** Equipe da geração escolhida pelo admin conforme o papel que veio com a nota. */
export async function informarEquipeGeracaoAction(movimentacaoId: string, equipe: EquipeGeracaoConferencia): Promise<AcaoResultado> {
  const usuario = await usuarioAtual();
  try {
    await informarEquipeGeracao(movimentacaoId, equipe, usuario);
    revalidatePath(`/admin/recebimentos/${movimentacaoId}`);
    revalidatePath('/admin/pendencias');
    return { ok: true };
  } catch (erro) {
    return { ok: false, erro: mensagemErro(erro) };
  }
}

export async function conferirRecebimentoAction(movimentacaoId: string): Promise<AcaoResultado> {
  const usuario = await usuarioAtual();
  try {
    await conferirRecebimento(movimentacaoId, usuario);
    return { ok: true };
  } catch (erro) {
    return { ok: false, erro: mensagemErro(erro) };
  }
}

export async function enviarDocumentoPesagemAction(movimentacaoId: string, formData: FormData): Promise<AcaoResultado> {
  const usuario = await usuarioAtual();

  const arquivo = formData.get('arquivo');
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return { ok: false, erro: 'Selecione um arquivo antes de enviar.' };
  }

  try {
    const bytes = Buffer.from(await arquivo.arrayBuffer());
    await enviarDocumentoPesagem(movimentacaoId, { nomeOriginal: arquivo.name, contentType: arquivo.type, bytes }, usuario);
    return { ok: true };
  } catch (erro) {
    return { ok: false, erro: mensagemErro(erro) };
  }
}

export async function obterUrlDocumentoAction(anexoId: string): Promise<AcaoUrlResultado> {
  await usuarioAtual();
  try {
    const url = await obterUrlTemporariaDocumento(anexoId);
    return { ok: true, url };
  } catch (erro) {
    return { ok: false, erro: mensagemErro(erro) };
  }
}

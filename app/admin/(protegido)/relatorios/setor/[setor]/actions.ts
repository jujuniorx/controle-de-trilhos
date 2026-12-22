'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { ehSetor } from '@/lib/services/relatorioSetor';
import { salvarCausaEstaleiro } from '@/lib/services/relatorioEstaleiro';
import { salvarMotivoGeracao } from '@/lib/services/relatorioGeracao';
import { salvarMotivoCaminhao } from '@/lib/services/relatorioCaminhoes';
import { ehMotivoCaminhao } from '@/lib/domain/caminhaoMotivos';
import { CODIGOS_CAMINHAO } from '@/lib/config/padroes';
import { EQUIPES_GERACAO, ehMotivoGeracao } from '@/lib/domain/geracaoMotivos';
import { informarEquipeGeracao, type EquipeGeracaoConferencia } from '@/lib/services/conferencia';
import { ehCausaEstaleiro, type CausaEstaleiro } from '@/lib/domain/estaleiroCausas';
import { ehIsoValido } from '@/lib/usina/periodo';
import { salvarObservacaoRelatorio } from '@/lib/services/observacaoRelatorio';

/** Salva a observação que sai na imagem do relatório do setor, para o ano escolhido. */
export async function salvarObservacaoRelatorioAction(setor: string, ano: number, texto: string): Promise<{ ok: boolean; erro?: string }> {
  const { nome } = await requireAdmin();
  if (!ehSetor(setor) || !Number.isInteger(ano) || ano < 2020 || ano > 2100) return { ok: false, erro: 'Relatório inválido.' };
  if (texto.length > 500) return { ok: false, erro: 'A observação pode ter até 500 caracteres.' };
  try {
    await salvarObservacaoRelatorio(setor, ano, texto, nome);
    revalidatePath(`/admin/relatorios/setor/${setor}`);
    return { ok: true };
  } catch (erro) {
    console.error('Erro ao salvar observação do relatório:', erro);
    return { ok: false, erro: 'Não foi possível salvar. Tente de novo.' };
  }
}

/** Troca a causa de um dia do estaleiro. Vazio volta para a leitura automática. */
export async function salvarCausaEstaleiroAction(data: string, motivo: string): Promise<{ ok: boolean; erro?: string }> {
  const { nome } = await requireAdmin();
  if (!ehIsoValido(data) || (motivo !== '' && !ehCausaEstaleiro(motivo))) return { ok: false, erro: 'Causa inválida.' };
  try {
    await salvarCausaEstaleiro(data, motivo === '' ? null : (motivo as CausaEstaleiro), nome);
    revalidatePath('/admin/relatorios/setor/estaleiro');
    return { ok: true };
  } catch (erro) {
    console.error('Erro ao salvar a causa do estaleiro:', erro);
    return { ok: false, erro: 'Não foi possível salvar. Tente de novo.' };
  }
}

/** Troca o motivo do dia de uma equipe da geração. Vazio volta para a leitura do lançamento. */
export async function salvarMotivoGeracaoAction(data: string, equipe: string, motivo: string): Promise<{ ok: boolean; erro?: string }> {
  const { nome } = await requireAdmin();
  if (!ehIsoValido(data) || !EQUIPES_GERACAO.some((e) => e.codigo === equipe) || (motivo !== '' && !ehMotivoGeracao(motivo))) return { ok: false, erro: 'Motivo inválido.' };
  try {
    await salvarMotivoGeracao(data, equipe, ehMotivoGeracao(motivo) ? motivo : null, nome);
    revalidatePath('/admin/relatorios/setor/geracao');
    return { ok: true };
  } catch (erro) {
    console.error('Erro ao salvar o motivo da geração:', erro);
    return { ok: false, erro: 'Não foi possível salvar. Tente de novo.' };
  }
}

/** Informa de qual equipe veio um recebimento, direto do relatório da geração. */
export async function salvarEquipeRecebimentoAction(id: string, equipe: string): Promise<{ ok: boolean; erro?: string }> {
  const { userId, nome } = await requireAdmin();
  try {
    await informarEquipeGeracao(id, equipe as EquipeGeracaoConferencia, { userId, nome });
    revalidatePath('/admin/relatorios/setor/geracao');
    return { ok: true };
  } catch (erro) {
    console.error('Erro ao salvar a equipe do recebimento:', erro);
    return { ok: false, erro: 'Não foi possível salvar. Tente de novo.' };
  }
}

/** Troca o motivo de um dia sem solda de um caminhão. Vazio volta para a leitura do lançamento. */
export async function salvarMotivoCaminhaoAction(data: string, caminhao: string, motivo: string): Promise<{ ok: boolean; erro?: string }> {
  const { nome } = await requireAdmin();
  if (!ehIsoValido(data) || !CODIGOS_CAMINHAO.includes(caminhao) || (motivo !== '' && !ehMotivoCaminhao(motivo))) return { ok: false, erro: 'Motivo inválido.' };
  try {
    await salvarMotivoCaminhao(data, caminhao, ehMotivoCaminhao(motivo) ? motivo : null, nome);
    revalidatePath('/admin/relatorios/setor/caminhoes');
    return { ok: true };
  } catch (erro) {
    console.error('Erro ao salvar o motivo do caminhão:', erro);
    return { ok: false, erro: 'Não foi possível salvar. Tente de novo.' };
  }
}

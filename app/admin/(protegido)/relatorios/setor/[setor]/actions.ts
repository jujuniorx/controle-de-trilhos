'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { ehSetor } from '@/lib/services/relatorioSetor';
import { salvarCausaEstaleiro } from '@/lib/services/relatorioEstaleiro';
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

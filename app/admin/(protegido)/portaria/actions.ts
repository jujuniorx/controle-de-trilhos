'use server';

import { guardarNaLixeira } from '@/lib/services/descarte';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { registrarAuditoria } from '@/lib/services/auditoria';

type Resultado = { ok: boolean; erro?: string };

/** Apaga de vez uma chegada lançada pela Portaria (cadastrada errado, duplicada). Qualquer usuário do admin. */
export async function apagarChegadaAction(id: string): Promise<Resultado> {
  const sessao = await requireAdmin();
  try {
    const c = await prisma.$transaction(async (tx) => {
      const chegada = await tx.chegadaCaminhao.findUniqueOrThrow({ where: { id } });
      await guardarNaLixeira(tx, {
        tipo: 'Chegada da Portaria',
        rotulo: [chegada.placaCarreta ?? chegada.placaCavalo ?? chegada.motoristaNome, chegada.origem].filter(Boolean).join(' · ') || 'Chegada',
        por: sessao.nome,
        passos: [{ acao: 'criar', modelo: 'ChegadaCaminhao', registros: [chegada] }],
      });
      return tx.chegadaCaminhao.delete({ where: { id } });
    });
    await registrarAuditoria(sessao, 'Chegada da Portaria apagada', `${c.placaCarreta ?? c.placaCavalo ?? c.motoristaNome ?? 'sem identificação'} (${c.origem ?? 'sem origem'})`);
  } catch (e) {
    console.error('Falha ao apagar chegada', e);
    return { ok: false, erro: 'Não foi possível apagar. Nada foi alterado.' };
  }
  revalidatePath('/admin/portaria');
  revalidatePath('/portaria/recebimentos');
  return { ok: true };
}

/** Limpa o que a Portaria preencheu num remetido (motorista, placas, liberação, observação). Só o dono. */
export async function limparDadosPortariaAction(id: string): Promise<Resultado> {
  const sessao = await requireAdmin();
  if (sessao.role !== 'DONO') return { ok: false, erro: 'Só o dono do sistema pode apagar dados da Portaria.' };
  try {
    const m = await prisma.$transaction(async (tx) => {
      const antes = await tx.movimentacao.findUniqueOrThrow({
        where: { id },
        select: { destino: true, transportadora: true, motoristaNome: true, motoristaTelefone: true, placaCavalo: true, placaCarreta: true, capacidadeCarga: true, observacaoPortaria: true, carretaLiberadaEm: true, carretaLiberadaPor: true, chegadaPortariaEm: true, chegadaPortariaPor: true, saidaPortariaEm: true, saidaPortariaPor: true },
      });
      const { destino, ...dados } = antes;
      await guardarNaLixeira(tx, {
        tipo: 'Dados da Portaria',
        rotulo: [destino, antes.placaCarreta ?? antes.placaCavalo, antes.motoristaNome].filter(Boolean).join(' · ') || 'Remetido',
        por: sessao.nome,
        passos: [{ acao: 'atualizar', modelo: 'Movimentacao', id, dados }],
      });
      return tx.movimentacao.update({
      where: { id },
      data: {
        transportadora: null,
        motoristaNome: null,
        motoristaTelefone: null,
        placaCavalo: null,
        placaCarreta: null,
        capacidadeCarga: null,
        observacaoPortaria: null,
        carretaLiberadaEm: null,
        carretaLiberadaPor: null,
        chegadaPortariaEm: null,
        chegadaPortariaPor: null,
        saidaPortariaEm: null,
        saidaPortariaPor: null,
      },
      });
    });
    await registrarAuditoria(sessao, 'Dados da Portaria apagados', `Remetido ${m.destino ?? m.id}: motorista, placas, horários e observação da Portaria`);
  } catch (e) {
    console.error('Falha ao limpar dados da Portaria', e);
    return { ok: false, erro: 'Não foi possível apagar. Nada foi alterado.' };
  }
  revalidatePath('/admin/portaria');
  revalidatePath('/portaria');
  return { ok: true };
}

import { describe, it, expect, afterAll, beforeAll } from 'vitest';
import { prisma } from '@/lib/db';
import { adicionarMedicao, editarMedicao, removerMedicao } from '@/lib/services/medicoes';
import { restaurarDescartado } from '@/lib/services/descarte';
import { excluirMovimentacao } from '@/lib/services/excluirMovimentacao';
import { restaurarMovimentacao } from '@/lib/services/lixeira';

const MARCADOR = 'TESTE-INTEGRACAO-PESO';
let ator = { userId: '', nome: 'Teste Peso' };

beforeAll(async () => {
  await prisma.fatorPerfil.upsert({ where: { perfil: 'TR60' }, create: { perfil: 'TR60', fator: 0.06 }, update: { fator: 0.06 } });
  const u = await prisma.user.create({
    data: { nome: ator.nome, email: `${MARCADOR}-${Date.now()}@teste.local`, senhaHash: 'x', role: 'ADMIN' },
  });
  ator = { userId: u.id, nome: u.nome };
});

afterAll(async () => {
  const ids = (await prisma.movimentacao.findMany({ where: { origem: MARCADOR }, select: { id: true } })).map((m) => m.id);
  for (const id of ids) await excluirMovimentacao(id, ator);
  await prisma.movimentacaoExcluida.deleteMany({ where: { rotulo: { contains: MARCADOR } } });
});

async function criar() {
  return prisma.movimentacao.create({
    data: {
      clientId: crypto.randomUUID(),
      tipo: 'RECEBIMENTO',
      tipoDocumento: 'NF',
      tipoTransporte: 'CAMINHAO',
      origem: MARCADOR,
      responsavelPatio: 'Teste',
      dataMovimentacao: new Date('2026-12-01T00:00:00'),
      status: 'CONFERIDO',
      grupos: {
        create: {
          clientId: crypto.randomUUID(),
          perfil: 'TR60',
          tipoMaterial: 'NOVO',
          metrosTotal: 24,
          pesoCalculado: 1.44,
          medicoes: { create: { clientId: crypto.randomUUID(), modo: 'INDIVIDUAL', quantidade: 2, comprimento: 12, metros: 24 } },
        },
      },
    },
    include: { grupos: { include: { medicoes: true } } },
  });
}

const ler = (id: string) => prisma.movimentacao.findUniqueOrThrow({ where: { id }, include: { grupos: true, historico: true } });
const peso = async (id: string) => Number((await ler(id)).grupos[0].pesoCalculado);
const conferir = (id: string) => prisma.movimentacao.update({ where: { id }, data: { status: 'CONFERIDO' } });

describe('medições recalculam o peso', () => {
  it('editar, acrescentar, apagar e restaurar recalculam e reabrem a conferência', async () => {
    const mov = await criar();
    const grupo = mov.grupos[0];
    const primeira = grupo.medicoes[0];

    await editarMedicao(mov.id, primeira.id, ator, { quantidade: 3, comprimento: 12 });
    expect(await peso(mov.id)).toBe(2.16);
    expect((await ler(mov.id)).status).toBe('PENDENTE_CONFERENCIA');

    await conferir(mov.id);
    const nova = await adicionarMedicao(mov.id, ator, { grupoId: grupo.id, quantidade: 1, comprimento: 10 });
    expect(await peso(mov.id)).toBe(2.76);
    expect((await ler(mov.id)).status).toBe('PENDENTE_CONFERENCIA');

    await conferir(mov.id);
    await removerMedicao(mov.id, nova.id, ator);
    expect(await peso(mov.id)).toBe(2.16);
    expect((await ler(mov.id)).status).toBe('PENDENTE_CONFERENCIA');

    await conferir(mov.id);
    const item = await prisma.itemDescartado.findFirstOrThrow({ where: { restauradoEm: null }, orderBy: { excluidoEm: 'desc' } });
    await restaurarDescartado(item.id, ator);
    expect(await peso(mov.id)).toBe(2.76);
    const fim = await ler(mov.id);
    expect(fim.status).toBe('PENDENTE_CONFERENCIA');
    expect(fim.historico.filter((h) => h.acao === 'REABERTURA')).toHaveLength(4);
  });

  it('restaura cópia antiga da lixeira que ainda tem o CPF do motorista', async () => {
    const mov = await criar();
    await excluirMovimentacao(mov.id, ator);
    const item = await prisma.movimentacaoExcluida.findFirstOrThrow({ where: { movimentacaoId: mov.id } });
    await prisma.movimentacaoExcluida.update({
      where: { id: item.id },
      data: { dados: { ...(item.dados as object), motoristaCpf: null } },
    });
    await restaurarMovimentacao(item.id, ator);
    expect((await ler(mov.id)).grupos).toHaveLength(1);
  });
});

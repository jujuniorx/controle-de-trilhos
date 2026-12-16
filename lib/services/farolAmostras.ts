import { prisma } from '@/lib/db';
import { parametros } from '@/lib/services/configuracao';

async function regrasDoFarol() {
  const p = await parametros();
  return { ciclo: p.farolCiclo, amarelo: p.farolAmarelo, vermelho: p.farolVermelho };
}
import { codigoAmostra, montarFarol, proximoAlvo, validarEtapa, validarRetirada, type AmostraEtapas, type EtapaAmostra, type FarolServidor, type SerieAmostra } from '@/lib/domain/farolAmostras';

export type { FarolServidor };

const dataUTC = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** Ponto aberto da série: a menor amostra ainda não retirada (e não marcada como não retirada). */
async function alvoAberto(serie: SerieAmostra): Promise<number | null> {
  const aberta = await prisma.amostraSolda.findFirst({
    where: { serie, retiradaEm: null, naoRetirada: false },
    orderBy: { alvo: 'asc' },
    select: { alvo: true },
  });
  if (aberta) return aberta.alvo;
  const ultima = await prisma.amostraSolda.findFirst({ where: { serie }, orderBy: { alvo: 'desc' }, select: { alvo: true } });
  return ultima ? proximoAlvo(ultima.alvo, (await regrasDoFarol()).ciclo) : null;
}

/** null quando o farol ainda não foi configurado. */
export async function carregarFarol(hojeIso: string): Promise<FarolServidor | null> {
  const cfg = await prisma.farolConfig.findUnique({ where: { id: 'farol' } });
  if (!cfg) return null;
  const [dias, alvo020, alvo150] = await Promise.all([
    prisma.estaleiroDia.findMany({
      where: { data: { gt: cfg.dataReferencia } },
      select: { data: true, soldas: true, cortes: true },
      orderBy: { data: 'asc' },
    }),
    alvoAberto('S020'),
    alvoAberto('S150'),
  ]);
  if (alvo020 == null || alvo150 == null) return null;
  const hoje = dataUTC(hojeIso).getTime();
  const total = (d: { soldas: number | null; cortes: number | null }) => (d.soldas ?? 0) + (d.cortes ?? 0);
  const antes = dias.filter((d) => d.data.getTime() < hoje);
  const deHoje = dias.find((d) => d.data.getTime() === hoje);
  // Média: últimos dias com produção, olhando também o histórico antes da data de referência.
  const recentes = await prisma.estaleiroDia.findMany({
    where: { data: { lt: dataUTC(hojeIso) } },
    select: { soldas: true, cortes: true },
    orderBy: { data: 'desc' },
    take: 60,
  });
  return montarFarol({
    contadorInicial: cfg.contadorInicial,
    somaAteOntem: antes.reduce((a, d) => a + total(d), 0),
    hojeSalvo: deHoje ? total(deHoje) : 0,
    alvosAbertos: { S020: alvo020, S150: alvo150 },
    diasRecentes: recentes.reverse().map((d) => ({ total: total(d) })),
    regras: await regrasDoFarol(),
  });
}

export async function registrarRetirada(p: {
  serie: SerieAmostra;
  data: string;
  soldaRetirada: number;
  perfil: string | null;
  baixoRelevo: string | null;
  soldaDoDia: number | null;
}): Promise<{ erro: string } | { ok: true }> {
  const alvo = await alvoAberto(p.serie);
  if (alvo == null) return { erro: 'O farol ainda não foi configurado.' };
  const anterior = await prisma.amostraSolda.findFirst({
    where: { serie: p.serie, soldaRetirada: { not: null } },
    orderBy: { alvo: 'desc' },
    select: { soldaRetirada: true },
  });
  const erro = validarRetirada({ soldaRetirada: p.soldaRetirada, soldaAnterior: anterior?.soldaRetirada ?? null });
  if (erro) return { erro };
  const dados = {
    retiradaEm: dataUTC(p.data),
    soldaRetirada: p.soldaRetirada,
    perfil: p.perfil,
    baixoRelevo: p.baixoRelevo,
    soldaDoDia: p.soldaDoDia,
    codigo: codigoAmostra(p.soldaDoDia, p.data),
  };
  const seguinte = proximoAlvo(alvo, (await regrasDoFarol()).ciclo);
  await prisma.$transaction([
    prisma.amostraSolda.upsert({ where: { serie_alvo: { serie: p.serie, alvo } }, create: { serie: p.serie, alvo, ...dados }, update: dados }),
    prisma.amostraSolda.upsert({
      where: { serie_alvo: { serie: p.serie, alvo: seguinte } },
      create: { serie: p.serie, alvo: seguinte },
      update: {},
    }),
  ]);
  return { ok: true };
}

/** Desfaz uma retirada lançada por engano: a amostra volta a ficar aberta e a seguinte (ainda vazia) sai. */
export async function desfazerRetirada(id: string): Promise<void> {
  const a = await prisma.amostraSolda.findUnique({ where: { id } });
  if (!a) return;
  await prisma.$transaction([
    prisma.amostraSolda.update({
      where: { id },
      data: { retiradaEm: null, soldaRetirada: null, perfil: null, baixoRelevo: null, soldaDoDia: null, codigo: null },
    }),
    // A seguinte ainda vazia (o ciclo pode ter mudado desde a retirada: vale qualquer ponto depois deste).
    prisma.amostraSolda.deleteMany({ where: { serie: a.serie, alvo: { gt: a.alvo }, retiradaEm: null, enviadaEm: null } }),
  ]);
}

export interface AmostraLista extends AmostraEtapas {
  id: string;
  serie: SerieAmostra;
  alvo: number;
  codigo: string | null;
  soldaRetirada: number | null;
  perfil: string | null;
  baixoRelevo: string | null;
  soldaDoDia: number | null;
  naoRetirada: boolean;
}

const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

/** Todas as amostras, das mais novas para as mais antigas (as abertas, sem retirada, ficam de fora). */
export async function listarAmostras(): Promise<AmostraLista[]> {
  const linhas = await prisma.amostraSolda.findMany({
    where: { OR: [{ retiradaEm: { not: null } }, { naoRetirada: true }] },
    orderBy: [{ alvo: 'desc' }, { serie: 'desc' }],
  });
  return linhas.map((a) => ({
    id: a.id,
    serie: a.serie as SerieAmostra,
    alvo: a.alvo,
    codigo: a.codigo,
    soldaRetirada: a.soldaRetirada,
    perfil: a.perfil,
    baixoRelevo: a.baixoRelevo,
    soldaDoDia: a.soldaDoDia,
    naoRetirada: a.naoRetirada,
    laboratorio: a.laboratorio,
    numeroLaudo: a.numeroLaudo,
    retiradaEm: iso(a.retiradaEm),
    enviadaEm: iso(a.enviadaEm),
    laudoEm: iso(a.laudoEm),
    validadaEm: iso(a.validadaEm),
    armazenadaEm: iso(a.armazenadaEm),
  }));
}

const CAMPO: Record<EtapaAmostra, 'enviadaEm' | 'laudoEm' | 'validadaEm' | 'armazenadaEm'> = {
  enviada: 'enviadaEm', laudo: 'laudoEm', validada: 'validadaEm', armazenada: 'armazenadaEm',
};

export async function marcarEtapa(id: string, etapa: EtapaAmostra, data: string, extra: { laboratorio?: string; numeroLaudo?: string }): Promise<string | null> {
  const a = await prisma.amostraSolda.findUnique({ where: { id } });
  if (!a) return 'Amostra não encontrada.';
  const erro = validarEtapa({
    retiradaEm: iso(a.retiradaEm), enviadaEm: iso(a.enviadaEm), laudoEm: iso(a.laudoEm), validadaEm: iso(a.validadaEm),
    armazenadaEm: iso(a.armazenadaEm), laboratorio: a.laboratorio, numeroLaudo: a.numeroLaudo,
  }, etapa, extra);
  if (erro) return erro;
  await prisma.amostraSolda.update({
    where: { id },
    data: {
      [CAMPO[etapa]]: dataUTC(data),
      ...(etapa === 'enviada' ? { laboratorio: extra.laboratorio } : {}),
      ...(etapa === 'laudo' ? { numeroLaudo: extra.numeroLaudo?.trim() } : {}),
    },
  });
  return null;
}

/** Escritório corrige os dados da amostra (código, laudo, perfil, baixo relevo). */
export async function salvarDadosAmostra(id: string, d: { codigo: string | null; numeroLaudo: string | null; perfil: string | null; baixoRelevo: string | null }): Promise<void> {
  await prisma.amostraSolda.update({ where: { id }, data: d });
}

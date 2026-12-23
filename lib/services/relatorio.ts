import { estacaoPorSigla, siglasDoNome } from '@/lib/domain/estacoes';
import type { Prisma } from '@prisma/client';
import { filtroDataQueVale } from '@/lib/domain/dataQueVale';
import { prisma } from '@/lib/db';
import { arredondar3 } from '@/lib/domain/regras';
import { normalizarLocal } from '@/lib/domain/local';
import type { FiltrosRelatorioInput } from '@/lib/validation/relatorio';

export type MovimentacaoRelatorio = Prisma.MovimentacaoGetPayload<{
  include: { grupos: { include: { medicoes: true } }; remetidoDetalhe: true };
}>;

function montarWhere(filtros: FiltrosRelatorioInput): Prisma.MovimentacaoWhereInput {
  const where: Prisma.MovimentacaoWhereInput = {};

  if (filtros.tipo) where.tipo = filtros.tipo;
  if (filtros.status) where.status = filtros.status;
  if (filtros.numeroDocumento) {
    // Acha tanto pela NF principal quanto pelas NFs extras do mesmo carregamento.
    where.AND = [
      { OR: [{ numeroDocumento: { contains: filtros.numeroDocumento } }, { numerosDocumentoExtras: { has: filtros.numeroDocumento } }] },
    ];
  }

  if (filtros.placa) {
    // Procura em cavalo e nas duas carretas (busca parcial).
    where.AND = [
      ...((where.AND as Prisma.MovimentacaoWhereInput[] | undefined) ?? []),
      {
        OR: [
          { placaCavalo: { contains: filtros.placa } },
          { placaCarreta: { contains: filtros.placa } },
          { placaCarreta2: { contains: filtros.placa } },
        ],
      },
    ];
  }

  if (filtros.origemDestino) {
    // Locais são gravados em MAIÚSCULAS (normalizarLocal). O ILIKE sozinho pode não casar
    // "rondonópolis" com "RONDONÓPOLIS" conforme a collation do banco, então também busca
    // pelo texto já padronizado — e continua achando os registros antigos (grafia original).
    const padronizado = normalizarLocal(filtros.origemDestino);
    const daSigla = estacaoPorSigla(padronizado);
    const equivalentes = [...siglasDoNome(padronizado), ...(daSigla ? [normalizarLocal(daSigla.nome)] : [])];
    where.OR = [
      { origem: { contains: filtros.origemDestino, mode: 'insensitive' } },
      { destino: { contains: filtros.origemDestino, mode: 'insensitive' } },
      { origem: { contains: padronizado } },
      { destino: { contains: padronizado } },
      // Caminhão grava a cidade e vagão grava a sigla da estação: a busca por um acha o outro.
      ...equivalentes.flatMap((l) => [{ origem: l }, { destino: l }]),
    ];
  }

  if (filtros.dataInicio || filtros.dataFim) {
    // Recebimento conta pela data de carregamento; remetido pela do envio (ver dataQueVale).
    const intervalo = {
      ...(filtros.dataInicio ? { gte: new Date(`${filtros.dataInicio}T00:00:00`) } : {}),
      ...(filtros.dataFim ? { lte: new Date(`${filtros.dataFim}T23:59:59`) } : {}),
    };
    where.AND = [...((where.AND as Prisma.MovimentacaoWhereInput[] | undefined) ?? []), filtroDataQueVale(intervalo)];
  }

  if (filtros.perfil || filtros.material || filtros.classificacao) {
    where.grupos = {
      some: {
        ...(filtros.perfil ? { perfil: filtros.perfil } : {}),
        ...(filtros.material ? { tipoMaterial: filtros.material } : {}),
        // G1/G2/G3 só existem em reemprego
        ...(filtros.classificacao ? { tipoMaterial: 'REEMPREGO' as const, classificacao: filtros.classificacao } : {}),
      },
    };
  }

  return where;
}

export function buscarMovimentacoesRelatorio(filtros: FiltrosRelatorioInput): Promise<MovimentacaoRelatorio[]> {
  return prisma.movimentacao.findMany({
    where: montarWhere(filtros),
    include: { grupos: { include: { medicoes: true } }, remetidoDetalhe: true },
    orderBy: { createdAt: 'desc' },
  });
}

export interface ResumoRelatorio {
  carregamentos: number;
  pecas: number;
  metros: number;
  toneladas: number;
}

/**
 * Peso de um grupo para fins de relatório. SUCATA de Recebimento é tratada
 * fora desta função (ver pesoMovimentacao) porque seu peso real vive em
 * Movimentacao.pesoSucataReal, não no grupo — nunca pode se somar aos dois ao
 * mesmo tempo. Precedência informado > calculado, igual a todo o resto do
 * código que resolve o peso conhecido de um grupo de Remetido (ver
 * resumoPesoRemetido em lib/services/remetido.ts e o export Excel) — para
 * grupos de RECEBIMENTO é um no-op, já que pesoInformado nunca é gravado por
 * criarRecebimentoCaminhao (lib/services/movimentacao.ts).
 */
export function pesoConhecidoDoGrupo(grupo: MovimentacaoRelatorio['grupos'][number]): number {
  return Number(grupo.pesoInformado ?? grupo.pesoCalculado ?? 0);
}

/**
 * Peso total de UMA movimentação. Replica a precedência já usada em
 * resumoPeso() (lib/services/movimentacao.ts): para SUCATA de Recebimento,
 * o peso real (pesoSucataReal) substitui a estimativa do grupo quando
 * presente — nunca soma os dois (bug corrigido na Task 7). Enquanto
 * pendente, a estimativa fica misturada ao total sem rótulo específico
 * nesta tela.
 */
export function pesoMovimentacao(mov: MovimentacaoRelatorio): number {
  let total = 0;
  for (const grupo of mov.grupos) {
    if (mov.tipo === 'RECEBIMENTO' && grupo.tipoMaterial === 'SUCATA') {
      if (mov.pesoSucataReal == null) total += pesoConhecidoDoGrupo(grupo);
      continue;
    }
    total += pesoConhecidoDoGrupo(grupo);
  }
  if (mov.tipo === 'RECEBIMENTO' && mov.pesoSucataReal != null) {
    total += Number(mov.pesoSucataReal);
  }
  return total;
}

export function resumoRelatorio(movimentacoes: MovimentacaoRelatorio[]): ResumoRelatorio {
  let pecas = 0;
  let metros = 0;
  let toneladas = 0;

  for (const mov of movimentacoes) {
    for (const grupo of mov.grupos) {
      for (const medicao of grupo.medicoes) pecas += medicao.quantidade;
      metros += Number(grupo.metrosTotal);
    }
    toneladas += pesoMovimentacao(mov);
  }

  return { carregamentos: movimentacoes.length, pecas, metros: arredondar3(metros), toneladas: arredondar3(toneladas) };
}

export interface Pendencias {
  aguardandoConferencia: MovimentacaoRelatorio[];
  remetidosAguardandoChegada: MovimentacaoRelatorio[];
  recebidosAguardandoPesoSucata: MovimentacaoRelatorio[];
}

/** Visão operacional fixa (não respeita os filtros da tela) — "o que está travado agora", para qualquer administrador. */
export async function listarPendencias(): Promise<Pendencias> {
  const include = { grupos: { include: { medicoes: true } }, remetidoDetalhe: true } as const;

  const [aguardandoConferencia, remetidosAguardandoChegada, recebidosAguardandoPesoSucata] = await Promise.all([
    prisma.movimentacao.findMany({ where: { status: 'PENDENTE_CONFERENCIA' }, include, orderBy: { dataMovimentacao: 'desc' } }),
    prisma.movimentacao.findMany({
      where: { tipo: 'REMETIDO', status: 'AGUARDANDO_CHEGADA' },
      include,
      orderBy: { id: 'desc' },
    }),
    prisma.movimentacao.findMany({
      where: { tipo: 'RECEBIMENTO', pesoSucataReal: null, grupos: { some: { tipoMaterial: 'SUCATA' } } },
      include,
      orderBy: { dataMovimentacao: 'desc' },
    }),
  ]);

  return { aguardandoConferencia, remetidosAguardandoChegada, recebidosAguardandoPesoSucata };
}

/** Ordem de exibição da lista: primeiro o que está travado (pendente, aguardando chegada), depois conferido. */
const ORDEM_SITUACAO: Record<string, number> = { PENDENTE_CONFERENCIA: 0, AGUARDANDO_CHEGADA: 1, CONFERIDO: 2 };

/** Lista do relatório: agrupada por situação e, dentro de cada grupo, da data mais recente para a mais antiga. */
export function ordenarPorSituacao<T extends { status: string; dataMovimentacao: Date | null; createdAt: Date }>(movs: T[]): T[] {
  const tempo = (d: Date | null, fallback: Date) => (d ?? fallback).getTime();
  return [...movs].sort((a, b) => {
    const porSituacao = (ORDEM_SITUACAO[a.status] ?? 9) - (ORDEM_SITUACAO[b.status] ?? 9);
    if (porSituacao !== 0) return porSituacao;
    return tempo(b.dataMovimentacao, b.createdAt) - tempo(a.dataMovimentacao, a.createdAt);
  });
}

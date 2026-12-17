import { enviarAvisoPush } from '@/lib/services/push';
import { localParaGravar } from '@/lib/services/locais';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { calcularMetros, calcularPeso, calcularPesoEstimado } from '@/lib/services/calculo';
import { arredondar3 } from '@/lib/domain/regras';
import { registrarHistorico } from '@/lib/services/historico';
import { randomUUID } from 'node:crypto';
import { MARCA_LABEL, type RecebimentoCaminhaoInput } from '@/lib/validation/recebimento';
import { METROS_BARRA_VAGAO, type ChegadaVagaoInput, type ChecklistVagaoInput } from '@/lib/validation/vagao';

/** Deriva o texto gravado em Grupo.fabricante a partir da marca fechada (ou do texto livre quando "OUTROS"). */
function resolverFabricante(
  grupo: Extract<RecebimentoCaminhaoInput['grupos'][number], { tipoMaterial: 'NOVO' }>,
): string | null {
  if (!grupo.marca) return null;
  return grupo.marca === 'OUTROS' ? grupo.fabricanteOutro ?? null : MARCA_LABEL[grupo.marca];
}

interface GrupoParaCriar {
  clientId: string;
  perfil: RecebimentoCaminhaoInput['grupos'][number]['perfil'];
  tipoMaterial: 'NOVO' | 'REEMPREGO' | 'SUCATA';
  classificacao: 'G1' | 'G2' | 'G3' | null;
  fabricante: string | null;
  metrosTotal: number;
  pesoCalculado: number | null;
  medicoes: {
    clientId: string;
    modo: 'INDIVIDUAL' | 'QTD_COMPRIMENTO';
    quantidade: number;
    comprimento: string | number;
    metros: string | number;
    classificacaoSC: 'SC1' | 'SC2' | 'SC3' | 'DIVERSOS' | 'JACARE' | null;
  }[];
}

async function prepararGrupos(input: RecebimentoCaminhaoInput): Promise<GrupoParaCriar[]> {
  const gruposParaCriar: GrupoParaCriar[] = [];

  for (const grupo of input.grupos) {
    const metrosPorMedicao = grupo.medicoes.map((m) => calcularMetros(m.quantidade, m.comprimento));
    const metrosTotal = metrosPorMedicao.reduce((a, b) => a + b, 0);

    if (grupo.tipoMaterial === 'SUCATA') {
      // Estimativa (metros x fator) — NUNCA pode bloquear o salvamento do Pátio.
      // Se o fator do perfil não estiver cadastrado, fica sem estimativa (null),
      // igual ao comportamento anterior a esta estimativa existir. O peso REAL
      // continua vivendo em Movimentacao.pesoSucataReal (ver resumoPeso()/conferirRecebimento()).
      const pesoCalculado = await calcularPesoEstimado(metrosTotal, grupo.perfil);
      gruposParaCriar.push({
        clientId: grupo.clientId,
        perfil: grupo.perfil,
        tipoMaterial: 'SUCATA',
        classificacao: null,
        fabricante: null,
        metrosTotal,
        pesoCalculado,
        medicoes: grupo.medicoes.map((m, i) => ({
          clientId: m.clientId,
          modo: m.modo,
          quantidade: m.quantidade,
          comprimento: m.comprimento,
          metros: metrosPorMedicao[i],
          classificacaoSC: m.classificacaoSC,
        })),
      });
      continue;
    }

    // NOVO e REEMPREGO: peso é obrigatório — perfil sem fator cadastrado bloqueia
    // de propósito (regra de negócio já existente e testada).
    const pesoCalculado = await calcularPeso(metrosTotal, grupo.perfil);
    gruposParaCriar.push({
      clientId: grupo.clientId,
      perfil: grupo.perfil,
      tipoMaterial: grupo.tipoMaterial,
      classificacao: grupo.tipoMaterial === 'REEMPREGO' ? grupo.classificacao : null,
      fabricante: grupo.tipoMaterial === 'NOVO' ? resolverFabricante(grupo) : null,
      metrosTotal,
      pesoCalculado,
      medicoes: grupo.medicoes.map((m, i) => ({
        clientId: m.clientId,
        modo: m.modo,
        quantidade: m.quantidade,
        comprimento: m.comprimento,
        metros: metrosPorMedicao[i],
        classificacaoSC: null,
      })),
    });
  }

  return gruposParaCriar;
}

export async function criarRecebimentoCaminhao(input: RecebimentoCaminhaoInput) {
  const existente = await prisma.movimentacao.findUnique({
    where: { clientId: input.clientId },
    include: { grupos: { include: { medicoes: true } } },
  });
  if (existente) return existente;

  const gruposParaCriar = await prepararGrupos(input);
  // A origem passa pelo cadastro de locais antes da transação (grafia certa, ou revisão quando é cidade nova).
  const origem = await localParaGravar(input.dados.origem, input.dados.responsavelPatio);

  const movimentacao = await prisma.$transaction(async (tx) => {
    const mov = await tx.movimentacao.create({
      data: {
        clientId: input.clientId,
        tipo: 'RECEBIMENTO',
        tipoDocumento: 'NF',
        numeroDocumento: input.dados.numeroDocumento,
        tipoTransporte: 'CAMINHAO',
        placaCavalo: input.dados.placaCavalo ?? null,
        placaCarreta: input.dados.placaCarreta ?? null,
        placaCarreta2: input.dados.placaCarreta2 ?? null,
        transportadora: input.dados.transportadora ?? null,
        origem,
        responsavelPatio: input.dados.responsavelPatio,
        equipeGeracao: null,
        observacao: input.dados.observacao ?? null,
        subTrecho: input.dados.subTrecho ?? null,
        kmInicial: input.dados.kmInicial ?? null,
        kmFinal: input.dados.kmFinal ?? null,
        estacao: input.dados.estacao ?? null,
        dataMovimentacao: new Date(`${input.dados.data}T00:00:00`),
        dataCarregamento: new Date(`${input.dados.dataCarregamento}T00:00:00`),
      },
    });

    // Veio de uma chegada da Portaria: marca como descarregada (só se ainda não estava ligada).
    if (input.chegadaId) {
      await tx.chegadaCaminhao.updateMany({
        where: { id: input.chegadaId, movimentacaoId: null, canceladaEm: null },
        data: { movimentacaoId: mov.id, recebidaEm: new Date() },
      });
    }

    for (const grupo of gruposParaCriar) {
      const grupoCriado = await tx.grupo.create({
        data: {
          clientId: grupo.clientId,
          movimentacaoId: mov.id,
          perfil: grupo.perfil,
          tipoMaterial: grupo.tipoMaterial,
          classificacao: grupo.classificacao,
          fabricante: grupo.fabricante,
          metrosTotal: grupo.metrosTotal,
          pesoCalculado: grupo.pesoCalculado,
        },
      });

      // Uma ida só ao banco por grupo (antes era uma por medição): num caminhão grande, as idas
      // somadas estouravam o limite de 5 s da transação e o recebimento nunca chegava a salvar.
      if (grupo.medicoes.length > 0) await tx.medicao.createMany({
        data: grupo.medicoes.map((medicao) => ({
          clientId: medicao.clientId,
          grupoId: grupoCriado.id,
          modo: medicao.modo,
          quantidade: medicao.quantidade,
          comprimento: medicao.comprimento,
          metros: medicao.metros,
          classificacaoSC: medicao.classificacaoSC,
        })),
      });
    }

    return tx.movimentacao.findUniqueOrThrow({
      where: { id: mov.id },
      include: { grupos: { include: { medicoes: true } } },
    });
  }, { timeout: 30_000, maxWait: 10_000 });

  await registrarHistorico({
    movimentacaoId: movimentacao.id,
    usuarioNome: `${input.dados.responsavelPatio} (pátio)`,
    acao: 'CRIACAO',
  });

  // Veio da Portaria: avisa que o caminhão foi descarregado e já pode sair.
  if (input.chegadaId) {
    try {
      const chegada = await prisma.chegadaCaminhao.findFirst({
        where: { id: input.chegadaId, movimentacaoId: movimentacao.id },
        select: { placaCarreta: true, placaCavalo: true, origem: true },
      });
      if (chegada) {
        const placa = chegada.placaCarreta ?? chegada.placaCavalo;
        await enviarAvisoPush(
          {
            titulo: 'Descarga concluída',
            corpo: `${chegada.origem ?? 'Recebimento'}${placa ? ` · ${placa}` : ''}`,
            url: '/portaria/recebimentos',
          },
          'PORTARIA',
        );
      }
    } catch {
      // o aviso é só um extra: o recebimento já foi salvo
    }
  }

  return movimentacao;
}

export type MovimentacaoComGrupos = Prisma.MovimentacaoGetPayload<{
  include: { grupos: { include: { medicoes: true } }; anexos: true; historico: true };
}>;

/**
 * Chegada de vagão de trilho novo: o Pátio faz o checklist (perfil, marca, lisa ou tala,
 * número de barras de 24 m). Vira um Recebimento por vagão que segue para a conferência,
 * e só entra no estoque de trilhos depois de conferido.
 */
export async function criarChegadaVagao(input: ChegadaVagaoInput): Promise<{ id: string }> {
  const mov = await prisma.$transaction(async (tx) => {
    const criada = await tx.movimentacao.create({
      data: {
        clientId: randomUUID(),
        tipo: 'RECEBIMENTO',
        tipoDocumento: 'NF',
        numeroDocumento: input.numeroDocumento ?? null,
        tipoTransporte: 'VAGAO',
        origem: `VAGÃO ${input.vagao}`,
        responsavelPatio: input.responsavelPatio,
        observacao: input.observacao ?? null,
        dataMovimentacao: new Date(`${input.data}T00:00:00`),
        status: 'PENDENTE_CONFERENCIA',
      },
    });
    for (const linha of input.linhas) {
      const metros = linha.barras * METROS_BARRA_VAGAO;
      const grupo = await tx.grupo.create({
        data: {
          clientId: randomUUID(),
          movimentacaoId: criada.id,
          perfil: linha.perfil,
          tipoMaterial: 'NOVO',
          fabricante: linha.marca === 'OUTROS' ? linha.fabricanteOutro ?? null : MARCA_LABEL[linha.marca],
          formaNovo: linha.formaNovo,
          metrosTotal: metros,
          pesoCalculado: await calcularPesoEstimado(metros, linha.perfil),
        },
      });
      // Medições de até 99 barras: é o limite das telas de edição.
      const partes: number[] = [];
      for (let resto = linha.barras; resto > 0; resto -= 99) partes.push(Math.min(99, resto));
      await tx.medicao.createMany({
        data: partes.map((qtd) => ({
          clientId: randomUUID(),
          grupoId: grupo.id,
          modo: 'QTD_COMPRIMENTO' as const,
          quantidade: qtd,
          comprimento: METROS_BARRA_VAGAO,
          metros: qtd * METROS_BARRA_VAGAO,
        })),
      });
    }
    return criada;
  }, { timeout: 30_000, maxWait: 10_000 });

  await registrarHistorico({ movimentacaoId: mov.id, usuarioNome: `${input.responsavelPatio} (pátio)`, acao: 'CRIACAO' });
  return { id: mov.id };
}

/**
 * Checklist de descarregamento de vagões (a folha inteira do Pátio): grava o cabeçalho e UM
 * recebimento para a folha toda (uma NF, uma conferência). Cada linha vira um grupo LISA e/ou um
 * grupo TALA marcado com a carga de onde veio (número e os dois vagões). Tudo numa transação.
 */
export async function criarChecklistVagao(input: ChecklistVagaoInput): Promise<{ id: string; movimentacaoId: string }> {
  // Pesos calculados antes da transação (consultam os fatores no banco), um por perfil + metros.
  type Linha = ChecklistVagaoInput['cargas'][number]['linhas'][number];
  type GrupoPlano = { carga: number; vagoes: string; perfil: Linha['perfil']; fabricante: string | null; formaNovo: 'LISA' | 'TALA'; barras: number; comprimento: number; metros: number; peso: number | null };
  // Uma carga = dois vagões engatados com os mesmos trilhos: os grupos dela levam os dois códigos.
  const grupos: GrupoPlano[] = [];
  for (const [ci, carga] of input.cargas.entries()) {
    for (const l of carga.linhas) {
      const fabricante = l.marca === 'OUTROS' ? l.fabricanteOutro ?? null : MARCA_LABEL[l.marca];
      for (const [formaNovo, barras] of [['LISA', l.lisa], ['TALA', l.tala]] as const) {
        if (barras < 1) continue;
        const comprimento = l.comprimento;
        const metros = Math.round(barras * comprimento * 1000) / 1000;
        grupos.push({ carga: ci + 1, vagoes: carga.vagoes.join(' / '), perfil: l.perfil, fabricante, formaNovo, barras, comprimento, metros, peso: await calcularPesoEstimado(metros, l.perfil) });
      }
    }
  }

  const resultado = await prisma.$transaction(async (tx) => {
    const checklist = await tx.checklistVagao.create({
      data: {
        data: new Date(`${input.data}T00:00:00Z`),
        origem: input.origem,
        responsavelPatio: input.responsavelPatio,
        numeroDocumento: input.numeroDocumento ?? null,
        observacao: input.observacao ?? null,
      },
    });
    const mov = await tx.movimentacao.create({
      data: {
        clientId: randomUUID(),
        tipo: 'RECEBIMENTO',
        tipoDocumento: 'NF',
        numeroDocumento: input.numeroDocumento ?? null,
        tipoTransporte: 'VAGAO',
        // Só o local (ZSO ou LSE): cargas e vagões já estão nos grupos e na folha do checklist.
        origem: input.origem,
        responsavelPatio: input.responsavelPatio,
        observacao: input.observacao ?? null,
        dataMovimentacao: new Date(`${input.data}T00:00:00`),
        status: 'PENDENTE_CONFERENCIA',
        checklistVagaoId: checklist.id,
      },
    });
    // Um por vez, na ordem da folha: a conferência mostra os grupos na ordem em que foram criados.
    for (const g of grupos) {
      const grupo = await tx.grupo.create({
        data: {
          clientId: randomUUID(),
          movimentacaoId: mov.id,
          perfil: g.perfil,
          tipoMaterial: 'NOVO',
          fabricante: g.fabricante,
          formaNovo: g.formaNovo,
          metrosTotal: g.metros,
          pesoCalculado: g.peso,
          cargaNumero: g.carga,
          cargaVagoes: g.vagoes,
        },
      });
      // Medições de até 99 barras: é o limite das telas de edição.
      const partes: number[] = [];
      for (let resto = g.barras; resto > 0; resto -= 99) partes.push(Math.min(99, resto));
      await tx.medicao.createMany({
        data: partes.map((qtd) => ({
          clientId: randomUUID(),
          grupoId: grupo.id,
          modo: 'QTD_COMPRIMENTO' as const,
          quantidade: qtd,
          comprimento: g.comprimento,
          metros: Math.round(qtd * g.comprimento * 1000) / 1000,
        })),
      });
    }
    return { id: checklist.id, movimentacaoId: mov.id };
  }, { timeout: 60_000, maxWait: 10_000 });

  await registrarHistorico({ movimentacaoId: resultado.movimentacaoId, usuarioNome: `${input.responsavelPatio} (pátio)`, acao: 'CRIACAO' });
  return resultado;
}

/** Folha do checklist com os vagões e as linhas, para a conferência ver como foi lançada. */
export function buscarChecklistVagao(id: string) {
  return prisma.checklistVagao.findUnique({
    where: { id },
    include: {
      movimentacoes: {
        orderBy: { createdAt: 'asc' },
        include: { grupos: { include: { medicoes: true }, orderBy: [{ cargaNumero: 'asc' }, { id: 'asc' }] } },
      },
    },
  });
}

export function listarPendentesConferencia() {
  return prisma.movimentacao.findMany({
    where: { status: 'PENDENTE_CONFERENCIA' },
    // Mais recente primeiro: pelo dia da movimentação e, dentro do dia, pela hora em que foi lançada.
    orderBy: [{ dataMovimentacao: 'desc' }, { createdAt: 'desc' }],
    // Tipo de material dos grupos: a lista marca os recebimentos da geração que ainda estão sem equipe.
    include: { grupos: { select: { tipoMaterial: true } } },
  });
}

export function buscarMovimentacaoDetalhe(id: string): Promise<MovimentacaoComGrupos | null> {
  return prisma.movimentacao.findUnique({
    where: { id },
    include: {
      // Na ordem da folha do checklist (carga) e, dentro dela, na ordem em que os grupos foram criados.
      grupos: { include: { medicoes: true }, orderBy: [{ cargaNumero: 'asc' }, { id: 'asc' }] },
      anexos: true,
      historico: { orderBy: { timestamp: 'desc' } },
    },
  });
}

export interface ResumoPeso {
  temSucata: boolean;
  pesoNovo: number;
  pesoReemprego: number;
  /** Soma de NOVO + REEMPREGO — mantido para compatibilidade com o resumo já usado na conferência. */
  pesoNovoReemprego: number;
  /** Estimativa (metros x fator) para os grupos SUCATA — "a confirmar" até o Admin informar pesoSucataReal. */
  pesoSucataEstimado: number;
  pesoSucataReal: number | null;
  pendente: boolean;
  pesoTotal: number | null;
}

function somaPeso(movimentacao: MovimentacaoComGrupos, tipo: 'NOVO' | 'REEMPREGO' | 'SUCATA'): number {
  return arredondar3(
    movimentacao.grupos
      .filter((g) => g.tipoMaterial === tipo)
      .reduce((acc, g) => acc + Number(g.pesoCalculado ?? 0), 0),
  );
}

export function resumoPeso(movimentacao: MovimentacaoComGrupos): ResumoPeso {
  const temSucata = movimentacao.grupos.some((g) => g.tipoMaterial === 'SUCATA');
  const pesoNovo = somaPeso(movimentacao, 'NOVO');
  const pesoReemprego = somaPeso(movimentacao, 'REEMPREGO');
  const pesoNovoReemprego = arredondar3(pesoNovo + pesoReemprego);
  const pesoSucataEstimado = somaPeso(movimentacao, 'SUCATA');
  const pesoSucataReal = movimentacao.pesoSucataReal != null ? Number(movimentacao.pesoSucataReal) : null;
  const pendente = temSucata && pesoSucataReal == null;
  const pesoTotal = pendente ? null : arredondar3(pesoNovoReemprego + (pesoSucataReal ?? 0));
  return { temSucata, pesoNovo, pesoReemprego, pesoNovoReemprego, pesoSucataEstimado, pesoSucataReal, pendente, pesoTotal };
}

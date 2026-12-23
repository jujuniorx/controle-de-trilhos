// Manutenção dos trilheiros: tempo parado, peças reserva e checklist da descarga (leitura e gravação).
import { separarRespostas } from '@/lib/domain/respostasChecklist';
import { guardarNaLixeira } from '@/lib/services/descarte';
import type { Prisma, TrilheiroCod } from '@prisma/client';
import { prisma } from '@/lib/db';
import { hojeSP } from '@/lib/services/relatorioSetor';
import { enviarAvisoPush } from '@/lib/services/push';
import { TRILHEIROS_MANUT, nomeDoDefeito, type TrilheiroManut } from '@/lib/domain/manutencaoTrilheiro';
import {
  chaveDePeca,
  contarProblemas,
  cruzouOMinimo,
  formatarDuracao,
  janelaDoMes,
  resumoDoMes,
  tempoParado,
  type RespostaChecklist,
} from '@/lib/domain/manutencaoExtras';

export interface Ator {
  userId: string;
  nome: string;
}

export type Resultado = { ok: true } | { ok: false; erro: string };

// ---------- Tempo parado ----------

export interface TempoParadoTrilheiro {
  trilheiro: TrilheiroManut;
  ms: number;
  texto: string;
  /** Parte que mais segurou o trilheiro parado no mês. */
  principal: string | null;
  aindaParado: boolean;
}

/**
 * Tempo parado no mês, em horas corridas: de quando relataram um defeito "Parou" até ele ser resolvido
 * (ou até agora). O histórico dos grupos não entra (não tem hora de início e fim confiáveis).
 */
export async function tempoParadoDoMes(hoje = hojeSP(), agora = new Date()): Promise<{ mes: string; trilheiros: TempoParadoTrilheiro[] }> {
  const { de, ate, nome } = janelaDoMes(hoje);
  const defeitos = await prisma.manutDefeito.findMany({
    where: { historico: false, gravidade: 'PAROU', lancadoEm: { lt: ate }, OR: [{ concluidoEm: null }, { concluidoEm: { gte: de } }] },
    select: { trilheiro: true, parte: true, item: true, lancadoEm: true, concluidoEm: true, status: true },
  });
  return {
    mes: nome,
    trilheiros: TRILHEIROS_MANUT.map((t) => {
      const doT = defeitos.filter((d) => d.trilheiro === t);
      const intervalos = doT.map((d) => ({ inicio: d.lancadoEm, fim: d.status === 'CONCLUIDO' ? d.concluidoEm : null }));
      const ms = tempoParado(intervalos, de, ate, agora);
      const porParte = new Map<string, number>();
      for (const d of doT) {
        const nomeParte = nomeDoDefeito(d.parte, d.item);
        porParte.set(nomeParte, (porParte.get(nomeParte) ?? 0) + tempoParado([{ inicio: d.lancadoEm, fim: d.status === 'CONCLUIDO' ? d.concluidoEm : null }], de, ate, agora));
      }
      const principal = [...porParte.entries()].sort((a, b) => b[1] - a[1])[0];
      return {
        trilheiro: t,
        ms,
        texto: formatarDuracao(ms),
        principal: principal && principal[1] > 0 ? principal[0] : null,
        aindaParado: doT.some((d) => d.status !== 'CONCLUIDO'),
      };
    }),
  };
}

/** Números do mês para o Administrativo: defeitos do mês (e os ainda abertos) e as peças usadas nos serviços do mês. */
export async function resumoManutencaoDoMes(hoje = hojeSP()) {
  const { de, ate, nome } = janelaDoMes(hoje);
  const noMes = { gte: de, lt: ate };
  const [defeitos, pecas] = await Promise.all([
    prisma.manutDefeito.findMany({
      where: { historico: false, OR: [{ lancadoEm: noMes }, { assumidoEm: noMes }, { concluidoEm: noMes }, { status: { not: 'CONCLUIDO' } }] },
      select: { gravidade: true, parte: true, item: true, status: true, lancadoEm: true, assumidoEm: true, concluidoEm: true },
    }),
    prisma.manutPeca.findMany({ where: { servico: { feitoEm: noMes } }, select: { nome: true, quantidade: true, unidade: true } }),
  ]);
  return { mes: nome, ...resumoDoMes(defeitos, pecas, de, ate) };
}

// ---------- Peças reserva ----------

export async function listarReservas() {
  return prisma.manutReserva.findMany({
    where: { ativo: true },
    orderBy: { nome: 'asc' },
    select: {
      id: true,
      nome: true,
      unidade: true,
      minimo: true,
      saldo: true,
      atualizadoEm: true,
      atualizadoPorNome: true,
      movs: { orderBy: { em: 'desc' }, take: 4, select: { delta: true, motivo: true, porNome: true, em: true, defeitoId: true } },
    },
  });
}

export async function reservasAbaixoDoMinimo(): Promise<number> {
  const rs = await prisma.manutReserva.findMany({ where: { ativo: true }, select: { saldo: true, minimo: true } });
  return rs.filter((r) => r.saldo < r.minimo).length;
}

export async function criarReserva(d: { nome: string; unidade: string; minimo: number; saldo: number }, ator: Ator): Promise<Resultado> {
  const existentes = await prisma.manutReserva.findMany({ where: { ativo: true }, select: { nome: true } });
  if (existentes.some((e) => chaveDePeca(e.nome) === chaveDePeca(d.nome))) return { ok: false, erro: 'Essa peça já está na lista.' };
  await prisma.manutReserva.create({
    data: {
      nome: d.nome,
      unidade: d.unidade,
      minimo: d.minimo,
      saldo: d.saldo,
      atualizadoPorNome: ator.nome,
      movs: d.saldo ? { create: { delta: d.saldo, motivo: 'AJUSTE', porNome: ator.nome } } : undefined,
    },
  });
  return { ok: true };
}

/** Entrada (+), ajuste para um saldo novo, ou mudança do mínimo. */
export async function mexerNaReserva(
  id: string,
  m: { tipo: 'ENTRADA'; quantidade: number } | { tipo: 'AJUSTE'; saldo: number } | { tipo: 'MINIMO'; minimo: number } | { tipo: 'TIRAR' },
  ator: Ator,
): Promise<Resultado> {
  const r = await prisma.manutReserva.findUnique({ where: { id }, select: { saldo: true, ativo: true, nome: true } });
  if (!r || !r.ativo) return { ok: false, erro: 'Peça não encontrada.' };
  if (m.tipo === 'TIRAR') {
    await prisma.$transaction(async (tx) => {
      await guardarNaLixeira(tx, { tipo: 'Peça reserva', rotulo: r.nome, por: ator.nome, passos: [{ acao: 'atualizar', modelo: 'ManutReserva', id, dados: { ativo: true } }] });
      await tx.manutReserva.update({ where: { id }, data: { ativo: false, atualizadoPorNome: ator.nome, atualizadoEm: new Date() } });
    });
    return { ok: true };
  }
  if (m.tipo === 'MINIMO') {
    await prisma.manutReserva.update({ where: { id }, data: { minimo: m.minimo, atualizadoPorNome: ator.nome, atualizadoEm: new Date() } });
    return { ok: true };
  }
  const delta = m.tipo === 'ENTRADA' ? m.quantidade : m.saldo - r.saldo;
  if (delta === 0) return { ok: true };
  await prisma.manutReserva.update({
    where: { id },
    data: { saldo: { increment: delta }, atualizadoPorNome: ator.nome, atualizadoEm: new Date(), movs: { create: { delta, motivo: m.tipo, porNome: ator.nome } } },
  });
  return { ok: true };
}

/**
 * Peças "do estoque da usina" usadas num serviço: baixam da reserva com o mesmo nome.
 * Devolve as que ficaram abaixo do mínimo agora (para avisar a manutenção).
 */
export async function baixarPecasDaReserva(
  tx: { manutReserva: typeof prisma.manutReserva },
  pecas: readonly { nome: string; quantidade: number; origem: string }[],
  defeitoId: string,
  porNome: string,
): Promise<string[]> {
  const doEstoque = pecas.filter((p) => p.origem === 'ESTOQUE');
  if (!doEstoque.length) return [];
  const reservas = await tx.manutReserva.findMany({ where: { ativo: true }, select: { id: true, nome: true, saldo: true, minimo: true } });
  const abaixo: string[] = [];
  for (const p of doEstoque) {
    const r = reservas.find((x) => chaveDePeca(x.nome) === chaveDePeca(p.nome));
    if (!r) continue;
    const depois = r.saldo - p.quantidade;
    await tx.manutReserva.update({
      where: { id: r.id },
      data: { saldo: { decrement: p.quantidade }, atualizadoPorNome: porNome, atualizadoEm: new Date(), movs: { create: { delta: -p.quantidade, motivo: 'USO', defeitoId, porNome } } },
    });
    if (cruzouOMinimo(r.saldo, depois, r.minimo)) abaixo.push(r.nome);
    r.saldo = depois;
  }
  return abaixo;
}

export async function avisarReservaBaixa(nomes: readonly string[]): Promise<void> {
  if (!nomes.length) return;
  await enviarAvisoPush(
    {
      titulo: nomes.length === 1 ? 'Peça reserva abaixo do mínimo' : `${nomes.length} peças reserva abaixo do mínimo`,
      corpo: `${nomes.join(', ')}. É preciso repor.`,
      url: '/manutencao/reservas',
    },
    'MANUTENCAO',
  );
}

// ---------- Checklist ----------

/** O checklist que já existia antes de dar para criar outros. */
export const ID_DESCARGA = 'descarga';

const selecaoPergunta = {
  id: true,
  checklistId: true,
  ordem: true,
  texto: true,
  grupo: true,
  tipo: true,
  dica: true,
  avisaManutencao: true,
  parte: true,
  item: true,
  obrigatoria: true,
  ativa: true,
} satisfies Prisma.ChecklistPerguntaSelect;
export type PerguntaChecklist = Prisma.ChecklistPerguntaGetPayload<{ select: typeof selecaoPergunta }>;

export async function perguntasDoChecklist(somenteAtivas = true, checklistId: string = ID_DESCARGA): Promise<PerguntaChecklist[]> {
  return prisma.checklistPergunta.findMany({ where: { checklistId, ...(somenteAtivas ? { ativa: true } : {}) }, orderBy: [{ ativa: 'desc' }, { ordem: 'asc' }], select: selecaoPergunta });
}

export interface DadosPergunta {
  texto: string;
  grupo: string;
  tipo: string;
  dica: string | null;
  avisaManutencao: boolean;
  parte: string | null;
  item: string | null;
  obrigatoria: boolean;
}

export async function salvarPergunta(id: string | null, d: DadosPergunta, checklistId: string = ID_DESCARGA): Promise<void> {
  if (id) {
    await prisma.checklistPergunta.update({ where: { id }, data: d });
    return;
  }
  const ultima = await prisma.checklistPergunta.aggregate({ where: { checklistId }, _max: { ordem: true } });
  await prisma.checklistPergunta.create({ data: { ...d, checklistId, ordem: (ultima._max.ordem ?? 0) + 1 } });
}

/** Sobe ou desce uma pergunta trocando de lugar com a vizinha. */
export async function moverPergunta(id: string, direcao: 'SUBIR' | 'DESCER'): Promise<void> {
  const alvo = await prisma.checklistPergunta.findUnique({ where: { id }, select: { checklistId: true } });
  if (!alvo) return;
  const lista = await prisma.checklistPergunta.findMany({ where: { ativa: true, checklistId: alvo.checklistId }, orderBy: { ordem: 'asc' }, select: { id: true, ordem: true } });
  const i = lista.findIndex((p) => p.id === id);
  const j = direcao === 'SUBIR' ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= lista.length) return;
  await prisma.$transaction([
    prisma.checklistPergunta.update({ where: { id: lista[i].id }, data: { ordem: lista[j].ordem } }),
    prisma.checklistPergunta.update({ where: { id: lista[j].id }, data: { ordem: lista[i].ordem } }),
  ]);
}

export async function ativarPergunta(id: string, ativa: boolean): Promise<void> {
  if (!ativa) {
    await prisma.checklistPergunta.update({ where: { id }, data: { ativa: false } });
    return;
  }
  const alvo = await prisma.checklistPergunta.findUnique({ where: { id }, select: { checklistId: true } });
  if (!alvo) return;
  const ultima = await prisma.checklistPergunta.aggregate({ where: { ativa: true, checklistId: alvo.checklistId }, _max: { ordem: true } });
  await prisma.checklistPergunta.update({ where: { id }, data: { ativa: true, ordem: (ultima._max.ordem ?? 0) + 1 } });
}

export interface EnvioChecklist {
  clienteId: string | null;
  /** Sem informar, é o de descarga. */
  checklistId?: string;
  trilheiro: TrilheiroManut;
  camada: string | null;
  operadorLobster: string | null;
  operadorRumo: string | null;
  observacoes: string | null;
  respostas: { perguntaId: string; valor: string; detalhe: string | null; avisar: boolean }[];
}

/**
 * Grava o checklist. Cada "Com problema" com "avisar a manutenção" marcado vira um defeito na fila
 * (na parte que a pergunta indica). A manutenção e o Administrativo recebem um aviso só.
 */
export async function enviarChecklist(e: EnvioChecklist, ator: Ator): Promise<{ ok: true; id: string; defeitos: number } | { ok: false; erro: string }> {
  if (e.clienteId) {
    const ja = await prisma.checklistEnvio.findUnique({ where: { clienteId: e.clienteId }, select: { id: true } });
    if (ja) return { ok: true, id: ja.id, defeitos: 0 };
  }
  const checklistId = e.checklistId ?? ID_DESCARGA;
  const cadastro = await prisma.checklist.findUnique({ where: { id: checklistId }, select: { nome: true, ativo: true } });
  if (!cadastro?.ativo) return { ok: false, erro: 'Esse checklist não está mais disponível.' };
  const perguntas = await perguntasDoChecklist(true, checklistId);
  if (!perguntas.length) return { ok: false, erro: 'Esse checklist ainda não tem perguntas.' };
  const porId = new Map(perguntas.map((p) => [p.id, p]));
  for (const p of perguntas) {
    const r = e.respostas.find((x) => x.perguntaId === p.id);
    if (p.obrigatoria && (!r || !r.valor.trim())) return { ok: false, erro: `Responda: ${p.texto}.` };
    if (r && p.tipo === 'OK_PROBLEMA' && r.valor !== 'OK' && r.valor !== 'PROBLEMA') return { ok: false, erro: `Resposta inválida em ${p.texto}.` };
  }
  const camadaTxt = e.camada ? ` (${e.camada})` : '';
  const resultado = await prisma.$transaction(async (tx) => {
    const respostas: RespostaChecklist[] = [];
    let defeitos = 0;
    for (const r of e.respostas) {
      const p = porId.get(r.perguntaId);
      if (!p || !r.valor.trim()) continue;
      let defeitoId: string | null = null;
      if (p.tipo === 'OK_PROBLEMA' && r.valor === 'PROBLEMA' && r.avisar && p.avisaManutencao) {
        const d = await tx.manutDefeito.create({
          data: {
            trilheiro: e.trilheiro as TrilheiroCod,
            parte: p.parte ?? 'OUTRO',
            item: p.parte === 'LOBSTER' ? (p.item ?? 'OUTRO') : null,
            gravidade: 'RESTRICAO',
            descricao: `Checklist${camadaTxt}: ${p.texto}${r.detalhe ? `: ${r.detalhe}` : ''}`.slice(0, 1000),
            lancadoPorId: ator.userId,
            lancadoPorNome: ator.nome,
          },
          select: { id: true },
        });
        defeitoId = d.id;
        defeitos++;
      }
      respostas.push({ perguntaId: p.id, texto: p.texto, grupo: p.grupo, tipo: p.tipo, valor: r.valor.trim().slice(0, 300), detalhe: r.detalhe?.trim().slice(0, 500) || null, defeitoId });
    }
    const envio = await tx.checklistEnvio.create({
      data: {
        clienteId: e.clienteId,
        checklistId,
        checklistNome: cadastro.nome,
        trilheiro: e.trilheiro as TrilheiroCod,
        camada: e.camada,
        operadorLobster: e.operadorLobster,
        operadorRumo: e.operadorRumo,
        observacoes: e.observacoes,
        respostas: respostas as unknown as Prisma.InputJsonValue,
        problemas: contarProblemas(respostas),
        enviadoPorId: ator.userId,
        enviadoPorNome: ator.nome,
      },
      select: { id: true, problemas: true },
    });
    return { id: envio.id, problemas: envio.problemas, defeitos };
  });
  const corpo = resultado.problemas
    ? `${resultado.problemas} ${resultado.problemas === 1 ? 'item com problema' : 'itens com problema'}${resultado.defeitos ? `, ${resultado.defeitos} na fila da manutenção` : ''}.`
    : 'Tudo certo.';
  await Promise.all([
    resultado.defeitos
      ? enviarAvisoPush({ titulo: `${e.trilheiro} · checklist com problema`, corpo, url: '/manutencao' }, 'MANUTENCAO')
      : Promise.resolve(),
    enviarAvisoPush({ titulo: checklistId === ID_DESCARGA ? `Checklist do ${e.trilheiro}${camadaTxt}` : `${cadastro.nome} · ${e.trilheiro}`, corpo, url: `/admin/manutencao/checklists/${resultado.id}` }, 'ADMIN'),
  ]);
  return { ok: true, id: resultado.id, defeitos: resultado.defeitos };
}

export async function listarChecklists(filtro: { checklistId?: string; trilheiro?: TrilheiroManut; comProblema?: boolean } = {}) {
  const envios = await prisma.checklistEnvio.findMany({
    where: { ...(filtro.checklistId ? { checklistId: filtro.checklistId } : {}), ...(filtro.trilheiro ? { trilheiro: filtro.trilheiro } : {}), ...(filtro.comProblema ? { problemas: { gt: 0 } } : {}) },
    orderBy: { enviadoEm: 'desc' },
    take: 60,
    select: { id: true, checklistNome: true, trilheiro: true, camada: true, problemas: true, enviadoEm: true, enviadoPorNome: true, respostas: true },
  });
  return envios.map(({ respostas, ...e }) => ({ ...e, comProblema: separarRespostas((respostas ?? []) as unknown as RespostaChecklist[]).problemas.map((r) => r.texto) }));
}

export async function checklistPorId(id: string) {
  const c = await prisma.checklistEnvio.findUnique({ where: { id } });
  if (!c) return null;
  return { ...c, respostas: (c.respostas ?? []) as unknown as RespostaChecklist[] };
}

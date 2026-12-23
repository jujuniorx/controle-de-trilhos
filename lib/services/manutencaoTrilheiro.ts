// Manutenção dos trilheiros: leitura e gravação. Datas de calendário como 'AAAA-MM-DD'.
import { guardarNaLixeira } from '@/lib/services/descarte';
import type { GravidadeDefeito, Prisma, StatusDefeito, TrilheiroCod } from '@prisma/client';
import { prisma } from '@/lib/db';
import { painelTrilheiros } from '@/lib/services/usina';
import { parametros } from '@/lib/services/configuracao';
import { hojeSP } from '@/lib/services/relatorioSetor';
import { conjuntoFeriados } from '@/lib/usina/diasUteis';
import { avisarReservaBaixa, baixarPecasDaReserva } from '@/lib/services/manutencaoExtras';
import { enviarAvisoPush } from '@/lib/services/push';
import {
  PARTES_TRILHEIRO,
  TRILHEIROS_MANUT,
  diaNaUsina,
  estadoDoPrazo,
  fraseDoPrazo,
  nomeDaParte,
  nomeDoDefeito,
  avisoPreventivasNaChegada,
  avisoPreventivasVencidas,
  ordenarFila,
  pesoPreventiva,
  PECAS_COMUNS,
  juntarPessoas,
  resumoPecas,
  statusDepoisDoServico,
  type PecaUsada,
  type ResultadoServico,
  rotuloGravidade,
  situacaoPreventiva,
  saidaPrevistaUtil,
  type EstadoPrazo,
  type Gravidade,
  type SituacaoPreventiva,
  type TrilheiroManut,
} from '@/lib/domain/manutencaoTrilheiro';

export interface Ator {
  userId: string;
  nome: string;
}

const iso = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);
const dataBanco = (s: string) => new Date(`${s}T00:00:00Z`);

export function ehTrilheiro(t: string): t is TrilheiroManut {
  return (TRILHEIROS_MANUT as readonly string[]).includes(t);
}

// ---------- Situação na usina ----------

export interface SituacaoTrilheiro {
  trilheiro: TrilheiroManut;
  naUsina: boolean;
  /** Está em ZTP mas ninguém lançou a chegada: o dia na usina não dá para contar. */
  faltaChegada: boolean;
  chegada: string | null;
  dia: number | null;
  prazo: number;
  estado: EstadoPrazo | null;
  /** "Sai em 2 dias", "Prazo vencido · 1 dia a mais" ou a fase do giro quando não está na usina. */
  frase: string;
  saidaPrevista: string | null;
  local: string | null;
}

/**
 * Na usina = a chegada foi lançada e a partida ainda não. A chegada vale até o dia em que a partida for registrada,
 * mesmo nos dias seguintes em que o campo não foi preenchido de novo. O prazo conta só dia útil.
 * Trilheiro em ZTP sem chegada lançada aparece como "falta lançar a chegada" (o dia não é chutado).
 */
export async function situacaoDosTrilheiros(hoje = hojeSP()): Promise<SituacaoTrilheiro[]> {
  const [painel, p] = await Promise.all([painelTrilheiros(hoje), parametros()]);
  const prazo = p.prazoUsinaTrilheiro;
  const feriados = conjuntoFeriados();
  const fim = new Date(`${hoje}T00:00:00Z`);
  return Promise.all(
    painel.map(async (x) => {
      const [comChegada, comPartida, comLocal] = await Promise.all([
        prisma.trilheiroDia.findFirst({ where: { trilheiro: x.trilheiro, data: { lte: fim }, chegadaUsinaEm: { not: null, lte: fim } }, orderBy: { chegadaUsinaEm: 'desc' }, select: { chegadaUsinaEm: true } }),
        prisma.trilheiroDia.findFirst({ where: { trilheiro: x.trilheiro, data: { lte: fim }, partidaEm: { not: null, lte: fim } }, orderBy: { partidaEm: 'desc' }, select: { partidaEm: true } }),
        prisma.trilheiroDia.findFirst({ where: { trilheiro: x.trilheiro, data: { lte: fim }, local: { notIn: ['-', ''] } }, orderBy: { data: 'desc' }, select: { local: true } }),
      ]);
      const chegada = iso(comChegada?.chegadaUsinaEm);
      const partida = iso(comPartida?.partidaEm);
      const local = comLocal?.local ?? x.local;
      const naUsina = !!chegada && (!partida || partida < chegada);
      if (!naUsina || !chegada) {
        const faltaChegada = local === 'ZTP';
        return {
          trilheiro: x.trilheiro,
          naUsina: false,
          faltaChegada,
          chegada: null,
          dia: null,
          prazo,
          estado: null,
          frase: faltaChegada ? 'Em ZTP · falta lançar a chegada' : 'Fora da usina',
          saidaPrevista: null,
          local,
        };
      }
      const dia = diaNaUsina(chegada, hoje, feriados);
      return {
        trilheiro: x.trilheiro,
        naUsina: true,
        faltaChegada: false,
        chegada,
        dia,
        prazo,
        estado: estadoDoPrazo(dia, prazo),
        frase: fraseDoPrazo(dia, prazo),
        saidaPrevista: saidaPrevistaUtil(chegada, prazo, feriados),
        local,
      };
    }),
  );
}

// ---------- Defeitos ----------

const selecaoDefeito = {
  id: true,
  trilheiro: true,
  parte: true,
  item: true,
  historico: true,
  gravidade: true,
  descricao: true,
  status: true,
  lancadoPorId: true,
  lancadoPorNome: true,
  lancadoEm: true,
  assumidoPorId: true,
  assumidoPorNome: true,
  assumidoEm: true,
  servico: true,
  pecas: true,
  minutos: true,
  feitoPor: true,
  concluidoPorNome: true,
  concluidoEm: true,
  causa: true,
  audios: { where: { servicoId: null }, select: { id: true, segundos: true } },
  fotos: { where: { servicoId: null }, select: { id: true }, orderBy: { criadoEm: 'asc' } },
} satisfies Prisma.ManutDefeitoSelect;

export type Defeito = Prisma.ManutDefeitoGetPayload<{ select: typeof selecaoDefeito }>;

/** Abertos e assumidos de todos (ou de um trilheiro), mais os concluídos dos últimos `diasConcluidos` dias. */
export async function defeitosAtuais(opcoes: { trilheiro?: TrilheiroManut; diasConcluidos?: number } = {}): Promise<Defeito[]> {
  const desde = new Date(Date.now() - (opcoes.diasConcluidos ?? 3) * 86_400_000);
  return prisma.manutDefeito.findMany({
    where: {
      ...(opcoes.trilheiro ? { trilheiro: opcoes.trilheiro } : {}),
      historico: false,
      OR: [{ status: { not: 'CONCLUIDO' } }, { concluidoEm: { gte: desde } }],
    },
    select: selecaoDefeito,
    orderBy: { lancadoEm: 'desc' },
    take: 200,
  });
}

export function filaOrdenada(defeitos: Defeito[], situacoes: SituacaoTrilheiro[]): Defeito[] {
  const dias = Object.fromEntries(situacoes.map((s) => [s.trilheiro, s.dia]));
  return ordenarFila(
    defeitos.map((d) => ({ ...d, gravidade: d.gravidade as Gravidade })),
    dias,
  );
}

export async function defeitoPorId(id: string): Promise<Defeito | null> {
  return prisma.manutDefeito.findUnique({ where: { id }, select: selecaoDefeito });
}

export interface NovoDefeito {
  trilheiro: TrilheiroManut;
  parte: string;
  item?: string | null;
  gravidade: GravidadeDefeito;
  descricao: string;
  foto?: { mime: string; dados: string } | null;
  audio?: { mime: string; dados: string; segundos: number } | null;
  /** Gerado no celular: o mesmo relato reenviado (depois de ficar sem sinal) não duplica. */
  clienteId?: string | null;
}

export async function criarDefeito(d: NovoDefeito, ator: Ator): Promise<string> {
  if (d.clienteId) {
    const ja = await prisma.manutDefeito.findUnique({ where: { clienteId: d.clienteId }, select: { id: true } });
    if (ja) return ja.id;
  }
  const criado = await prisma.manutDefeito.create({
    data: {
      trilheiro: d.trilheiro as TrilheiroCod,
      parte: d.parte,
      item: d.parte === 'LOBSTER' ? (d.item ?? null) : null,
      gravidade: d.gravidade,
      descricao: d.descricao,
      lancadoPorId: ator.userId,
      lancadoPorNome: ator.nome,
      clienteId: d.clienteId ?? null,
      ...(d.foto ? { fotos: { create: { mime: d.foto.mime, dados: d.foto.dados } } } : {}),
      ...(d.audio ? { audios: { create: { mime: d.audio.mime, dados: d.audio.dados, segundos: d.audio.segundos } } } : {}),
    },
    select: { id: true },
  });
  await enviarAvisoPush(
    {
      titulo: `${d.trilheiro} · ${rotuloGravidade(d.gravidade as Gravidade)}`,
      corpo: `${nomeDoDefeito(d.parte, d.item)}: ${d.descricao.slice(0, 120)} (${ator.nome})`,
      url: `/manutencao/defeito/${criado.id}`,
    },
    'MANUTENCAO',
  );
  return criado.id;
}

export type ResultadoAcao = { ok: true } | { ok: false; erro: string };

export async function assumirDefeito(id: string, ator: Ator): Promise<ResultadoAcao> {
  const r = await prisma.manutDefeito.updateMany({
    where: { id, status: 'ABERTO' },
    data: { status: 'ASSUMIDO', assumidoPorId: ator.userId, assumidoPorNome: ator.nome, assumidoEm: new Date() },
  });
  if (r.count === 0) return { ok: false, erro: 'Esse defeito já foi assumido por outra pessoa. A tela foi atualizada.' };
  const d = await prisma.manutDefeito.findUnique({ where: { id }, select: { trilheiro: true, parte: true, item: true } });
  if (d) {
    await enviarAvisoPush(
      { titulo: `${d.trilheiro} · defeito assumido`, corpo: `${nomeDoDefeito(d.parte, d.item)}: ${ator.nome} assumiu o serviço.`, url: `/manutencao/defeito/${id}` },
      'TRILHEIRO',
    );
  }
  return { ok: true };
}

/**
 * Pegou sem querer: o defeito volta para a fila, sem dono. Só quem pegou (ou o escritório) devolve, e só enquanto
 * nenhum serviço foi registrado, para não apagar trabalho feito.
 */
export async function devolverDefeito(id: string, ator: Ator & { podeTudo: boolean }): Promise<ResultadoAcao> {
  const r = await prisma.manutDefeito.updateMany({
    where: { id, status: 'ASSUMIDO', servicos: { none: {} }, ...(ator.podeTudo ? {} : { assumidoPorId: ator.userId }) },
    data: { status: 'ABERTO', assumidoPorId: null, assumidoPorNome: null, assumidoEm: null },
  });
  if (r.count === 0) return { ok: false, erro: 'Só quem assumiu pode devolver, antes de registrar algum serviço.' };
  const d = await prisma.manutDefeito.findUnique({ where: { id }, select: { trilheiro: true, parte: true, item: true } });
  if (d) {
    // Quem relatou foi avisado de que alguém estava cuidando: avisa também que voltou para a fila.
    await enviarAvisoPush(
      { titulo: `${d.trilheiro} · defeito voltou para a fila`, corpo: `${nomeDoDefeito(d.parte, d.item)}: aguardando a manutenção assumir.`, url: `/manutencao/defeito/${id}` },
      'TRILHEIRO',
    );
  }
  return { ok: true };
}

export interface RegistroServico {
  resultado: ResultadoServico;
  servico: string;
  causa: string | null;
  minutos: number | null;
  inicio: string | null;
  fim: string | null;
  pessoas: string[];
  pecas: PecaUsada[];
  foto: { mime: string; dados: string } | null;
  /** Áudio de quem fez o serviço, contando o que fez. */
  audio?: { mime: string; dados: string; segundos: number } | null;
  /** "Fazer isso a cada X dias": vira preventiva do trilheiro. */
  preventiva: { nome: string; intervaloDias: number } | null;
}

/**
 * Registra um serviço no defeito. "Resolvido" fecha; "em parte" deixa em serviço; "aguardando peça" deixa parado.
 * O resumo (o que foi feito, peças, tempo somado e quem fez) fica também no próprio defeito.
 */
export async function registrarServico(id: string, r: RegistroServico, ator: Ator): Promise<ResultadoAcao> {
  const atual = await prisma.manutDefeito.findUnique({
    where: { id },
    select: { status: true, assumidoEm: true, trilheiro: true, parte: true, item: true, historico: true, servicos: { select: { servico: true, minutos: true, pessoas: true, pecas: { select: { nome: true, quantidade: true, unidade: true } } }, orderBy: { feitoEm: 'asc' } } },
  });
  if (!atual) return { ok: false, erro: 'Defeito não encontrado.' };
  if (atual.status === 'CONCLUIDO') return { ok: false, erro: 'Esse defeito já foi concluído.' };
  const agora = new Date();
  const status = statusDepoisDoServico(r.resultado);
  const todosServicos = [...atual.servicos.map((x) => x.servico), r.servico];
  const todasPecas = [...atual.servicos.flatMap((x) => x.pecas), ...r.pecas];
  const minutosSomados = [...atual.servicos.map((x) => x.minutos), r.minutos].reduce<number | null>((t, m) => (m == null ? t : (t ?? 0) + m), null);
  const pessoas = juntarPessoas(...atual.servicos.map((x) => x.pessoas), r.pessoas);

  const abaixoDoMinimo = await prisma.$transaction(async (tx) => {
    const sv = await tx.manutServico.create({
      data: {
        defeitoId: id,
        resultado: r.resultado,
        servico: r.servico,
        causa: r.causa,
        minutos: r.minutos,
        inicio: r.inicio,
        fim: r.fim,
        pessoas: r.pessoas,
        lancadoPorId: ator.userId,
        lancadoPorNome: ator.nome,
        feitoEm: agora,
        pecas: { create: r.pecas.map((p) => ({ defeitoId: id, nome: p.nome, quantidade: p.quantidade, unidade: p.unidade, origem: p.origem })) },
      },
      select: { id: true },
    });
    if (r.foto) await tx.manutFoto.create({ data: { defeitoId: id, servicoId: sv.id, mime: r.foto.mime, dados: r.foto.dados } });
    if (r.audio) await tx.manutAudio.create({ data: { defeitoId: id, servicoId: sv.id, mime: r.audio.mime, dados: r.audio.dados, segundos: r.audio.segundos } });
    await tx.manutDefeito.update({
      where: { id },
      data: {
        status,
        servico: todosServicos.join(' | ').slice(0, 2000),
        pecas: resumoPecas(todasPecas)?.slice(0, 1000) ?? null,
        minutos: minutosSomados,
        feitoPor: pessoas.join(', ').slice(0, 300) || ator.nome,
        ...(r.causa ? { causa: r.causa } : {}),
        ...(status === 'CONCLUIDO' ? { concluidoPorId: ator.userId, concluidoPorNome: ator.nome, concluidoEm: agora } : {}),
        ...(atual.assumidoEm ? {} : { assumidoPorId: ator.userId, assumidoPorNome: ator.nome, assumidoEm: agora }),
      },
    });
    if (r.preventiva) {
      await tx.manutPreventivaPlano.create({
        data: { trilheiro: atual.trilheiro, nome: r.preventiva.nome, intervaloDias: r.preventiva.intervaloDias, criadoPorNome: ator.nome },
      });
    }
    return baixarPecasDaReserva(tx, r.pecas, id, ator.nome);
  });
  await avisarReservaBaixa(abaixoDoMinimo);

  const nome = nomeDoDefeito(atual.parte, atual.item);
  const quem = pessoas.join(', ') || ator.nome;
  const aviso =
    status === 'CONCLUIDO'
      ? { titulo: `${atual.trilheiro} · defeito resolvido`, corpo: `${nome}: feito por ${quem}.` }
      : status === 'AGUARDANDO_PECA'
        ? { titulo: `${atual.trilheiro} · aguardando peça`, corpo: `${nome}: ${r.servico.slice(0, 100)}` }
        : { titulo: `${atual.trilheiro} · resolvido em parte`, corpo: `${nome}: ${r.servico.slice(0, 100)}` };
  if (!atual.historico) await enviarAvisoPush({ ...aviso, url: `/manutencao/defeito/${id}` }, 'TRILHEIRO');
  return { ok: true };
}

/** Peças para sugerir ao digitar: as comuns e as que a manutenção já lançou, sem repetir. */
export async function pecasSugeridas(): Promise<string[]> {
  const usadas = await prisma.manutPeca.findMany({ distinct: ['nome'], select: { nome: true }, orderBy: { nome: 'asc' }, take: 300 });
  return juntarPessoas([...PECAS_COMUNS], usadas.map((u) => u.nome));
}

/** Quem pode aparecer como "quem fez": contas da manutenção (pelo tipo ou por acesso extra) e o dono. */
export async function pessoasDaManutencao(): Promise<string[]> {
  const us = await prisma.user.findMany({
    where: { ativo: true, OR: [{ role: { in: ['MANUTENCAO', 'DONO'] } }, { setoresExtras: { has: 'MANUTENCAO' } }] },
    select: { nome: true },
    orderBy: { nome: 'asc' },
  });
  return juntarPessoas(us.map((u) => u.nome));
}

/** Serviços registrados no defeito, com peças e a foto do depois. */
export async function servicosDoDefeito(id: string) {
  return prisma.manutServico.findMany({
    where: { defeitoId: id },
    orderBy: { feitoEm: 'asc' },
    select: {
      id: true,
      resultado: true,
      servico: true,
      causa: true,
      minutos: true,
      inicio: true,
      fim: true,
      pessoas: true,
      lancadoPorNome: true,
      feitoEm: true,
      pecas: { select: { id: true, nome: true, quantidade: true, unidade: true, origem: true } },
      fotos: { select: { id: true } },
      audios: { select: { id: true, segundos: true } },
    },
  });
}

/** A peça que faltava chegou: o defeito volta para "em serviço" (com quem pegou, ou com quem apertou). */
export async function retomarDefeito(id: string, ator: Ator): Promise<ResultadoAcao> {
  const atual = await prisma.manutDefeito.findUnique({ where: { id }, select: { status: true, assumidoEm: true } });
  if (!atual) return { ok: false, erro: 'Defeito não encontrado.' };
  if (atual.status !== 'AGUARDANDO_PECA') return { ok: false, erro: 'Esse defeito não está esperando peça.' };
  await prisma.manutDefeito.update({
    where: { id },
    data: { status: 'ASSUMIDO', ...(atual.assumidoEm ? {} : { assumidoPorId: ator.userId, assumidoPorNome: ator.nome, assumidoEm: new Date() }) },
  });
  return { ok: true };
}

/**
 * Lançou errado: quem lançou (ou o escritório) apaga enquanto ninguém assumiu.
 * O dono apaga em qualquer fase (aberto, assumido ou concluído), para limpar testes.
 */
export async function apagarDefeito(id: string, ator: Ator & { podeTudo: boolean; ehDono?: boolean }): Promise<ResultadoAcao> {
  const apagados = await prisma.$transaction(async (tx) => {
    const defeito = await tx.manutDefeito.findFirst({
      where: ator.ehDono ? { id } : { id, status: 'ABERTO', ...(ator.podeTudo ? {} : { lancadoPorId: ator.userId }) },
    });
    if (!defeito) return 0;
    const doDefeito = { where: { defeitoId: id } };
    const [servicos, pecas, fotos, audios] = [
      await tx.manutServico.findMany(doDefeito),
      await tx.manutPeca.findMany(doDefeito),
      await tx.manutFoto.findMany(doDefeito),
      await tx.manutAudio.findMany(doDefeito),
    ];
    await guardarNaLixeira(tx, {
      tipo: 'Defeito da manutenção',
      rotulo: `${defeito.trilheiro} · ${defeito.descricao}`,
      por: ator.nome,
      passos: [
        { acao: 'criar', modelo: 'ManutDefeito', registros: [defeito] },
        { acao: 'criar', modelo: 'ManutServico', registros: servicos },
        { acao: 'criar', modelo: 'ManutPeca', registros: pecas },
        { acao: 'criar', modelo: 'ManutFoto', registros: fotos },
        { acao: 'criar', modelo: 'ManutAudio', registros: audios },
      ],
    });
    // Serviços, peças, fotos e áudios saem junto (cascata no banco).
    await tx.manutDefeito.delete({ where: { id } });
    return 1;
  });
  if (apagados === 0) return { ok: false, erro: 'Só quem relatou pode excluir, e antes de alguém assumir.' };
  return { ok: true };
}

export async function audioPorId(id: string): Promise<{ mime: string; dados: string } | null> {
  return prisma.manutAudio.findUnique({ where: { id }, select: { mime: true, dados: true } });
}

export async function fotoPorId(id: string): Promise<{ mime: string; dados: string } | null> {
  return prisma.manutFoto.findUnique({ where: { id }, select: { mime: true, dados: true } });
}

/** Quantos defeitos a parte teve no ano e o último antes deste. */
/** Na Lobster, o histórico é do mesmo item (ex.: garra da Lobster do E40). Conta também o que veio dos grupos. */
export async function historicoDaParte(trilheiro: TrilheiroManut, parte: string, ignorarId: string, item?: string | null) {
  const ano = new Date().getUTCFullYear();
  const filtro = { trilheiro, parte, ...(parte === 'LOBSTER' && item ? { item } : {}) };
  const [total, ultimo] = await Promise.all([
    prisma.manutDefeito.count({ where: { ...filtro, lancadoEm: { gte: new Date(Date.UTC(ano, 0, 1)) } } }),
    prisma.manutDefeito.findFirst({
      where: { ...filtro, id: { not: ignorarId } },
      orderBy: { lancadoEm: 'desc' },
      select: { lancadoEm: true, descricao: true, feitoPor: true, status: true },
    }),
  ]);
  return { total, ano, ultimo };
}

// ---------- Preventivas ----------

export interface PreventivaComSituacao {
  id: string;
  trilheiro: TrilheiroManut;
  nome: string;
  intervaloDias: number | null;
  ultima: string | null;
  ultimaPor: string | null;
  situacao: SituacaoPreventiva;
}

export async function preventivas(situacoes: SituacaoTrilheiro[], trilheiro?: TrilheiroManut, hoje = hojeSP()): Promise<PreventivaComSituacao[]> {
  const planos = await prisma.manutPreventivaPlano.findMany({
    where: { ativo: true, ...(trilheiro ? { trilheiro } : {}) },
    select: {
      id: true,
      trilheiro: true,
      nome: true,
      intervaloDias: true,
      feitas: { select: { data: true, feitoPor: true }, orderBy: { data: 'desc' }, take: 1 },
    },
    orderBy: [{ trilheiro: 'asc' }, { nome: 'asc' }],
  });
  const porTrilheiro = new Map(situacoes.map((s) => [s.trilheiro, s]));
  return planos
    .map((p) => {
      const s = porTrilheiro.get(p.trilheiro as TrilheiroManut);
      const ultima = iso(p.feitas[0]?.data);
      return {
        id: p.id,
        trilheiro: p.trilheiro as TrilheiroManut,
        nome: p.nome,
        intervaloDias: p.intervaloDias,
        ultima,
        ultimaPor: p.feitas[0]?.feitoPor ?? null,
        situacao: situacaoPreventiva({
          intervaloDias: p.intervaloDias,
          ultima,
          hoje,
          chegada: s?.naUsina ? s.chegada : null,
          saidaPrevista: s?.naUsina ? s.saidaPrevista : null,
        }),
      };
    })
    .sort((a, b) => pesoPreventiva(a.situacao.estado) - pesoPreventiva(b.situacao.estado) || a.trilheiro.localeCompare(b.trilheiro));
}

export async function criarPlano(p: { trilheiro: TrilheiroManut; nome: string; intervaloDias: number | null }, ator: Ator): Promise<void> {
  await prisma.manutPreventivaPlano.create({
    data: { trilheiro: p.trilheiro as TrilheiroCod, nome: p.nome, intervaloDias: p.intervaloDias, criadoPorNome: ator.nome },
  });
}

export async function desativarPlano(id: string, por: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const p = await tx.manutPreventivaPlano.findUnique({ where: { id } });
    if (!p || !p.ativo) return;
    await guardarNaLixeira(tx, { tipo: 'Preventiva', rotulo: `${p.trilheiro} · ${p.nome}`, por, passos: [{ acao: 'atualizar', modelo: 'ManutPreventivaPlano', id, dados: { ativo: true } }] });
    await tx.manutPreventivaPlano.update({ where: { id }, data: { ativo: false } });
  });
}

export async function registrarPreventiva(
  r: { planoId: string; data: string; feitoPor: string; minutos: number | null; observacao: string | null },
  ator: Ator,
): Promise<ResultadoAcao> {
  const plano = await prisma.manutPreventivaPlano.findUnique({ where: { id: r.planoId }, select: { trilheiro: true, ativo: true } });
  if (!plano || !plano.ativo) return { ok: false, erro: 'Plano de preventiva não encontrado.' };
  await prisma.manutPreventivaFeita.create({
    data: {
      planoId: r.planoId,
      trilheiro: plano.trilheiro,
      data: dataBanco(r.data),
      feitoPor: r.feitoPor,
      minutos: r.minutos,
      observacao: r.observacao,
      lancadoPorId: ator.userId,
      lancadoPorNome: ator.nome,
    },
  });
  return { ok: true };
}

// ---------- Ficha do trilheiro ----------

export interface EstadoParte {
  id: string;
  nome: string;
  pior: GravidadeDefeito | null;
  texto: string;
  noAno: number;
}

export interface LinhaHistorico {
  quando: Date;
  tipo: 'DEFEITO' | 'PREVENTIVA';
  oque: string;
  status: StatusDefeito | null;
  lancou: string;
  fez: string | null;
  minutos: number | null;
  href: string | null;
}

export async function fichaDoTrilheiro(trilheiro: TrilheiroManut) {
  const ano = new Date().getUTCFullYear();
  const inicioAno = new Date(Date.UTC(ano, 0, 1));
  const [abertos, porParte, defeitosAno, feitasAno, ultimosDefeitos, ultimasFeitas] = await Promise.all([
    prisma.manutDefeito.findMany({ where: { trilheiro, status: { not: 'CONCLUIDO' } }, select: { parte: true, gravidade: true, descricao: true, status: true } }),
    prisma.manutDefeito.groupBy({ by: ['parte'], where: { trilheiro, lancadoEm: { gte: inicioAno } }, _count: { _all: true } }),
    prisma.manutDefeito.aggregate({ where: { trilheiro, lancadoEm: { gte: inicioAno } }, _count: { _all: true }, _sum: { minutos: true } }),
    prisma.manutPreventivaFeita.aggregate({ where: { trilheiro, data: { gte: inicioAno } }, _count: { _all: true }, _sum: { minutos: true } }),
    prisma.manutDefeito.findMany({
      where: { trilheiro },
      orderBy: { lancadoEm: 'desc' },
      take: 40,
      select: { id: true, lancadoEm: true, parte: true, item: true, descricao: true, status: true, lancadoPorNome: true, feitoPor: true, assumidoPorNome: true, minutos: true },
    }),
    prisma.manutPreventivaFeita.findMany({
      where: { trilheiro },
      orderBy: { data: 'desc' },
      take: 40,
      select: { data: true, feitoPor: true, minutos: true, lancadoPorNome: true, lancadoEm: true, observacao: true, plano: { select: { nome: true } } },
    }),
  ]);

  const contagem = new Map(porParte.map((p) => [p.parte, p._count._all]));
  const PESO: Record<GravidadeDefeito, number> = { PAROU: 0, RESTRICAO: 1, AVISO: 2 };
  const partes: EstadoParte[] = PARTES_TRILHEIRO.filter((p) => p.id !== 'OUTRO' || contagem.has('OUTRO')).map((p) => {
    const daParte = abertos.filter((a) => a.parte === p.id).sort((a, b) => PESO[a.gravidade] - PESO[b.gravidade]);
    const pior = daParte[0]?.gravidade ?? null;
    const texto = daParte.length
      ? `${daParte[0].descricao.slice(0, 48)}${daParte.length > 1 ? ` (+${daParte.length - 1})` : ''}`
      : 'Sem defeito aberto';
    return { id: p.id, nome: p.nome, pior, texto, noAno: contagem.get(p.id) ?? 0 };
  });

  const maisProblema = [...porParte].sort((a, b) => b._count._all - a._count._all)[0];

  const historico: LinhaHistorico[] = [
    ...ultimosDefeitos.map((d) => ({
      quando: d.lancadoEm,
      tipo: 'DEFEITO' as const,
      oque: `${nomeDoDefeito(d.parte, d.item)}: ${d.descricao}`,
      status: d.status,
      lancou: d.lancadoPorNome,
      fez: d.feitoPor ?? (d.status === 'ASSUMIDO' || d.status === 'AGUARDANDO_PECA' ? d.assumidoPorNome : null),
      minutos: d.minutos,
      href: `/manutencao/defeito/${d.id}`,
    })),
    ...ultimasFeitas.map((f) => ({
      quando: new Date(`${iso(f.data)}T12:00:00Z`),
      tipo: 'PREVENTIVA' as const,
      oque: f.observacao ? `${f.plano.nome}: ${f.observacao}` : f.plano.nome,
      status: null,
      lancou: f.lancadoPorNome,
      fez: f.feitoPor,
      minutos: f.minutos,
      href: null,
    })),
  ]
    .sort((a, b) => b.quando.getTime() - a.quando.getTime())
    .slice(0, 40);

  return {
    ano,
    partes,
    numeros: {
      defeitosAno: defeitosAno._count._all,
      parteMaisProblema: maisProblema ? { nome: nomeDaParte(maisProblema.parte), vezes: maisProblema._count._all } : null,
      preventivasAno: feitasAno._count._all,
      minutosAno: (defeitosAno._sum.minutos ?? 0) + (feitasAno._sum.minutos ?? 0),
    },
    historico,
  };
}

// ---------- Avisos de preventiva ----------

/** Quando o trilheiro chega na usina: avisa a manutenção das preventivas desta passagem (vencidas ou que vencem antes da saída). */
export async function avisarPreventivasNaChegada(trilheiro: string): Promise<void> {
  if (!(TRILHEIROS_MANUT as readonly string[]).includes(trilheiro)) return;
  const lista = (await preventivas(await situacaoDosTrilheiros(), trilheiro as TrilheiroManut)).filter((p) => p.situacao.estado !== 'EM_DIA');
  const aviso = avisoPreventivasNaChegada(trilheiro, lista.map((p) => p.nome));
  if (aviso) await enviarAvisoPush({ ...aviso, tag: `preventivas-chegada-${trilheiro}` }, 'MANUTENCAO');
}

/** Aviso do dia (cron da manhã): todas as preventivas vencidas, num aviso só. Devolve quantas eram. */
export async function avisarPreventivasVencidas(): Promise<number> {
  const vencidas = (await preventivas(await situacaoDosTrilheiros())).filter((p) => p.situacao.estado === 'VENCIDA');
  const aviso = avisoPreventivasVencidas(vencidas.map((p) => ({ trilheiro: p.trilheiro, nome: p.nome, texto: p.situacao.texto })));
  if (aviso) await enviarAvisoPush({ ...aviso, tag: 'preventivas-vencidas' }, 'MANUTENCAO');
  return vencidas.length;
}

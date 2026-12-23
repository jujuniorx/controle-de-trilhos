import { aprendidoDoSetor, ensinar } from '@/lib/services/aprendizado';
import { chaveObservacao } from '@/lib/domain/fraseGerencial';
import { prisma } from '@/lib/db';
import { ehMotivoCaminhao, lerMotivoCaminhao, type MotivoCaminhao } from '@/lib/domain/caminhaoMotivos';
import { montarRelatorioCaminhoes, type RelatorioCaminhoes } from '@/lib/domain/relatorioCaminhoes';
import { cadastros, metasDoAno } from '@/lib/services/configuracao';
import { buscarObservacaoRelatorio } from '@/lib/services/observacaoRelatorio';
import { somarDias } from '@/lib/usina/diasUteis';

/** Até este dia os motivos foram conferidos (planilhas das equipes e grupo) e vêm gravados; depois são lidos do lançamento. */
export const MOTIVOS_CAMINHAO_CONFERIDOS_ATE = '2026-12-16';

const iso = (d: Date) => d.toISOString().slice(0, 10);
const dataBanco = (s: string) => new Date(`${s}T00:00:00.000Z`);

export interface DiaMotivoCaminhao {
  data: string;
  caminhao: string;
  nome: string;
  soldas: number;
  reprovadas: number;
  motivo: MotivoCaminhao | null;
  origem: 'conferido' | 'lancamento' | null;
  observacao: string | null;
  /** Só cobra motivo de quem conta na meta e não está num período fora dela. */
  cobra: boolean;
}

/** Todos os dias de cada caminhão em operação. Antes do corte, só os dias que estão no histórico conferido. */
async function diasDosCaminhoes(inicio: string, fim: string): Promise<DiaMotivoCaminhao[]> {
  if (fim < inicio) return [];
  const faixa = { gte: dataBanco(inicio), lte: dataBanco(fim) };
  const anos = [...new Set([inicio, fim].map((d) => Number(d.slice(0, 4))))];
  const [lancados, gravados, cad, metas, aprendido] = await Promise.all([
    prisma.caminhaoSoldaDia.findMany({ where: { data: faixa }, select: { data: true, caminhao: true, producaoDiaria: true, perdaDiaria: true, observacao: true } }),
    prisma.caminhaoMotivoDia.findMany({ where: { data: faixa }, select: { data: true, caminhao: true, motivo: true } }),
    cadastros(),
    Promise.all(anos.map((a) => metasDoAno(a))),
    aprendidoDoSetor('caminhao'),
  ]);
  const doDia = new Map(lancados.map((l) => [`${iso(l.data)}|${l.caminhao}`, l]));
  const escolha = new Map(gravados.map((g) => [`${iso(g.data)}|${g.caminhao}`, g.motivo]));
  const saida: DiaMotivoCaminhao[] = [];
  for (let d = inicio; d <= fim; d = somarDias(d, 1)) {
    const cw = metas.find((m) => m.ano === Number(d.slice(0, 4)))!.caminhao;
    for (const c of cad.caminhoes) {
      const conta = cw.contam.includes(c.codigo);
      const chave = `${d}|${c.codigo}`;
      const l = doDia.get(chave);
      const g = escolha.get(chave);
      const historico = d <= MOTIVOS_CAMINHAO_CONFERIDOS_ATE;
      if (historico ? g === undefined && !l?.producaoDiaria : !c.ativo && !conta && !l) continue;
      const soldas = l?.producaoDiaria ?? 0;
      const gravado = ehMotivoCaminhao(g) ? g : null;
      const ensinado = aprendido.get(chaveObservacao(l?.observacao ?? ''))?.motivo;
      const motivo = soldas > 0 ? null : (gravado ?? (historico ? null : ehMotivoCaminhao(ensinado) ? ensinado : lerMotivoCaminhao(l?.observacao ?? null)));
      saida.push({
        data: d,
        caminhao: c.codigo,
        nome: c.apelido,
        soldas,
        reprovadas: l?.perdaDiaria ?? 0,
        motivo,
        origem: soldas > 0 ? null : gravado ? 'conferido' : motivo ? 'lancamento' : null,
        observacao: l?.observacao ?? null,
        cobra: conta && !historico && soldas === 0 && !cw.foraDaMeta.some((f) => f.caminhao === c.codigo && d >= f.inicio && d <= f.fim),
      });
    }
  }
  return saida;
}

export interface CaminhoesDoPeriodo {
  relatorio: RelatorioCaminhoes;
  /** Dias sem solda lidos do lançamento, do mais novo para o mais antigo. */
  dias: DiaMotivoCaminhao[];
}

/** Relatório dos caminhões do ano ou de um mês, até o último dia fechado. null = período sem lançamento. */
export async function caminhoesDoPeriodo(p: { ano: number; mes: number | null; inicio: string; fim: string }, hoje: string): Promise<CaminhoesDoPeriodo | null> {
  const fim = p.fim >= hoje ? somarDias(hoje, -1) : p.fim;
  if (fim < p.inicio) return null;
  const [dias, metas, cad, observacao, primeiras] = await Promise.all([
    diasDosCaminhoes(p.inicio, fim),
    metasDoAno(p.ano),
    cadastros(),
    buscarObservacaoRelatorio('caminhoes', p.ano),
    prisma.caminhaoSoldaDia.groupBy({ by: ['caminhao'], where: { producaoDiaria: { gt: 0 } }, _min: { data: true } }),
  ]);
  if (!dias.length) return null;
  const primeiraSolda = Object.fromEntries(primeiras.flatMap((x) => (x._min.data ? [[x.caminhao, iso(x._min.data)]] : [])));
  return {
    relatorio: montarRelatorioCaminhoes(dias, metas, cad.caminhoes, { ...p, fim }, primeiraSolda, observacao),
    dias: dias.filter((d) => d.cobra).reverse(),
  };
}

/** Dias fechados dos últimos 45 sem motivo nos caminhões da meta (aviso da tela inicial). */
export async function diasCaminhaoSemMotivo(hoje: string): Promise<{ quantos: number; ano: string }> {
  const inicio = [somarDias(hoje, -45), somarDias(MOTIVOS_CAMINHAO_CONFERIDOS_ATE, 1)].sort().at(-1)!;
  const faltam = (await diasDosCaminhoes(inicio, somarDias(hoje, -1))).filter((d) => d.cobra && !d.motivo);
  return { quantos: faltam.length, ano: (faltam[0]?.data ?? hoje).slice(0, 4) };
}

/** Grava o motivo escolhido. null volta para a leitura do lançamento. */
export async function salvarMotivoCaminhao(data: string, caminhao: string, motivo: MotivoCaminhao | null, autor: string): Promise<void> {
  if (!motivo) {
    const antes = await prisma.caminhaoSoldaDia.findMany({ where: { data: dataBanco(data) }, select: { caminhao: true, observacao: true } });
    await ensinar('caminhao', antes.find((l) => l.caminhao === caminhao)?.observacao, { motivo: null }, autor);
    await prisma.caminhaoMotivoDia.deleteMany({ where: { data: dataBanco(data), caminhao } });
    return;
  }
  const dia = await prisma.caminhaoSoldaDia.findMany({ where: { data: dataBanco(data) }, select: { caminhao: true, observacao: true } });
  await ensinar('caminhao', dia.find((l) => l.caminhao === caminhao)?.observacao, { motivo }, autor);
  await prisma.caminhaoMotivoDia.upsert({
    where: { data_caminhao: { data: dataBanco(data), caminhao } },
    update: { motivo, fonte: 'ESCOLHA', atualizadoPor: autor },
    create: { data: dataBanco(data), caminhao, motivo, fonte: 'ESCOLHA', atualizadoPor: autor },
  });
}

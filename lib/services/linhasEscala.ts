import { guardarNaLixeira } from '@/lib/services/descarte';
import { randomBytes } from 'node:crypto';
import { prisma } from '@/lib/db';
import {
  LINHAS_PADRAO,
  lerSemana,
  limparNome,
  limparDetalhe,
  moverNaOrdem,
  validarGrupo,
  validarItem,
  type LinhasEscala,
} from '@/lib/usina/escala';

/** Grupos e linhas da escala (ativos e desativados). Banco vazio cai nas linhas de sempre. */
export async function listarLinhas(): Promise<LinhasEscala> {
  const [grupos, itens] = await Promise.all([
    prisma.escalaGrupo.findMany({ orderBy: [{ ordem: 'asc' }, { criadoEm: 'asc' }] }),
    prisma.escalaItem.findMany({ orderBy: [{ ordem: 'asc' }, { criadoEm: 'asc' }] }),
  ]);
  if (grupos.length === 0) return LINHAS_PADRAO;
  return {
    grupos: grupos.map(({ id, nome, ordem, ativo }) => ({ id, nome, ordem, ativo })),
    itens: itens.map(({ id, rotulo, detalhe, grupoId, ordem, ativo }) => ({ id, rotulo, detalhe, grupoId, ordem, ativo })),
  };
}

/** Ids das linhas com algum dia marcado em qualquer semana salva. Linha usada não pode ser apagada, só desativada. */
export async function linhasEmUso(): Promise<Set<string>> {
  const semanas = await prisma.escalaSemana.findMany({ select: { semanaInicio: true, conteudo: true } });
  const usadas = new Set<string>();
  for (const s of semanas) {
    const lida = lerSemana(s.conteudo, s.semanaInicio.toISOString().slice(0, 10));
    for (const [id, porDia] of Object.entries(lida.celulas)) if (Object.values(porDia).some((c) => c)) usadas.add(id);
  }
  return usadas;
}

/** Pedido que a tela manda para editar grupos e linhas. */
export type PedidoLinhas =
  | { tipo: 'grupo'; op: 'salvar'; id?: string; nome: string }
  | { tipo: 'grupo'; op: 'ativo'; id: string; ativo: boolean }
  | { tipo: 'grupo'; op: 'mover'; id: string; direcao: -1 | 1 }
  | { tipo: 'grupo'; op: 'apagar'; id: string }
  | { tipo: 'item'; op: 'salvar'; id?: string; rotulo: string; detalhe: string; grupoId: string }
  | { tipo: 'item'; op: 'ativo'; id: string; ativo: boolean }
  | { tipo: 'item'; op: 'mover'; id: string; direcao: -1 | 1 }
  | { tipo: 'item'; op: 'apagar'; id: string };

type Resultado = { ok: true } | { ok: false; erro: string };

const SUMIU: Resultado = { ok: false, erro: 'Isso não existe mais. Recarregue a página.' };
const novoId = (prefixo: string) => `${prefixo}${randomBytes(4).toString('hex')}`;

/**
 * Grava o banco com as linhas de sempre na primeira edição, para quem nunca rodou a migração com os dados
 * (ex.: banco de teste) não perder as linhas ao criar a primeira.
 */
async function garantirLinhas() {
  if ((await prisma.escalaGrupo.count()) > 0) return;
  await prisma.$transaction([
    prisma.escalaGrupo.createMany({ data: LINHAS_PADRAO.grupos, skipDuplicates: true }),
    prisma.escalaItem.createMany({ data: LINHAS_PADRAO.itens, skipDuplicates: true }),
  ]);
}

export async function editarLinhas(p: PedidoLinhas, por: string): Promise<Resultado> {
  // O pedido vem da tela: só tipos e operações conhecidos.
  if (!p || (p.tipo !== 'grupo' && p.tipo !== 'item') || !['salvar', 'ativo', 'mover', 'apagar'].includes(p.op)) {
    return { ok: false, erro: 'Pedido inválido. Recarregue a página.' };
  }
  if (p.op !== 'salvar' && typeof p.id !== 'string') return SUMIU;
  await garantirLinhas();
  const l = await listarLinhas();
  return p.tipo === 'grupo' ? editarGrupo(p, l, por) : editarItem(p, l, por);
}

async function editarGrupo(p: Extract<PedidoLinhas, { tipo: 'grupo' }>, l: LinhasEscala, por: string): Promise<Resultado> {
  if (p.op === 'salvar') {
    const nome = limparNome(p.nome);
    const atual = p.id ? l.grupos.find((g) => g.id === p.id) : undefined;
    if (p.id && !atual) return SUMIU;
    const erro = validarGrupo({ id: atual?.id, nome }, l.grupos);
    if (erro) return { ok: false, erro };
    if (atual) await prisma.escalaGrupo.update({ where: { id: atual.id }, data: { nome } });
    else await prisma.escalaGrupo.create({ data: { id: novoId('G'), nome, ordem: Math.max(0, ...l.grupos.map((g) => g.ordem)) + 1 } });
    return { ok: true };
  }
  const g = l.grupos.find((x) => x.id === p.id);
  if (!g) return SUMIU;
  if (p.op === 'ativo') {
    await prisma.escalaGrupo.update({ where: { id: g.id }, data: { ativo: Boolean(p.ativo) } });
    return { ok: true };
  }
  if (p.op === 'mover') {
    const nova = moverNaOrdem(l.grupos, g.id, p.direcao === -1 ? -1 : 1);
    if (!nova) return { ok: true };
    await prisma.$transaction(nova.map((x) => prisma.escalaGrupo.update({ where: { id: x.id }, data: { ordem: x.ordem } })));
    return { ok: true };
  }
  if (l.itens.some((i) => i.grupoId === g.id)) return { ok: false, erro: `${g.nome} ainda tem linhas. Mude as linhas de grupo ou desative o grupo.` };
  await prisma.$transaction(async (tx) => {
    const registro = await tx.escalaGrupo.findUniqueOrThrow({ where: { id: g.id } });
    await guardarNaLixeira(tx, { tipo: 'Grupo da escala', rotulo: registro.nome, por, passos: [{ acao: 'criar', modelo: 'EscalaGrupo', registros: [registro] }] });
    await tx.escalaGrupo.delete({ where: { id: g.id } });
  });
  return { ok: true };
}

async function editarItem(p: Extract<PedidoLinhas, { tipo: 'item' }>, l: LinhasEscala, por: string): Promise<Resultado> {
  if (p.op === 'salvar') {
    const atual = p.id ? l.itens.find((i) => i.id === p.id) : undefined;
    if (p.id && !atual) return SUMIU;
    const dados = { rotulo: limparNome(p.rotulo), detalhe: limparDetalhe(p.detalhe), grupoId: String(p.grupoId ?? '') };
    const erro = validarItem({ id: atual?.id, ...dados }, l);
    if (erro) return { ok: false, erro };
    // Linha nova, ou que mudou de grupo, entra no fim do grupo.
    const fimDoGrupo = Math.max(0, ...l.itens.filter((i) => i.grupoId === dados.grupoId && i.id !== atual?.id).map((i) => i.ordem)) + 1;
    if (atual) {
      await prisma.escalaItem.update({
        where: { id: atual.id },
        data: { ...dados, ...(atual.grupoId !== dados.grupoId ? { ordem: fimDoGrupo } : {}) },
      });
    } else {
      await prisma.escalaItem.create({ data: { id: novoId('I'), ...dados, ordem: fimDoGrupo } });
    }
    return { ok: true };
  }
  const item = l.itens.find((x) => x.id === p.id);
  if (!item) return SUMIU;
  if (p.op === 'ativo') {
    await prisma.escalaItem.update({ where: { id: item.id }, data: { ativo: Boolean(p.ativo) } });
    return { ok: true };
  }
  if (p.op === 'mover') {
    const nova = moverNaOrdem(
      l.itens.filter((i) => i.grupoId === item.grupoId),
      item.id,
      p.direcao === -1 ? -1 : 1,
    );
    if (!nova) return { ok: true };
    await prisma.$transaction(nova.map((x) => prisma.escalaItem.update({ where: { id: x.id }, data: { ordem: x.ordem } })));
    return { ok: true };
  }
  if ((await linhasEmUso()).has(item.id)) return { ok: false, erro: `${item.rotulo} já tem dias marcados na escala. Desative em vez de apagar.` };
  await prisma.$transaction(async (tx) => {
    const registro = await tx.escalaItem.findUniqueOrThrow({ where: { id: item.id } });
    await guardarNaLixeira(tx, { tipo: 'Linha da escala', rotulo: registro.rotulo, por, passos: [{ acao: 'criar', modelo: 'EscalaItem', registros: [registro] }] });
    await tx.escalaItem.delete({ where: { id: item.id } });
  });
  return { ok: true };
}

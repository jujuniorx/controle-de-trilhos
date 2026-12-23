import { guardarNaLixeira } from '@/lib/services/descarte';
import { randomBytes } from 'node:crypto';
import { prisma } from '@/lib/db';
import { lerSemana, SITUACOES_PADRAO, validarSituacao, limparNome, limparLetra, type Situacao } from '@/lib/usina/escala';

/** Todas as situações (ativas e desativadas), na ordem da tela. Banco vazio cai nas de sempre. */
export async function listarSituacoes(): Promise<Situacao[]> {
  const linhas = await prisma.situacaoEscala.findMany({ orderBy: [{ ordem: 'asc' }, { criadoEm: 'asc' }] });
  if (linhas.length === 0) return SITUACOES_PADRAO;
  return linhas.map(({ codigo, nome, letra, cor, ativa, fixa, ordem }) => ({ codigo, nome, letra, cor, ativa, fixa, ordem }));
}

/** Códigos marcados em algum dia de qualquer semana salva. Situação usada não pode ser apagada, só desativada. */
export async function codigosEmUso(): Promise<Set<string>> {
  const semanas = await prisma.escalaSemana.findMany({ select: { semanaInicio: true, conteudo: true } });
  const usados = new Set<string>();
  for (const s of semanas) {
    const lida = lerSemana(s.conteudo, s.semanaInicio.toISOString().slice(0, 10));
    for (const porDia of Object.values(lida.celulas)) for (const c of Object.values(porDia)) if (c) usados.add(c);
  }
  return usados;
}

type Resultado = { ok: true } | { ok: false; erro: string };

/** Cria (sem código) ou edita uma situação. Operação mantém a letra vazia e não muda de nome. */
export async function salvarSituacao(dados: { codigo?: string; nome: unknown; letra: unknown; cor: unknown }): Promise<Resultado> {
  const todas = await listarSituacoes();
  const atual = dados.codigo ? todas.find((s) => s.codigo === dados.codigo) : undefined;
  if (dados.codigo && !atual) return { ok: false, erro: 'Essa situação não existe mais. Recarregue a página.' };
  const nome = atual?.fixa ? atual.nome : limparNome(dados.nome);
  const letra = atual?.fixa ? '' : limparLetra(dados.letra);
  const cor = String(dados.cor ?? '');
  const erro = validarSituacao({ codigo: atual?.codigo, nome, letra, cor }, todas);
  if (erro) return { ok: false, erro };

  if (atual) {
    await prisma.situacaoEscala.update({ where: { codigo: atual.codigo }, data: { nome, letra, cor } });
  } else {
    const ordem = Math.max(0, ...todas.map((s) => s.ordem)) + 1;
    const codigo = `S${randomBytes(4).toString('hex')}`;
    await prisma.situacaoEscala.create({ data: { codigo, nome, letra, cor, ordem } });
  }
  return { ok: true };
}

/** Desativa (some dos botões e da legenda; os dias já marcados continuam) ou reativa. */
export async function mudarAtivaSituacao(codigo: string, ativa: boolean): Promise<Resultado> {
  const todas = await listarSituacoes();
  const s = todas.find((x) => x.codigo === codigo);
  if (!s) return { ok: false, erro: 'Essa situação não existe mais. Recarregue a página.' };
  if (s.fixa && !ativa) return { ok: false, erro: `${s.nome} não pode ser desativada.` };
  if (ativa) {
    const erro = validarSituacao({ ...s, ativa: true }, todas);
    if (erro) return { ok: false, erro: `Não deu para reativar: ${erro.charAt(0).toLowerCase()}${erro.slice(1)}` };
  }
  await prisma.situacaoEscala.update({ where: { codigo }, data: { ativa } });
  return { ok: true };
}

/** Apaga de vez: só se nunca foi marcada em nenhum dia. */
export async function apagarSituacao(codigo: string, por: string): Promise<Resultado> {
  const s = (await listarSituacoes()).find((x) => x.codigo === codigo);
  if (!s) return { ok: false, erro: 'Essa situação não existe mais. Recarregue a página.' };
  if (s.fixa) return { ok: false, erro: `${s.nome} não pode ser apagada.` };
  if ((await codigosEmUso()).has(codigo)) {
    return { ok: false, erro: `${s.nome} já foi marcada em algum dia. Desative em vez de apagar.` };
  }
  await prisma.$transaction(async (tx) => {
    const registro = await tx.situacaoEscala.findUniqueOrThrow({ where: { codigo } });
    await guardarNaLixeira(tx, { tipo: 'Situação da escala', rotulo: `${registro.letra} · ${registro.nome}`, por, passos: [{ acao: 'criar', modelo: 'SituacaoEscala', registros: [registro] }] });
    await tx.situacaoEscala.delete({ where: { codigo } });
  });
  return { ok: true };
}

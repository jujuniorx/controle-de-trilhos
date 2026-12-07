import { prisma } from '@/lib/db';
import { normalizarLocal } from '@/lib/domain/local';
import { chaveBusca, sugerirLocal } from '@/lib/domain/locais';

/** Nomes certos dos locais, para a Portaria e o Pátio escolherem (os que estão em revisão ficam de fora). */
export async function listarLocais(): Promise<string[]> {
  // Sem o cadastro (fora do ar), o campo continua funcionando como texto livre.
  const l = await prisma.local.findMany({ where: { revisar: false }, select: { nome: true }, orderBy: { nome: 'asc' } }).catch(() => []);
  return l.map((x) => x.nome);
}

/**
 * Local como vai para o banco. A mesma cidade escrita de outro jeito ("embuguacu-sp") vira a grafia do cadastro
 * ("EMBU-GUAÇU"). Um local que não está no cadastro é gravado como foi digitado (em maiúsculas) e fica para o
 * escritório revisar, com o local mais parecido como sugestão. Nunca impede de salvar: se o cadastro falhar, grava o
 * texto padronizado.
 */
export async function localParaGravar(valor: string | null | undefined, quem: string | null = null): Promise<string> {
  const texto = normalizarLocal(valor);
  const chave = chaveBusca(texto);
  if (!chave) return texto;
  try {
    const existente = await prisma.local.findUnique({ where: { chave }, select: { nome: true } });
    if (existente) return existente.nome;
    const sugestao = sugerirLocal(texto, await listarLocais());
    await prisma.local.create({ data: { nome: texto, chave, revisar: true, sugestao, criadoPor: quem } });
  } catch {
    // Duas pessoas cadastrando o mesmo local ao mesmo tempo, ou o cadastro fora do ar: grava o texto e segue.
  }
  return texto;
}

/** Quantas cidades digitadas esperam o escritório (selo no Início). Nunca derruba a página. */
export async function contarLocaisParaRevisar(): Promise<number> {
  return prisma.local.count({ where: { revisar: true } }).catch(() => 0);
}

/** Locais gravados em cada coluna: origem e destino dos caminhões (vagão tem origem própria, ZSO/LSE). */
async function valoresGravados(): Promise<{ valor: string; registros: number }[]> {
  const [mo, md, co, cd] = await Promise.all([
    prisma.movimentacao.groupBy({ by: ['origem'], where: { tipoTransporte: { not: 'VAGAO' }, origem: { not: null } }, _count: true }),
    prisma.movimentacao.groupBy({ by: ['destino'], where: { tipoTransporte: { not: 'VAGAO' }, destino: { not: null } }, _count: true }),
    prisma.chegadaCaminhao.groupBy({ by: ['origem'], where: { origem: { not: null } }, _count: true }),
    prisma.chegadaCaminhao.groupBy({ by: ['destinoCarga'], where: { destinoCarga: { not: null } }, _count: true }),
  ]);
  return [
    ...mo.map((x) => ({ valor: x.origem!, registros: x._count })),
    ...md.map((x) => ({ valor: x.destino!, registros: x._count })),
    ...co.map((x) => ({ valor: x.origem!, registros: x._count })),
    ...cd.map((x) => ({ valor: x.destinoCarga!, registros: x._count })),
  ];
}

export interface LocalCadastro {
  id: string;
  nome: string;
  revisar: boolean;
  sugestao: string | null;
  criadoPor: string | null;
  criadoEm: Date;
  /** Quantos lançamentos usam este local (qualquer grafia da mesma cidade). */
  registros: number;
}

export async function listarCadastroLocais(): Promise<LocalCadastro[]> {
  const [locais, valores] = await Promise.all([prisma.local.findMany({ orderBy: { nome: 'asc' } }), valoresGravados()]);
  const porChave = new Map<string, number>();
  for (const v of valores) {
    const k = chaveBusca(v.valor);
    porChave.set(k, (porChave.get(k) ?? 0) + v.registros);
  }
  return locais.map((l) => ({ id: l.id, nome: l.nome, revisar: l.revisar, sugestao: l.sugestao, criadoPor: l.criadoPor, criadoEm: l.criadoEm, registros: porChave.get(l.chave) ?? 0 }));
}

/** Troca, em todos os lançamentos de caminhão, as grafias com a chave `de` pelo nome `para`. */
async function trocarNosRegistros(de: string, para: string): Promise<number> {
  const grafias = [...new Set((await valoresGravados()).map((v) => v.valor).filter((v) => chaveBusca(v) === de))];
  if (!grafias.length) return 0;
  const naoVagao = { tipoTransporte: { not: 'VAGAO' as const } };
  const r = await prisma.$transaction([
    prisma.movimentacao.updateMany({ where: { ...naoVagao, origem: { in: grafias } }, data: { origem: para } }),
    prisma.movimentacao.updateMany({ where: { ...naoVagao, destino: { in: grafias } }, data: { destino: para } }),
    prisma.chegadaCaminhao.updateMany({ where: { origem: { in: grafias } }, data: { origem: para } }),
    prisma.chegadaCaminhao.updateMany({ where: { destinoCarga: { in: grafias } }, data: { destinoCarga: para } }),
  ]);
  return r.reduce((t, x) => t + x.count, 0);
}

/** Local em revisão era outro já cadastrado: os lançamentos passam para o certo e o da revisão some. */
export async function juntarLocal(id: string, destinoId: string): Promise<number> {
  const [l, destino] = await Promise.all([prisma.local.findUnique({ where: { id } }), prisma.local.findUnique({ where: { id: destinoId } })]);
  if (!l || !destino || l.id === destino.id) throw new Error('Local não encontrado.');
  const n = await trocarNosRegistros(l.chave, destino.nome);
  await prisma.local.delete({ where: { id: l.id } });
  return n;
}

/** Local em revisão é uma cidade nova de verdade: entra no cadastro. */
export async function aprovarLocal(id: string): Promise<void> {
  await prisma.local.update({ where: { id }, data: { revisar: false, sugestao: null } });
}

/** Corrige o nome de um local (ex.: acento que faltou) em todos os lançamentos. Nome de outro local já existente: junta. */
export async function renomearLocal(id: string, novoNome: string): Promise<number> {
  const nome = normalizarLocal(novoNome);
  const chave = chaveBusca(nome);
  if (!chave) throw new Error('Informe o nome do local.');
  const l = await prisma.local.findUnique({ where: { id } });
  if (!l) throw new Error('Local não encontrado.');
  const outro = await prisma.local.findUnique({ where: { chave } });
  if (outro && outro.id !== l.id) return juntarLocal(l.id, outro.id);
  const n = await trocarNosRegistros(l.chave, nome);
  await prisma.local.update({ where: { id: l.id }, data: { nome, chave } });
  return n;
}

import { prisma } from '@/lib/db';
import { normalizarLocal } from '@/lib/domain/local';
import { reconhecerCidade } from '@/lib/domain/cidades';
import { chaveBusca, juntarLocais, separarLocais } from '@/lib/domain/locais';

/** Nomes certos dos locais, para a Portaria e o Pátio escolherem (os que estão em revisão ficam de fora). */
export async function listarLocais(): Promise<string[]> {
  // Sem o cadastro (fora do ar), o campo continua funcionando como texto livre.
  const l = await prisma.local.findMany({ where: { revisar: false }, select: { nome: true }, orderBy: { nome: 'asc' } }).catch(() => []);
  return l.map((x) => x.nome);
}

/**
 * Local como vai para o banco, com a cidade reconhecida sozinha ("sao jose do rio preto" vira "SÃO JOSÉ DO RIO PRETO",
 * "embuguacu-sp" vira "EMBU-GUAÇU"). Lugar que o sistema não conhece é gravado como foi digitado, sem pedir nada a
 * ninguém. Vários destinos no mesmo campo ("SÃO VICENTE / PARATINGA") passam um a um e são gravados juntos. Nunca
 * impede de salvar.
 */
export async function localParaGravar(valor: string | null | undefined, quem: string | null = null): Promise<string> {
  const partes = separarLocais(normalizarLocal(valor));
  if (partes.length === 0) return normalizarLocal(valor);
  const certos: string[] = [];
  for (const p of partes) certos.push(await umLocalParaGravar(p, quem));
  return juntarLocais(certos);
}

async function umLocalParaGravar(valor: string, quem: string | null): Promise<string> {
  const texto = normalizarLocal(valor);
  if (!chaveBusca(texto)) return texto;
  const { nome, reconhecida } = reconhecerCidade(texto, await listarLocais());
  const chave = chaveBusca(nome);
  try {
    // Entra na lista das cidades usadas; `revisar` marca só o que o sistema não reconheceu.
    await prisma.local.upsert({
      where: { chave },
      create: { nome, chave, revisar: !reconhecida, criadoPor: quem },
      update: reconhecida ? { nome, revisar: false, sugestao: null } : {},
    });
  } catch {
    // Duas pessoas gravando a mesma cidade ao mesmo tempo, ou o cadastro fora do ar: grava o texto e segue.
  }
  return nome;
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
  // Um campo com dois destinos conta para as duas cidades.
  const porChave = new Map<string, number>();
  for (const v of valores) {
    for (const parte of separarLocais(v.valor)) {
      const k = chaveBusca(parte);
      porChave.set(k, (porChave.get(k) ?? 0) + v.registros);
    }
  }
  return locais.map((l) => ({ id: l.id, nome: l.nome, revisar: l.revisar, sugestao: l.sugestao, criadoPor: l.criadoPor, criadoEm: l.criadoEm, registros: porChave.get(l.chave) ?? 0 }));
}

/**
 * Troca, em todos os lançamentos de caminhão, a cidade de chave `de` pelo nome `para`, inclusive quando ela está num
 * campo com mais de um destino ("SÃO VICENTE / PARATINGA" continua com as duas, só a trocada muda).
 */
async function trocarNosRegistros(de: string, para: string): Promise<number> {
  const trocas = new Map<string, string>();
  for (const { valor } of await valoresGravados()) {
    const partes = separarLocais(valor);
    if (!partes.some((p) => chaveBusca(p) === de)) continue;
    const novo = juntarLocais(partes.map((p) => (chaveBusca(p) === de ? para : p)));
    if (novo !== valor) trocas.set(valor, novo);
  }
  if (!trocas.size) return 0;
  const naoVagao = { tipoTransporte: { not: 'VAGAO' as const } };
  let n = 0;
  for (const [antes, depois] of trocas) {
    const r = await prisma.$transaction([
      prisma.movimentacao.updateMany({ where: { ...naoVagao, origem: antes }, data: { origem: depois } }),
      prisma.movimentacao.updateMany({ where: { ...naoVagao, destino: antes }, data: { destino: depois } }),
      prisma.chegadaCaminhao.updateMany({ where: { origem: antes }, data: { origem: depois } }),
      prisma.chegadaCaminhao.updateMany({ where: { destinoCarga: antes }, data: { destinoCarga: depois } }),
    ]);
    n += r.reduce((t, x) => t + x.count, 0);
  }
  return n;
}

/** Dois registros da mesma cidade: os lançamentos passam para o certo e o outro some. */
async function juntarLocal(id: string, destinoId: string): Promise<number> {
  const [l, destino] = await Promise.all([prisma.local.findUnique({ where: { id } }), prisma.local.findUnique({ where: { id: destinoId } })]);
  if (!l || !destino || l.id === destino.id) throw new Error('Local não encontrado.');
  const n = await trocarNosRegistros(l.chave, destino.nome);
  await prisma.local.delete({ where: { id: l.id } });
  return n;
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
  await prisma.local.update({ where: { id: l.id }, data: { nome, chave, revisar: false, sugestao: null } });
  return n;
}

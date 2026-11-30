import { prisma } from '@/lib/db';
import { resumirMotorista, type MotoristaEncontrado } from '@/lib/domain/motoristaPortaria';
import { formatarTelefone } from '@/lib/domain/portaria';

/** Quantas viagens de cada tabela entram na busca (as mais recentes). */
const LIMITE = 40;

const num = (d: unknown) => (d == null ? null : Number(d));

/**
 * Portaria: tudo o que já foi preenchido para este telefone, nas cargas (Movimentacao) e nas descargas
 * (ChegadaCaminhao). Só leitura. Telefone com menos de 10 números não busca nada.
 */
export async function buscarMotoristaPorTelefone(telefoneDigitado: string, excluirId?: string): Promise<MotoristaEncontrado | null> {
  const telefone = telefoneDigitado.replace(/\D/g, '');
  if (telefone.length < 10) return null;
  // O telefone é gravado só com números; o formatado cobre algum registro antigo gravado com máscara.
  const formas = [telefone, formatarTelefone(telefone)];
  // A viagem que está aberta na tela não conta como "anterior".
  const fora = excluirId ? { id: { not: excluirId } } : {};

  const campos = {
    motoristaNome: true,
    motoristaTelefone: true,
    transportadora: true,
    placaCavalo: true,
    placaCarreta: true,
    placaCarreta2: true,
    capacidadeCarga: true,
    comprimentoCarreta: true,
  } as const;

  const [cargas, descargas] = await Promise.all([
    prisma.movimentacao.findMany({
      where: { motoristaTelefone: { in: formas }, ...fora },
      select: { ...campos, createdAt: true, chegadaPortariaEm: true },
      orderBy: { createdAt: 'desc' },
      take: LIMITE,
    }),
    prisma.chegadaCaminhao.findMany({
      where: { motoristaTelefone: { in: formas }, canceladaEm: null, ...fora },
      select: { ...campos, criadoEm: true, liberadaEm: true },
      orderBy: { criadoEm: 'desc' },
      take: LIMITE,
    }),
  ]);

  const viagem = (r: (typeof cargas)[number] | (typeof descargas)[number], quando: Date) => ({
    quando,
    nome: r.motoristaNome,
    telefone: r.motoristaTelefone,
    transportadora: r.transportadora,
    placaCavalo: r.placaCavalo,
    placaCarreta: r.placaCarreta,
    placaCarreta2: r.placaCarreta2,
    capacidadeCarga: num(r.capacidadeCarga),
    comprimentoCarreta: num(r.comprimentoCarreta),
  });

  return resumirMotorista([
    ...cargas.map((r) => viagem(r, r.chegadaPortariaEm ?? r.createdAt)),
    ...descargas.map((r) => viagem(r, r.liberadaEm ?? r.criadoEm)),
  ]);
}

import { prisma } from '@/lib/db';
import { chaveObservacao } from '@/lib/domain/fraseGerencial';
import type { FrasesAprendidas, SetorObs } from '@/lib/domain/aprendizado';

export type { FrasesAprendidas, SetorObs };

interface Aprendido {
  frase: string | null;
  motivo: string | null;
  manutencao: string | null;
}

/** Tudo o que foi ensinado em um setor, pela chave da observação. Falha na leitura não derruba a tela. */
export async function aprendidoDoSetor(setor: SetorObs): Promise<Map<string, Aprendido>> {
  try {
    const linhas = await prisma.observacaoAprendida.findMany({ where: { setor } });
    return new Map(linhas.map((l) => [l.chave, { frase: l.frase, motivo: l.motivo, manutencao: l.manutencao }]));
  } catch {
    return new Map();
  }
}

export async function frasesAprendidas(setor: SetorObs): Promise<FrasesAprendidas> {
  const mapa = await aprendidoDoSetor(setor);
  return Object.fromEntries([...mapa].flatMap(([chave, a]) => (a.frase === null ? [] : [[chave, a.frase]])));
}

/** Guarda só o que veio; o resto do que já foi ensinado para a mesma observação continua. */
export async function ensinar(setor: SetorObs, observacao: string | null | undefined, dados: Partial<Aprendido>, autor: string): Promise<void> {
  const chave = chaveObservacao(observacao ?? '');
  if (!chave) return;
  await prisma.observacaoAprendida.upsert({
    where: { setor_chave: { setor, chave } },
    update: { ...dados, atualizadoPor: autor },
    create: { setor, chave, ...dados, atualizadoPor: autor },
  });
}

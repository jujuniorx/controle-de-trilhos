import { chaveObservacao, fraseGerencial } from '@/lib/domain/fraseGerencial';

export type SetorObs = 'estaleiro' | 'geracao' | 'serra' | 'caminhao' | 'trilheiros';

/** Frases ensinadas de um setor: chave da observação -> frase. Frase vazia = não mostrar nada no relatório. */
export type FrasesAprendidas = Record<string, string>;

/** A frase que vai para o relatório: a ensinada vale mais que a das regras. */
export function fraseDoRelatorio(observacao: string | null | undefined, aprendidas: FrasesAprendidas = {}): { frase: string | null; origem: 'ensinada' | 'regra' | 'original' } {
  const chave = chaveObservacao(observacao ?? '');
  if (!chave) return { frase: null, origem: 'regra' };
  if (Object.prototype.hasOwnProperty.call(aprendidas, chave)) return { frase: aprendidas[chave] || null, origem: 'ensinada' };
  const r = fraseGerencial(observacao!);
  return { frase: r.frase, origem: r.reconhecido ? 'regra' : 'original' };
}

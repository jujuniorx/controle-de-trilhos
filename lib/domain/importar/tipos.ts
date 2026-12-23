/** Um lançamento lido de uma mensagem ou planilha, antes de comparar com o que já está no sistema. */
export type ItemImportado =
  | { tipo: 'estaleiro'; data: string; soldas: number | null; cortes: number | null; observacao: string | null }
  | { tipo: 'caminhao'; data: string; caminhao: 'CW01' | 'CW02' | 'CW03'; soldas: number | null; reprovadas: number | null; observacao: string | null }
  | { tipo: 'serra'; data: string; ativo: 'W61' | 'W62'; barras: number | null; jacares: number | null; observacao: string | null }
  | {
      tipo: 'geracao';
      data: string;
      lider: 'ALECIO' | 'BRUNO' | 'REGINALDO';
      local: string | null;
      corteM: number | null;
      observacao: string | null;
      carretas: { perfis: string[]; quantidade: number | null; carregamentoM: number | null; deixadaViaM: number | null }[];
    }
  | { tipo: 'trilheiro'; data: string; trilheiro: 'E40' | 'E42' | 'E46'; barras: number | null; local: string | null; observacao: string | null };

export const itemDe = (i: ItemImportado) => (i.tipo === 'caminhao' ? i.caminhao : i.tipo === 'serra' ? i.ativo : i.tipo === 'geracao' ? i.lider : i.tipo === 'trilheiro' ? i.trilheiro : 'estaleiro');
export const chaveItem = (i: ItemImportado) => `${i.tipo}|${i.data}|${itemDe(i)}`;

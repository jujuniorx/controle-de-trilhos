/** Turmas da geração de trilho, na ordem das colunas da planilha (puro, sem banco: pode ir para o navegador). */
export const TURMAS_GERACAO = [
  { codigo: 'ALECIO', nome: 'Alécio' },
  { codigo: 'DONIZETE', nome: 'Donizete' },
  { codigo: 'BRUNO', nome: 'Bruno' },
  { codigo: 'JEAN', nome: 'Jean' },
  { codigo: 'REGINALDO', nome: 'Reginaldo' },
] as const;

/** Equipes que aparecem nos novos lançamentos (Donizete e Bruno ficam fora; o histórico continua no relatório). */
export const TURMAS_GERACAO_LANCAMENTO = TURMAS_GERACAO.filter((t) => t.codigo === 'ALECIO' || t.codigo === 'JEAN' || t.codigo === 'REGINALDO');

/**
 * Data que vale para relatórios e para a planilha de recebidos: no recebimento é a data de CARREGAMENTO (quando a
 * carga saiu da origem), não a de chegada na usina. Recebimento antigo sem data de carregamento usa a de chegada.
 * No remetido é a data do envio. O estoque continua pela chegada, que é quando o trilho entra fisicamente.
 */
export function dataQueVale(m: { tipo: string; dataMovimentacao: Date | null; dataCarregamento?: Date | null; createdAt?: Date }): Date | null {
  if (m.tipo === 'RECEBIMENTO' && m.dataCarregamento) return m.dataCarregamento;
  return m.dataMovimentacao ?? m.createdAt ?? null;
}

/**
 * Filtro de período pela data que vale: remetido pela data do envio; recebimento pela de carregamento, ou pela de
 * chegada quando é antigo e não tem carregamento.
 */
export function filtroDataQueVale(intervalo: { gte?: Date; lte?: Date }) {
  return {
    OR: [
      { tipo: 'REMETIDO' as const, dataMovimentacao: intervalo },
      { tipo: 'RECEBIMENTO' as const, dataCarregamento: intervalo },
      { tipo: 'RECEBIMENTO' as const, dataCarregamento: null, dataMovimentacao: intervalo },
    ],
  };
}

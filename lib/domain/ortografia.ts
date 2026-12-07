// Correção das palavras escritas sem acento ou com erro comum nos textos livres (observações). Só troca palavras
// inteiras de uma lista fechada, sem acento e sem ambiguidade: uma palavra que não está na lista nunca muda. Mantém
// o jeito de escrever: MAQUINA vira MÁQUINA, Maquina vira Máquina, maquina vira máquina.

const CORRECOES: Record<string, string> = {
  // Equipamentos e operação
  maquina: 'máquina', maquinas: 'máquinas',
  caminhao: 'caminhão', caminhoes: 'caminhões',
  vagao: 'vagão', vagoes: 'vagões',
  ferroviario: 'ferroviário', ferroviaria: 'ferroviária', ferroviarios: 'ferroviários',
  patio: 'pátio',
  eletrica: 'elétrica', eletrico: 'elétrico',
  hidraulica: 'hidráulica', hidraulico: 'hidráulico',
  mecanico: 'mecânico', mecanica: 'mecânica',
  tecnico: 'técnico', tecnica: 'técnica',
  manutencao: 'manutenção', producao: 'produção', medicao: 'medição', calibracao: 'calibração',
  liberacao: 'liberação', observacao: 'observação', operacao: 'operação', instalacao: 'instalação',
  lubrificacao: 'lubrificação', regiao: 'região', atencao: 'atenção', condicao: 'condição', condicoes: 'condições',
  servico: 'serviço', servicos: 'serviços', proximo: 'próximo', proxima: 'próxima', transito: 'trânsito',
  // Palavras curtas do dia a dia
  nao: 'não', ja: 'já', ate: 'até', tambem: 'também', entao: 'então', porem: 'porém', voce: 'você',
  estao: 'estão', sao: 'são', apos: 'após', unica: 'única', unico: 'único',
};

/** Nomes dos caminhões de solda escritos com a letra O no lugar do zero ("CWO1" é o CW01). */
const CW_COM_LETRA_O = /\b[Cc][Ww][Oo](\d)\b/g;

function mesmoJeito(original: string, certo: string): string {
  if (original === original.toLocaleUpperCase('pt-BR')) return certo.toLocaleUpperCase('pt-BR');
  if (original[0] === original[0]!.toLocaleUpperCase('pt-BR')) return certo[0]!.toLocaleUpperCase('pt-BR') + certo.slice(1);
  return certo;
}

/** Texto com as palavras da lista corrigidas. Texto vazio ou sem nada da lista volta igual. */
export function corrigirTexto(texto: string): string {
  if (!texto) return texto;
  return texto
    .replace(/[A-Za-zÀ-ÿ]+/g, (palavra) => {
      const certo = CORRECOES[palavra.toLocaleLowerCase('pt-BR')];
      return certo ? mesmoJeito(palavra, certo) : palavra;
    })
    .replace(CW_COM_LETRA_O, 'CW0$1');
}

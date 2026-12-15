import { MOTIVOS_TRILHEIRO } from '@/lib/domain/motivosTrilheiro';

/**
 * Observações padrão da Usina: escolhe-se uma opção da lista e, se quiser, completa com um texto.
 * O que vai para o banco continua sendo um texto só ("Opção: complemento"), então não muda o esquema
 * e as observações antigas continuam valendo (as que não batem com a lista aparecem como "Outro").
 */
export type SetorObservacao = 'caminhao' | 'geracao' | 'recolhimento' | 'estaleiro' | 'trilheiro';

export interface GrupoOpcoes {
  rotulo: string | null;
  itens: readonly string[];
}

export const OUTRO = 'Outro';

const rotulosMotivo = (grupos: string[]) => MOTIVOS_TRILHEIRO.filter((m) => m.grupo !== null && grupos.includes(m.grupo)).map((m) => m.rotulo);

export const OPCOES_OBSERVACAO: Record<SetorObservacao, readonly GrupoOpcoes[]> = {
  caminhao: [
    {
      rotulo: null,
      itens: ['Operação Rumo', 'Produção realizada', 'Faixa negada', 'Sem liberação de boletim', 'Sem produção por chuva', 'Manutenção do caminhão', 'Deslocamento', 'Deslocamento para folga', 'Retorno de folga', 'Folga'],
    },
  ],
  geracao: [
    {
      rotulo: null,
      itens: [
        'Corte, remonte e carregamento',
        'Corte e remonte',
        'Somente cortes',
        'Carregamento',
        'Sem boletim',
        'Boletim não solicitado (prioridade no fluxo de trens)',
        'Atividade impactada por chuva',
        'Atividade impactada por trem parado no local',
        'Deslocamento',
        'Deslocamento para folga',
        'Retorno de folga',
        'Folga',
      ],
    },
  ],
  recolhimento: [
    {
      rotulo: null,
      itens: ['Recolhimento realizado', 'Carregamento para reemprego', 'Sem recolhimento', 'Atendimento à via e à modernização', 'Sem boletim', 'Sem atividade por chuva', 'Deslocamento', 'Deslocamento para folga', 'Folga'],
    },
  ],
  estaleiro: [
    {
      rotulo: null,
      itens: ['Produção normal', 'Produção impactada', 'Parada para manutenção programada', 'Sem produção por manutenção na Schlatter', 'Parada para troca de facas', 'Folga'],
    },
  ],
  // Trilheiros: a mesma lista dos motivos do relatório anual, para servir aos dois.
  trilheiro: [
    {
      rotulo: 'Situação',
      itens: ['Descarga realizada', 'Descarga programada para D+1', 'Em circulação', 'Em deslocamento', 'Chegada', 'Permanece no local', 'Posicionado na linha de carregamento', 'Carregamento na usina', 'Aguardando retirada'],
    },
    { rotulo: 'Sem descarga: liberação da via', itens: [...rotulosMotivo(['CIRCULACAO']), 'Sem boletim'] },
    { rotulo: 'Sem descarga: equipe', itens: rotulosMotivo(['EQUIPE']) },
    { rotulo: 'Sem descarga: locomotiva e equipamento', itens: rotulosMotivo(['MATERIAL']) },
    { rotulo: 'Sem descarga: clima', itens: rotulosMotivo(['CLIMA']) },
    { rotulo: 'Rotina do giro', itens: ['Trilheiro em manutenção', 'Equipe em deslocamento', 'Folga'] },
  ],
};

/** Todas as opções do setor, em ordem, terminando em "Outro". */
export function opcoesDoSetor(setor: SetorObservacao): string[] {
  return [...OPCOES_OBSERVACAO[setor].flatMap((g) => g.itens), OUTRO];
}

/** Texto que vai para o banco. "Outro" (ou nenhuma opção) guarda só o texto livre. */
export function comporObservacao(opcao: string, complemento: string): string {
  const c = complemento.trim();
  if (!opcao || opcao === OUTRO) return c;
  return c ? `${opcao}: ${c}` : opcao;
}

const normal = (s: string) => s.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');

/** Separa um texto salvo em opção e complemento. O que não bate com a lista vira "Outro" com o texto inteiro. */
export function decomporObservacao(setor: SetorObservacao, texto: string | null | undefined): { opcao: string; complemento: string } {
  const t = (texto ?? '').trim();
  if (!t) return { opcao: '', complemento: '' };
  const nt = normal(t);
  // A opção mais longa primeiro, para "Deslocamento para folga" não ser lida como "Deslocamento".
  const ops = opcoesDoSetor(setor).filter((o) => o !== OUTRO).sort((a, b) => b.length - a.length);
  for (const o of ops) {
    const no = normal(o);
    if (nt === no) return { opcao: o, complemento: '' };
    if (nt.startsWith(`${no}:`)) return { opcao: o, complemento: t.slice(t.indexOf(':') + 1).trim() };
  }
  return { opcao: OUTRO, complemento: t };
}

import { MOTIVOS_TRILHEIRO, type MotivoTrilheiro } from '@/lib/domain/motivosTrilheiro';

/**
 * Lê a observação do trilheiro e identifica o motivo do dia (regras de palavras, 15/12/2026).
 * As regras saíram dos grupos das equipes e do informativo da Rumo de 2026: o jeito que o pessoal escreve.
 * O motivo é sempre uma sugestão: quem lança confirma ou troca no cartão.
 */

export interface MotivoLido {
  motivo: MotivoTrilheiro | null;
  /** Outros fatores que pesaram no dia (ex.: chuva num dia de descarga atrasada). */
  fatores: MotivoTrilheiro[];
  /** Barras descarregadas no dia, lidas do texto ou do campo do dia. */
  barras: number | null;
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Causas que explicam um dia sem descarga, da mais específica para a mais genérica.
// Quando o texto cita "sem faixa" e também uma delas, a específica é o motivo (é a causa de fundo).
const CAUSAS: [MotivoTrilheiro, RegExp][] = [
  ['CHUVA', /chuv|temporal|tempo chuvoso|\bchove/],
  ['VANDALISMO', /vandali|furt/],
  ['MANUTENCAO_VIA', /manutenc\w* na via|ocorrencia (?:na|da) via|\bitgi\b|moderniza|ocorrencia d[oa] |descarril|acidente|fuga de aterro|trilho quebrado/],
  ['COMPOSICAO_NAO_FORMADA', /composicao nao (?:estar |esta |estava )?formada|anexar locomotiva/],
  ['AVARIA_LOCOMOTIVA', /(?:avaria|araia|avariad|pane|quebr|defeito)\w*\s.{0,25}loco|loco\w*\s.{0,25}(?:avaria|avariad|pane|quebr|defeito)|malha da locomotiva|atualizacao de malha|locomotiva avariada/],
  ['SEM_LOCOMOTIVA', /sem\s+loco|faltando\s+\d?\s*loco|aguardando\s+loco|sem\s+tracao/],
  ['EQUIPE_TREINAMENTO', /treinamento|\bnr\s?\d+|curso\b|integracao/],
  ['SEM_MAQUINISTA', /maquinista|equipagem|sem\s+maq\b/],
  ['EOT_INDISPONIVEL', /\beot\b/],
  ['SEM_EQUIPE_VIA', /(?:sem|falta|aguardando)\s+(?:de\s+)?equipe\s+(?:da\s+|de\s+)?via|equipe de via indisponivel/],
  ['LOCAL_DESCARGA', /raio de curva|abortad|tentativa de descarga|local de descarga inadequado/],
  ['AGUARDANDO_MRS', /\bmrs\b/],
  ['AGUARDANDO_MECANICA', /aguardando (?:a )?mecanica|atendimento da mecanica|(?:aguardando|por conta do|devido ao?) abastecimento/],
  ['AVARIA_TRILHEIRO', /trilheiro avariado|(?:avaria|quebr|vazamento)\w*.{0,30}(?:lobster|escavadeira|garra|rolete|bica|comporta|hidraul|gerador|barra guia|mmd)/],
];

// Genéricos da liberação da via: valem só quando nada mais específico foi citado.
const FAIXA = /sem\s+faixa|faixa\s+(?:foi\s+)?cancelad|cancelamento\s+de\s+faixa|faixa\s+negad|faixa nao concedida|nao liberou faixa|falta de faixa|\bcco\b|fluxo de trens|prioridade|descarga\s+cancelad|cancelad\w*\s+(?:a\s+)?descarga|intervalo cancelado|nao efetuad/;
const SEM_PROG = /sem\s+programa|sem intervalo|nao (?:teremos|tera|havera) descarga|sem oportunidade|sem descarga programada|aguardando programa/;

// Rotina do giro: só vira motivo quando não houve problema citado.
const ROTINA: [MotivoTrilheiro, RegExp][] = [
  ['SEM_INTERVALO_FIM_SEMANA', /fim de semana ou feriado/],
  ['AGUARDANDO_PARTIDA', /aguardando (?:retirada|circula|partida)/],
  ['MANUTENCAO_TRILHEIRO', /manutenc|reparo|check.?list de liberacao/],
  ['CARREGAMENTO_USINA', /carregament|carregando|camada|torquead|linha de carregamento/],
  ['FOLGA_EQUIPE', /\bfolga\b/],
  ['DESLOCAMENTO_TRILHEIRO', /trilheiro em desloc|desloc\w* do trilheiro|em circulac|circulando|circulou/],
  ['DESLOCAMENTO_EQUIPE', /desloc/],
];

/** Páscoa (algoritmo de Meeus/Jones/Butcher), para os feriados móveis. */
function pascoa(ano: number): Date {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(ano, mes - 1, dia));
}

/** Feriados nacionais, mais Carnaval e Corpus Christi (pontos facultativos em que a operação para). */
export function ehFeriadoNacional(iso: string): boolean {
  const ano = Number(iso.slice(0, 4));
  if (['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'].includes(iso.slice(5))) return true;
  const p = pascoa(ano).getTime();
  const dia = 86_400_000;
  const moveis = [-48, -47, -2, 60].map((n) => new Date(p + n * dia).toISOString().slice(0, 10));
  return moveis.includes(iso);
}

// Treinamento de uma pessoa só ("Weslley treinamento NR35", "integração do Cristian") não para a equipe: sai do texto.
const NAO_NOME = new Set(['em', 'de', 'do', 'da', 'no', 'na', 'para', 'equipe', 'e', 'com', 'o', 'a', 'sem', 'realizando', 'fazendo', 'teve', 'houve', 'ter', 'apenas', 'so', 'hoje', 'dia']);
function semTreinamentoIndividual(f: string): string {
  return f
    .replace(/\b([a-z]{3,})\s+(?:treinamento|curso)\b(?:\s+(?:de\s+)?(?:nr\s?\d+|[a-z0-9]+))?/g, (trecho, antes: string) => (NAO_NOME.has(antes) ? trecho : ' '))
    .replace(/integracao d[oa] [a-z]+(?:\s+com\s+(?:o\s+|a\s+)?[a-z]+(?:\s+[a-z]+)?)?/g, ' ');
}

const ehFimDeSemana = (iso: string) => [0, 6].includes(new Date(`${iso}T12:00:00Z`).getUTCDay());

/** Lê o texto da observação e o campo de barras do dia. */
export function lerMotivo(texto: string, { data, barrasDoDia }: { data: string; barrasDoDia: number | null }): MotivoLido {
  // Só o que fala do próprio dia: o que é para D+1, S+1 etc. fica de fora.
  const frases = semAcento(texto ?? '')
    .split(/[;\n]|\s-\s|\.\s/)
    .map((f) =>
      f
        .replace(/[^,]*\b[ds]\s*\+\s*\d[^,]*/g, ' ')
        .replace(/(?:previs|programad\w* (?:descarga|para)|reprogramad)[^,]*/g, ' ')
        .trim(),
    )
    .map((f) => semTreinamentoIndividual(f).trim(),
    )
    .filter(Boolean);
  const s = frases.join(' ; ');

  const lida = s.match(/(?:descarg\w*|descarregou|descarregad\w*)\s+(?:de\s+)?(\d{1,2})\s*(?:tls|tlss|barras?|trilhos?)\b/) ?? s.match(/tls\s+descarregad\w*\s*:?\s*(\d{1,2})/);
  const barrasTexto = lida && !/nao efetuad/.test(s) ? Number(lida[1]) : null;
  const barras = barrasDoDia && barrasDoDia > 0 ? barrasDoDia : barrasTexto && barrasTexto > 0 ? barrasTexto : null;

  // Causa "de fundo": a citada junto com a faixa cancelada ou com "devido", "motivo", "impediu".
  const causal = (f: string) => FAIXA.test(f) || /devido|motivo|por causa|impediu|nao houve/.test(f);
  // Na ordem em que aparecem no texto: a primeira causa citada é a de fundo.
  const citadas = (fs: string[]) => {
    const t = fs.join(' ; ');
    return CAUSAS.map(([c, rx]) => ({ c, i: t.search(rx) }))
      .filter((x) => x.i >= 0)
      .sort((a, b) => a.i - b.i)
      .map((x) => x.c);
  };
  const deFundo = citadas(frases.filter(causal));
  const causas = [...deFundo, ...citadas(frases).filter((c) => !deFundo.includes(c))];

  if (barras) return { motivo: 'DESCARGA_REALIZADA', fatores: causas, barras };

  if (causas.length) return { motivo: causas[0], fatores: causas.slice(1), barras: null };
  if (FAIXA.test(s)) return { motivo: 'FAIXA_NEGADA_CCO', fatores: [], barras: null };
  if (SEM_PROG.test(s)) {
    const folga = ehFimDeSemana(data) || ehFeriadoNacional(data);
    return { motivo: folga ? 'SEM_INTERVALO_FIM_SEMANA' : 'SEM_PROGRAMACAO', fatores: [], barras: null };
  }
  const rotina = ROTINA.find(([, rx]) => rx.test(s));
  return { motivo: rotina ? rotina[0] : null, fatores: [], barras: null };
}

/** Rótulo do motivo, para a tela. */
export const rotuloMotivo = (m: MotivoTrilheiro) => MOTIVOS_TRILHEIRO.find((x) => x.codigo === m)?.rotulo ?? m;

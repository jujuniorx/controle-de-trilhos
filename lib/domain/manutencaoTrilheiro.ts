// Manutenção dos trilheiros: regras puras (partes, gravidade, prazo na usina, fila e preventivas). Datas 'AAAA-MM-DD'.

import { ehDiaUtil } from '@/lib/usina/diasUteis';

export const TRILHEIROS_MANUT = ['E40', 'E42', 'E46'] as const;
export type TrilheiroManut = (typeof TRILHEIROS_MANUT)[number];

export const PARTES_TRILHEIRO = [
  { id: 'GERADOR', nome: 'Gerador', sub: 'Partida, bateria, carga' },
  { id: 'LOBSTER', nome: 'Lobster', sub: 'A escavadeira: garra, motor, cabine' },
  { id: 'HIDRAULICA', nome: 'Hidráulica', sub: 'Bomba, mangueiras, cilindros' },
  { id: 'MOTOR', nome: 'Motor', sub: 'Óleo, partida, filtros' },
  { id: 'VAGOES', nome: 'Vagões e rolos', sub: 'Estrutura, rolos, elevador' },
  { id: 'RODEIROS', nome: 'Rodeiros e freios', sub: 'Rodas, freio, engate' },
  { id: 'ELETRICA', nome: 'Elétrica', sub: 'Faróis, cabos, painel' },
  { id: 'OUTRO', nome: 'Outro', sub: 'Escreva na descrição' },
] as const;
export type ParteTrilheiro = (typeof PARTES_TRILHEIRO)[number]['id'];

export function nomeDaParte(id: string): string {
  return PARTES_TRILHEIRO.find((p) => p.id === id)?.nome ?? id;
}

/** O que deu na Lobster (a escavadeira): o operador lança os problemas dela por aqui. Tirado dos grupos de WhatsApp. */
export const ITENS_LOBSTER = [
  { id: 'GARRA', nome: 'Garra', sub: 'Pinos, solda, mangueiras da garra' },
  { id: 'MOTOR', nome: 'Motor e força', sub: 'Perde força, afoga, trava, rotação' },
  { id: 'HIDRAULICA', nome: 'Hidráulica', sub: 'Vazamento, filtros, mangueiras' },
  { id: 'ELETRICA', nome: 'Elétrica', sub: 'Faróis, câmera de ré, bateria, módulo' },
  { id: 'TRAVAMENTO', nome: 'Travamento e berço', sub: 'Correntes, trava no berço' },
  { id: 'MOVIMENTO', nome: 'Movimento', sub: 'Patins, trilhos, lubrificação' },
  { id: 'CABINE', nome: 'Cabine', sub: 'Banco, vidros, tanque, limpeza' },
  { id: 'OUTRO', nome: 'Outro', sub: 'Escreva na descrição' },
] as const;
export type ItemLobster = (typeof ITENS_LOBSTER)[number]['id'];

export function nomeDoItemLobster(id: string | null | undefined): string | null {
  if (!id) return null;
  return ITENS_LOBSTER.find((i) => i.id === id)?.nome ?? id;
}

/** "Gerador" ou "Lobster · Garra". */
export function nomeDoDefeito(parte: string, item?: string | null): string {
  const i = parte === 'LOBSTER' ? nomeDoItemLobster(item) : null;
  return i ? `${nomeDaParte(parte)} · ${i}` : nomeDaParte(parte);
}

export const ehLobster = (d: { parte: string }) => d.parte === 'LOBSTER';

export const GRAVIDADES = [
  { id: 'PAROU', nome: 'Parou o trilheiro', curto: 'Parou' },
  { id: 'RESTRICAO', nome: 'Funciona com restrição', curto: 'Restrição' },
  { id: 'AVISO', nome: 'Apenas aviso', curto: 'Aviso' },
] as const;
export type Gravidade = (typeof GRAVIDADES)[number]['id'];
export type StatusDefeito = 'ABERTO' | 'ASSUMIDO' | 'AGUARDANDO_PECA' | 'CONCLUIDO';

// ---------- Registro do serviço (conclusão) ----------

/** Como ficou depois do serviço. Só "Resolvido" fecha o defeito. */
export const RESULTADOS = [
  { id: 'RESOLVIDO', nome: 'Concluído', sub: 'Encerra o defeito' },
  { id: 'PARCIAL', nome: 'Concluído em parte', sub: 'Continua aberto com o que falta' },
  { id: 'AGUARDANDO_PECA', nome: 'Aguardando peça', sub: 'Fica pausado até a peça chegar' },
] as const;
export type ResultadoServico = (typeof RESULTADOS)[number]['id'];

export const CAUSAS = [
  { id: 'DESGASTE', nome: 'Desgaste' },
  { id: 'QUEBRA', nome: 'Quebra' },
  { id: 'VAZAMENTO', nome: 'Vazamento' },
  { id: 'VANDALISMO', nome: 'Vandalismo' },
  { id: 'OPERACAO', nome: 'Operação' },
  { id: 'FALTA_PREVENTIVA', nome: 'Falta de preventiva' },
  { id: 'NAO_SEI', nome: 'Não identificada' },
] as const;
export type Causa = (typeof CAUSAS)[number]['id'];
export const nomeDaCausa = (id: string | null | undefined) => (id ? (CAUSAS.find((c) => c.id === id)?.nome ?? id) : null);

export const UNIDADES = ['un', 'm', 'L', 'kg', 'par', 'jogo'] as const;

export const ORIGENS_PECA = [
  { id: 'ESTOQUE', nome: 'Estoque da usina' },
  { id: 'COMPRADA', nome: 'Comprada' },
  { id: 'REAPROVEITADA', nome: 'Reaproveitada' },
] as const;
export type OrigemPeca = (typeof ORIGENS_PECA)[number]['id'];
export const nomeDaOrigem = (id: string) => ORIGENS_PECA.find((o) => o.id === id)?.nome ?? id;

/** Peças que aparecem nos grupos: base das sugestões, somada às que a manutenção já lançou. */
export const PECAS_COMUNS = [
  'Filtro de diesel',
  'Filtro de óleo',
  'Filtro de ar',
  'Filtro hidráulico',
  'Óleo hidráulico',
  'Óleo de motor',
  'Mangueira hidráulica',
  'Retentor',
  'Pino da garra',
  'Castanha',
  'Parafuso',
  'Bateria',
  'Farol de LED',
  'Câmera de ré',
  'Corrente de trava',
  'Kit de reparo da junta rotativa',
] as const;

/** Botões prontos de "o que foi feito", conforme a parte (na Lobster, conforme o item). */
const SERVICOS_POR_PARTE: Record<string, string[]> = {
  GERADOR: ['Troca de bateria', 'Troca de filtros', 'Troca de óleo', 'Reparo elétrico', 'Regulagem'],
  HIDRAULICA: ['Troca de mangueira', 'Reaperto das conexões', 'Troca de retentor', 'Completou o óleo'],
  MOTOR: ['Troca de filtros', 'Troca de óleo', 'Regulagem', 'Reaperto'],
  VAGOES: ['Solda', 'Troca de castanha', 'Reaperto', 'Lubrificação', 'Desempeno'],
  RODEIROS: ['Troca de sapata', 'Reaperto', 'Ajuste do freio'],
  ELETRICA: ['Reparo da fiação', 'Troca de lâmpada', 'Fixação do painel'],
  'LOBSTER:GARRA': ['Troca do pino', 'Solda na garra', 'Troca de mangueira'],
  'LOBSTER:MOTOR': ['Troca de filtros', 'Troca de óleo', 'Regulagem', 'Reaperto'],
  'LOBSTER:HIDRAULICA': ['Troca de mangueira', 'Reaperto das conexões', 'Troca de retentor', 'Completou o óleo'],
  'LOBSTER:ELETRICA': ['Troca de farol', 'Troca da câmera', 'Reparo da fiação', 'Troca de bateria'],
  'LOBSTER:TRAVAMENTO': ['Troca da corrente', 'Ajuste da trava'],
  'LOBSTER:MOVIMENTO': ['Lubrificação', 'Ajuste dos rodeiros', 'Reaperto'],
  'LOBSTER:CABINE': ['Limpeza', 'Troca de fechadura', 'Ajuste do banco'],
};
const SERVICOS_GERAIS = ['Reaperto', 'Solda', 'Limpeza', 'Teste ok'];
export function servicosRapidos(parte: string, item?: string | null): string[] {
  return SERVICOS_POR_PARTE[item && parte === 'LOBSTER' ? `LOBSTER:${item}` : parte] ?? SERVICOS_GERAIS;
}

export interface PecaUsada {
  nome: string;
  quantidade: number;
  unidade: string;
  origem: string;
}

/** "2" ou "1,5". */
export function formatarQuantidade(q: number): string {
  return Number.isInteger(q) ? String(q) : String(Math.round(q * 100) / 100).replace('.', ',');
}

/** "Filtro de diesel (2 un), Retentor (1 un)": resumo que vai no defeito. */
export function resumoPecas(pecas: readonly Pick<PecaUsada, 'nome' | 'quantidade' | 'unidade'>[]): string | null {
  if (!pecas.length) return null;
  return pecas.map((p) => `${p.nome} (${formatarQuantidade(p.quantidade)} ${p.unidade})`).join(', ');
}

/** Junta nomes sem repetir (ignora maiúsculas e espaços). */
export function juntarPessoas(...listas: readonly (readonly string[])[]): string[] {
  const vistos = new Set<string>();
  const saida: string[] = [];
  for (const l of listas)
    for (const bruto of l) {
      const n = bruto.trim().replace(/\s+/g, ' ');
      const k = n.toLocaleLowerCase('pt-BR');
      if (n && !vistos.has(k)) {
        vistos.add(k);
        saida.push(n);
      }
    }
  return saida;
}

/** Minutos entre duas horas "HH:MM" no mesmo dia (ou virando a meia-noite). null se faltar alguma. */
export function minutosEntre(inicio: string | null | undefined, fim: string | null | undefined): number | null {
  const lida = (h: string | null | undefined) => {
    const m = h ? /^(\d{1,2}):(\d{2})$/.exec(h) : null;
    if (!m) return null;
    const hh = Number(m[1]), mm = Number(m[2]);
    return hh < 24 && mm < 60 ? hh * 60 + mm : null;
  };
  const a = lida(inicio), b = lida(fim);
  if (a === null || b === null) return null;
  return b >= a ? b - a : b + 24 * 60 - a;
}

/** Status do defeito depois do registro do serviço. */
export function statusDepoisDoServico(r: ResultadoServico): 'CONCLUIDO' | 'ASSUMIDO' | 'AGUARDANDO_PECA' {
  return r === 'RESOLVIDO' ? 'CONCLUIDO' : r === 'AGUARDANDO_PECA' ? 'AGUARDANDO_PECA' : 'ASSUMIDO';
}

export function rotuloGravidade(g: Gravidade, curto = false): string {
  const item = GRAVIDADES.find((x) => x.id === g);
  return item ? (curto ? item.curto : item.nome) : g;
}

const DIA_MS = 86_400_000;
const paraDia = (s: string) => Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
export const somarDiasIso = (s: string, n: number) => new Date(paraDia(s) + n * DIA_MS).toISOString().slice(0, 10);
export const diferencaDias = (de: string, ate: string) => Math.round((paraDia(ate) - paraDia(de)) / DIA_MS);

/**
 * Dia na usina, contando só dia útil (sábado, domingo e feriado não entram) e o da chegada como dia 1.
 * Em fim de semana ou feriado o número fica o do último dia útil.
 */
export function diaNaUsina(chegada: string, hoje: string, feriados: ReadonlySet<string> = new Set()): number {
  let dia = 0;
  for (let d = chegada; d <= hoje; d = somarDiasIso(d, 1)) if (ehDiaUtil(d, feriados)) dia++;
  return Math.max(1, dia);
}

/** Último dia dentro do prazo: o dia útil de número `prazo` contando da chegada. */
export function saidaPrevistaUtil(chegada: string, prazo: number, feriados: ReadonlySet<string> = new Set()): string {
  let d = chegada;
  let dia = ehDiaUtil(d, feriados) ? 1 : 0;
  while (dia < prazo) {
    d = somarDiasIso(d, 1);
    if (ehDiaUtil(d, feriados)) dia++;
  }
  return d;
}

export type EstadoPrazo = 'OK' | 'PERTO' | 'ESTOUROU';

/** Verde até faltar 2 dias; amarelo no penúltimo e no último dia; vermelho depois do prazo. */
export function estadoDoPrazo(dia: number, prazo: number): EstadoPrazo {
  if (dia > prazo) return 'ESTOUROU';
  if (dia >= prazo - 1) return 'PERTO';
  return 'OK';
}

/** Frase curta do prazo, para o cartão do trilheiro. */
export function fraseDoPrazo(dia: number, prazo: number): string {
  if (dia > prazo) {
    const a = dia - prazo;
    return `Prazo vencido · ${a} ${a === 1 ? 'dia' : 'dias'} a mais`;
  }
  const faltam = prazo - dia;
  if (faltam === 0) return 'Último dia na usina';
  if (dia === 1) return `Chegou hoje · sai em ${faltam} ${faltam === 1 ? 'dia' : 'dias'}`;
  return `Sai em ${faltam} ${faltam === 1 ? 'dia' : 'dias'}`;
}

const PESO_GRAVIDADE: Record<Gravidade, number> = { PAROU: 0, RESTRICAO: 1, AVISO: 2 };

export interface DefeitoFila {
  trilheiro: string;
  gravidade: Gravidade;
  status: StatusDefeito;
  lancadoEm: Date;
}

/**
 * Fila da manutenção: concluídos por último; antes, a gravidade (parou primeiro), depois o trilheiro há mais tempo
 * na usina e, por fim, o defeito mais antigo.
 */
export function ordenarFila<T extends DefeitoFila>(defeitos: T[], diaPorTrilheiro: Record<string, number | null>): T[] {
  return [...defeitos].sort((a, b) => {
    const fa = a.status === 'CONCLUIDO' ? 1 : 0;
    const fb = b.status === 'CONCLUIDO' ? 1 : 0;
    if (fa !== fb) return fa - fb;
    if (fa === 1) return b.lancadoEm.getTime() - a.lancadoEm.getTime();
    const g = PESO_GRAVIDADE[a.gravidade] - PESO_GRAVIDADE[b.gravidade];
    if (g !== 0) return g;
    const d = (diaPorTrilheiro[b.trilheiro] ?? 0) - (diaPorTrilheiro[a.trilheiro] ?? 0);
    if (d !== 0) return d;
    return a.lancadoEm.getTime() - b.lancadoEm.getTime();
  });
}

export type EstadoPreventiva = 'VENCIDA' | 'NESTA_PASSAGEM' | 'EM_DIA';

export interface SituacaoPreventiva {
  estado: EstadoPreventiva;
  /** Data em que vence (nula para "a cada passagem"). */
  venceEm: string | null;
  texto: string;
}

/**
 * Situação de um plano de preventiva.
 * - intervalo nulo (a cada passagem): na usina e sem registro desde a chegada = nesta passagem.
 * - intervalo em dias: vencida se já passou; nesta passagem se vence até a saída prevista (estando na usina);
 *   nunca feita = vence hoje.
 */
export function situacaoPreventiva(p: {
  intervaloDias: number | null;
  ultima: string | null;
  hoje: string;
  /** Chegada do giro atual, se o trilheiro está na usina. */
  chegada: string | null;
  /** Último dia do prazo na usina (chegada + prazo - 1), se está na usina. */
  saidaPrevista: string | null;
}): SituacaoPreventiva {
  const naUsina = !!p.chegada;
  if (p.intervaloDias == null) {
    const feitaNestaPassagem = !!(p.ultima && p.chegada && p.ultima >= p.chegada);
    if (naUsina && !feitaNestaPassagem) return { estado: 'NESTA_PASSAGEM', venceEm: null, texto: 'Nesta passagem' };
    return { estado: 'EM_DIA', venceEm: null, texto: feitaNestaPassagem ? 'Feita nesta passagem' : 'Na próxima passagem' };
  }
  const venceEm = p.ultima ? somarDiasIso(p.ultima, p.intervaloDias) : p.hoje;
  const atraso = diferencaDias(venceEm, p.hoje);
  if (atraso > 0) return { estado: 'VENCIDA', venceEm, texto: `Vencida há ${atraso} ${atraso === 1 ? 'dia' : 'dias'}` };
  if (atraso === 0) return { estado: naUsina ? 'NESTA_PASSAGEM' : 'VENCIDA', venceEm, texto: p.ultima ? 'Vence hoje' : 'Nunca registrada' };
  if (naUsina && p.saidaPrevista && venceEm <= p.saidaPrevista) return { estado: 'NESTA_PASSAGEM', venceEm, texto: 'Nesta passagem' };
  const faltam = -atraso;
  return { estado: 'EM_DIA', venceEm, texto: `Em ${faltam} ${faltam === 1 ? 'dia' : 'dias'}` };
}

const PESO_PREVENTIVA: Record<EstadoPreventiva, number> = { VENCIDA: 0, NESTA_PASSAGEM: 1, EM_DIA: 2 };
export const pesoPreventiva = (e: EstadoPreventiva) => PESO_PREVENTIVA[e];

/** Regra do plano em texto: "A cada 30 dias" ou "A cada passagem na usina". */
export function regraDoPlano(intervaloDias: number | null): string {
  if (intervaloDias == null) return 'A cada passagem na usina';
  return `A cada ${intervaloDias} ${intervaloDias === 1 ? 'dia' : 'dias'}`;
}

/** "2h 30" a partir de minutos. */
export function formatarMinutos(min: number | null | undefined): string {
  if (min == null) return '—';
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h}h` : `${h}h ${String(m).padStart(2, '0')}`;
}

/** Lê "2h30", "2:30", "1h", "45", "45min" ou "1,5h" como minutos. Vazio = null; inválido = NaN. */
export function lerMinutos(texto: string): number | null {
  const t = texto.trim().toLowerCase().replace(/\s+/g, '');
  if (!t) return null;
  let m = t.match(/^(\d+)(?:h|:)(\d{1,2})(?:min|m)?$/);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  m = t.match(/^(\d+(?:[.,]\d+)?)h$/);
  if (m) return Math.round(Number(m[1].replace(',', '.')) * 60);
  m = t.match(/^(\d+)(?:min|m)?$/);
  if (m) return Number(m[1]);
  return Number.NaN;
}

// ---------- Avisos de preventiva ----------

interface AvisoTexto {
  titulo: string;
  corpo: string;
  url: string;
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const minuscula = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Aviso à manutenção quando o trilheiro chega: as preventivas que precisam ser feitas nesta passagem. */
export function avisoPreventivasNaChegada(trilheiro: string, nomes: string[]): AvisoTexto | null {
  if (!nomes.length) return null;
  return {
    titulo: `${trilheiro} chegou na usina`,
    corpo: `${plural(nomes.length, 'preventiva', 'preventivas')} para fazer nesta passagem: ${nomes.join(', ')}.`,
    url: '/manutencao',
  };
}

/** Aviso do dia: as preventivas vencidas, juntas por trilheiro. */
export function avisoPreventivasVencidas(itens: { trilheiro: string; nome: string; texto: string }[]): AvisoTexto | null {
  if (!itens.length) return null;
  const porTrilheiro = new Map<string, string[]>();
  for (const i of itens) porTrilheiro.set(i.trilheiro, [...(porTrilheiro.get(i.trilheiro) ?? []), `${i.nome} (${minuscula(i.texto)})`]);
  return {
    titulo: plural(itens.length, 'preventiva vencida', 'preventivas vencidas'),
    corpo: [...porTrilheiro.entries()].map(([t, l]) => `${t}: ${l.join(', ')}.`).join(' '),
    url: '/manutencao',
  };
}

// ---------- Fila da manutenção em abas ----------

export type Aba = 'FAZER' | 'SERVICO' | 'PECA' | 'FEITOS';

export const ABAS: { id: Aba; nome: string; vazio: string }[] = [
  { id: 'FAZER', nome: 'Pendentes', vazio: 'Nenhum defeito pendente. Os relatos da equipe do trilheiro aparecem aqui.' },
  { id: 'SERVICO', nome: 'Em andamento', vazio: 'Nenhum serviço em andamento.' },
  { id: 'PECA', nome: 'Aguardando peça', vazio: 'Nenhum defeito aguardando peça.' },
  { id: 'FEITOS', nome: 'Concluídos', vazio: 'Nenhum defeito concluído nos últimos dias.' },
];

/** Em qual aba da fila o defeito aparece. */
export function abaDoStatus(status: string): Aba {
  if (status === 'ASSUMIDO') return 'SERVICO';
  if (status === 'AGUARDANDO_PECA') return 'PECA';
  if (status === 'CONCLUIDO') return 'FEITOS';
  return 'FAZER';
}

export function lerAba(v: string | undefined): Aba {
  return ABAS.some((a) => a.id === v) ? (v as Aba) : 'FAZER';
}

/** Tempo do serviço já preenchido: de quando pegou até agora, só se for até 8 horas (senão a pessoa escreve). */
export function tempoSugerido(desde: Date | null, agora: Date): string {
  if (!desde) return '';
  const min = Math.floor((agora.getTime() - desde.getTime()) / 60_000);
  if (min < 1 || min > 8 * 60) return '';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, '0')}`;
}

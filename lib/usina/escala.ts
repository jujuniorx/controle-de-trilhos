// Escala da usina: para cada caminhão, trilheiro e equipe da geração, a situação de cada dia
// (operação, folga, deslocamento, ... e as que forem criadas) e o responsável de cada fim de semana.
// Fica guardada por semana (segunda a domingo) como JSON em EscalaSemana.conteudo; a tela mostra o mês.
// As situações ficam na tabela SituacaoEscala; cada dia guarda só o código da situação.

/** Cores que podem ser escolhidas. Cada uma já vem com a cor da letra que fica legível sobre ela. */
export const PALETA = [
  { chave: 'verde', nome: 'Verde', fundo: '#1f9d55', texto: '#ffffff' },
  { chave: 'branco', nome: 'Branco', fundo: '#ffffff', texto: '#374151' },
  { chave: 'azul', nome: 'Azul', fundo: '#2563c9', texto: '#ffffff' },
  { chave: 'laranja', nome: 'Laranja', fundo: '#f59e0b', texto: '#1a1a1a' },
  { chave: 'vermelho', nome: 'Vermelho', fundo: '#dc2626', texto: '#ffffff' },
  { chave: 'roxo', nome: 'Roxo', fundo: '#7c3aed', texto: '#ffffff' },
  { chave: 'rosa', nome: 'Rosa', fundo: '#db2777', texto: '#ffffff' },
  { chave: 'turquesa', nome: 'Turquesa', fundo: '#0d9488', texto: '#ffffff' },
  { chave: 'amarelo', nome: 'Amarelo', fundo: '#facc15', texto: '#1a1a1a' },
  { chave: 'grafite', nome: 'Grafite', fundo: '#475569', texto: '#ffffff' },
] as const;
export const corDa = (chave: string) => PALETA.find((c) => c.chave === chave) ?? PALETA[PALETA.length - 1];

/** Uma situação da escala (Operação, Folga, ...). */
export interface Situacao {
  codigo: string;
  nome: string;
  /** Até 2 letras, mostradas dentro do quadradinho. Operação não tem letra. */
  letra: string;
  /** Chave da PALETA. */
  cor: string;
  ativa: boolean;
  /** Operação: não pode ser desativada nem apagada (é a que conta no "Em operação"). */
  fixa: boolean;
  ordem: number;
}

export const CODIGO_OPERACAO = 'O';

export const SITUACOES_PADRAO: Situacao[] = [
  { codigo: 'O', nome: 'Operação', letra: '', cor: 'verde', ativa: true, fixa: true, ordem: 1 },
  { codigo: 'F', nome: 'Folga', letra: 'F', cor: 'branco', ativa: true, fixa: false, ordem: 2 },
  { codigo: 'D', nome: 'Deslocamento', letra: 'D', cor: 'azul', ativa: true, fixa: false, ordem: 3 },
  { codigo: 'M', nome: 'Manutenção', letra: 'M', cor: 'laranja', ativa: true, fixa: false, ordem: 4 },
  { codigo: 'C', nome: 'Confraternização', letra: 'C', cor: 'vermelho', ativa: true, fixa: false, ordem: 5 },
];

/** Código guardado em cada dia: letras e números, até 12. '' = dia sem marcação. */
export type Codigo = string;
export const codigoValido = (v: unknown): v is Codigo => v === '' || (typeof v === 'string' && /^[A-Za-z0-9]{1,12}$/.test(v));

export interface EstiloCelula {
  style: { background: string; color: string; border: string };
  letra: string;
}

/** Fundo, cor e letra de uma célula. Branco ganha contorno; dia sem marcação é tracejado. */
export function estiloSituacao(s: Situacao | null | undefined): EstiloCelula {
  if (!s) return { style: { background: 'transparent', color: 'var(--t3)', border: '1px dashed var(--ln2)' }, letra: '' };
  const c = corDa(s.cor);
  return { style: { background: c.fundo, color: c.texto, border: c.chave === 'branco' ? '1px solid #cbd5e1' : `1px solid ${c.fundo}` }, letra: s.letra };
}

export const limparNome = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 30);
export const limparLetra = (v: unknown) => String(v ?? '').replace(/[^\p{L}\p{N}]/gu, '').toUpperCase().slice(0, 2);

/** Sugere a letra pelo nome: a inicial; se já estiver em uso, as duas primeiras letras. */
export function sugerirLetra(nome: string, outras: Situacao[]): string {
  const base = limparLetra(nome.normalize('NFD').replace(/[̀-ͯ]/g, ''));
  if (!base) return '';
  const usadas = new Set(outras.filter((o) => o.ativa).map((o) => o.letra));
  if (!usadas.has(base[0])) return base[0];
  return base.slice(0, 2);
}

/**
 * Confere uma situação nova ou editada contra as outras. Devolve a mensagem de erro, ou null.
 * Regras que mantêm a escala legível: nome sem repetir e, entre as ativas, cor e letra sem repetir.
 */
export function validarSituacao(
  s: { codigo?: string; nome: string; letra: string; cor: string; ativa?: boolean },
  todas: Situacao[],
): string | null {
  const outras = todas.filter((o) => o.codigo !== s.codigo);
  const atual = todas.find((o) => o.codigo === s.codigo);
  if (!s.nome) return 'Escreva o nome da situação.';
  if (outras.some((o) => o.nome.toLowerCase() === s.nome.toLowerCase())) return `Já existe uma situação chamada ${s.nome}.`;
  if (!atual?.fixa && !s.letra) return 'Escolha a letra que aparece no quadradinho (1 ou 2 letras).';
  if (!PALETA.some((c) => c.chave === s.cor)) return 'Escolha uma cor.';
  const ativa = s.ativa ?? atual?.ativa ?? true;
  if (ativa) {
    const mesmaCor = outras.find((o) => o.ativa && o.cor === s.cor);
    if (mesmaCor) return `A cor ${corDa(s.cor).nome.toLowerCase()} já é da situação ${mesmaCor.nome}. Escolha outra.`;
    const mesmaLetra = s.letra ? outras.find((o) => o.ativa && o.letra === s.letra) : undefined;
    if (mesmaLetra) return `A letra ${s.letra} já é da situação ${mesmaLetra.nome}. Escolha outra.`;
  }
  return null;
}

// ── Grupos e linhas da escala ───────────────────────────────────────────────
// Ficam nas tabelas EscalaGrupo e EscalaItem e podem ser editados na tela. Cada linha tem um id que não muda:
// é ele que fica guardado nas semanas, então renomear não mexe nos dias já marcados.

export interface GrupoEscala {
  id: string;
  nome: string;
  ordem: number;
  ativo: boolean;
}

export interface ItemEscala {
  id: string;
  /** Nome da linha (CW01, E40, Alécio). */
  rotulo: string;
  /** Texto menor embaixo do nome (E17). Pode ficar vazio. */
  detalhe: string;
  grupoId: string;
  ordem: number;
  ativo: boolean;
}

export interface LinhasEscala {
  grupos: GrupoEscala[];
  itens: ItemEscala[];
}

/** Grupo com as linhas que aparecem no mês. */
export interface GrupoNoMes {
  grupo: GrupoEscala;
  itens: ItemEscala[];
}

/** As linhas de sempre. Banco vazio cai nelas. */
export const LINHAS_PADRAO: LinhasEscala = {
  grupos: [
    { id: 'CAMINHOES', nome: 'Caminhões de solda', ordem: 1, ativo: true },
    { id: 'TRILHEIROS', nome: 'Trilheiros', ordem: 2, ativo: true },
    { id: 'GERACAO', nome: 'Geração de trilho', ordem: 3, ativo: true },
  ],
  itens: [
    { id: 'CW01', rotulo: 'CW01', detalhe: 'E17', grupoId: 'CAMINHOES', ordem: 1, ativo: true },
    { id: 'CW02', rotulo: 'CW02', detalhe: 'E18', grupoId: 'CAMINHOES', ordem: 2, ativo: true },
    { id: 'CW03', rotulo: 'CW03', detalhe: '', grupoId: 'CAMINHOES', ordem: 3, ativo: true },
    { id: 'E40', rotulo: 'E40', detalhe: '', grupoId: 'TRILHEIROS', ordem: 1, ativo: true },
    { id: 'E42', rotulo: 'E42', detalhe: '', grupoId: 'TRILHEIROS', ordem: 2, ativo: true },
    { id: 'E46', rotulo: 'E46', detalhe: '', grupoId: 'TRILHEIROS', ordem: 3, ativo: true },
    { id: 'ALECIO', rotulo: 'Alécio', detalhe: '', grupoId: 'GERACAO', ordem: 1, ativo: true },
    { id: 'REGINALDO', rotulo: 'Reginaldo', detalhe: '', grupoId: 'GERACAO', ordem: 2, ativo: true },
    { id: 'JEAN', rotulo: 'Jean', detalhe: '', grupoId: 'GERACAO', ordem: 3, ativo: true },
  ],
};

/** Id de linha guardado nas semanas: letras, números e _, até 40. */
const ID_ITEM = /^[A-Za-z0-9_]{1,40}$/;
export const idItemValido = (v: unknown): v is string => typeof v === 'string' && ID_ITEM.test(v);

export const limparDetalhe = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 12);

const porOrdem = <T extends { ordem: number }>(a: T, b: T) => a.ordem - b.ordem;

/**
 * Grupos e linhas que aparecem no mês, na ordem. Aparece a linha ativa de grupo ativo e, para o histórico não sumir,
 * a desativada que tem algum dia marcado no mês. Grupo sem nenhuma linha para mostrar fica de fora.
 */
export function linhasDoMes(l: LinhasEscala, celulas: Celulas): GrupoNoMes[] {
  const temDia = (id: string) => Object.values(celulas[id] ?? {}).some((c) => c);
  return [...l.grupos].sort(porOrdem).flatMap((grupo) => {
    const itens = l.itens
      .filter((i) => i.grupoId === grupo.id && ((i.ativo && grupo.ativo) || temDia(i.id)))
      .sort(porOrdem);
    return itens.length ? [{ grupo, itens }] : [];
  });
}

/** Confere o nome de um grupo novo ou editado. Devolve a mensagem de erro, ou null. */
export function validarGrupo(g: { id?: string; nome: string }, grupos: GrupoEscala[]): string | null {
  if (!g.nome.trim()) return 'Escreva o nome do grupo.';
  if (grupos.some((o) => o.id !== g.id && o.nome.trim().toLowerCase() === g.nome.trim().toLowerCase())) return `Já existe um grupo chamado ${g.nome.trim()}.`;
  return null;
}

/** Confere uma linha nova ou editada. O nome não pode repetir em nenhum grupo, para a escala não ficar ambígua. */
export function validarItem(i: { id?: string; rotulo: string; detalhe: string; grupoId: string }, l: LinhasEscala): string | null {
  if (!i.rotulo.trim()) return 'Escreva o nome da linha.';
  if (!l.grupos.some((g) => g.id === i.grupoId)) return 'Escolha o grupo da linha.';
  const igual = l.itens.find((o) => o.id !== i.id && o.rotulo.trim().toLowerCase() === i.rotulo.trim().toLowerCase());
  if (igual) return `Já existe uma linha chamada ${igual.rotulo}.`;
  return null;
}

/** Troca um elemento de lugar com o vizinho (-1 sobe, 1 desce) e numera de novo. null quando já está na ponta. */
export function moverNaOrdem<T extends { id: string; ordem: number }>(lista: T[], id: string, direcao: -1 | 1): T[] | null {
  const ordenada = [...lista].sort(porOrdem);
  const i = ordenada.findIndex((x) => x.id === id);
  const j = i + direcao;
  if (i < 0 || j < 0 || j >= ordenada.length) return null;
  [ordenada[i], ordenada[j]] = [ordenada[j], ordenada[i]];
  return ordenada.map((x, k) => ({ ...x, ordem: k + 1 }));
}

/** Situação de cada item em cada dia (yyyy-mm-dd). Dia sem situação fica fora do mapa ou com ''. */
export type Celulas = Record<string, Record<string, Codigo>>;

export interface EscalaSemanaDados {
  /** Segunda-feira da semana (yyyy-mm-dd). */
  segunda: string;
  dias: string[];
  celulas: Celulas;
  /** Responsável do fim de semana (sábado e domingo desta semana). */
  responsavel: string;
}

export interface EscalaMes {
  /** yyyy-mm */
  mes: string;
  dias: string[];
  celulas: Celulas;
  /** Responsável de cada fim de semana, pela data do sábado. */
  responsaveis: Record<string, string>;
}

// ── Datas ───────────────────────────────────────────────────────────────────

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const MES = /^\d{4}-(0[1-9]|1[0-2])$/;
export const mesValido = (v: unknown): v is string => typeof v === 'string' && MES.test(v);

export function somarDias(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = domingo ... 6 = sábado */
export const diaDaSemana = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();

export function segundaDe(iso: string): string {
  const dow = diaDaSemana(iso);
  return somarDias(iso, dow === 0 ? -6 : 1 - dow);
}

export function diasDoMes(mes: string): string[] {
  const [a, m] = mes.split('-').map(Number);
  const total = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return Array.from({ length: total }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`);
}

/** Segundas-feiras das semanas que têm algum dia no mês. */
export function semanasDoMes(mes: string): string[] {
  const dias = diasDoMes(mes);
  const semanas: string[] = [];
  for (let s = segundaDe(dias[0]); s <= dias[dias.length - 1]; s = somarDias(s, 7)) semanas.push(s);
  return semanas;
}

export function outroMes(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

const NOMES_MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export const nomeDoMes = (mes: string) => NOMES_MES[Number(mes.slice(5, 7)) - 1];
export const rotuloMes = (mes: string) => `${nomeDoMes(mes)} de ${mes.slice(0, 4)}`;
export const SIGLA_DIA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const ehFimDeSemana = (iso: string) => diaDaSemana(iso) === 0 || diaDaSemana(iso) === 6;
/** Sábado do fim de semana a que o dia pertence (só para sábado e domingo). */
export const sabadoDe = (iso: string) => (diaDaSemana(iso) === 0 ? somarDias(iso, -1) : iso);

// ── Leitura e gravação de uma semana ────────────────────────────────────────

// Formato antigo (v1): status OK/FOLGA/DESL./MAN./TITAN/PRUMO/EXTRA, linhas E17, E18, ALECIO, ...
const STATUS_ANTIGO: Record<string, string> = { OK: 'O', EXTRA: 'O', TITAN: 'O', PRUMO: 'O', FOLGA: 'F', 'DESL.': 'D', 'MAN.': 'M' };
const ITEM_ANTIGO: Record<string, string> = { E17: 'CW01', E18: 'CW02', ALECIO: 'ALECIO', REGINALDO: 'REGINALDO', E40: 'E40', E42: 'E42', E46: 'E46' };

export function lerSemana(texto: string | null | undefined, segunda: string): EscalaSemanaDados {
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(segunda, i));
  const vazia: EscalaSemanaDados = { segunda, dias, celulas: {}, responsavel: '' };
  if (!texto) return vazia;
  let dados: Record<string, unknown>;
  try {
    dados = JSON.parse(texto);
  } catch {
    return vazia;
  }
  if (!dados || typeof dados !== 'object') return vazia;
  const celulas: Celulas = {};

  if (dados.v === 2) {
    const brutas = (dados.dias ?? {}) as Record<string, unknown>;
    for (const [id, lista] of Object.entries(brutas)) {
      if (!idItemValido(id) || !Array.isArray(lista)) continue;
      celulas[id] = {};
      dias.forEach((iso, i) => {
        const c = lista[i];
        if (codigoValido(c) && c !== '') celulas[id][iso] = c;
      });
    }
    return { segunda, dias, celulas, responsavel: String(dados.responsavel ?? '').slice(0, 40) };
  }

  if (dados.v === 1 && typeof dados.linhas === 'object' && dados.linhas) {
    const linhas = dados.linhas as Record<string, unknown>;
    for (const [antigo, novo] of Object.entries(ITEM_ANTIGO)) {
      const lista = linhas[antigo];
      if (!Array.isArray(lista)) continue;
      celulas[novo] = {};
      dias.forEach((iso, i) => {
        const c = STATUS_ANTIGO[String((lista[i] as { status?: unknown } | undefined)?.status ?? '')];
        if (c) celulas[novo][iso] = c;
      });
    }
    const plantao = Array.isArray(dados.plantao) ? dados.plantao : [];
    const responsavel = String(plantao[5] || plantao[6] || '').trim();
    return { segunda, dias, celulas, responsavel: responsavel.slice(0, 40) };
  }

  return vazia;
}

export function gravarSemana(s: EscalaSemanaDados): string {
  const dias: Record<string, Codigo[]> = {};
  for (const id of Object.keys(s.celulas)) {
    if (!idItemValido(id)) continue;
    const linha = s.dias.map((iso) => s.celulas[id]?.[iso] ?? '');
    if (linha.some((c) => c !== '')) dias[id] = linha;
  }
  return JSON.stringify({ v: 2, dias, responsavel: s.responsavel.trim().slice(0, 40) });
}

// ── Mês ─────────────────────────────────────────────────────────────────────

/** Junta as semanas salvas (texto por segunda-feira) na escala do mês. */
export function montarMes(mes: string, textos: Record<string, string | null | undefined>): EscalaMes {
  const dias = diasDoMes(mes);
  const noMes = new Set(dias);
  const celulas: Celulas = {};
  const responsaveis: Record<string, string> = {};
  for (const segunda of semanasDoMes(mes)) {
    const s = lerSemana(textos[segunda], segunda);
    for (const [id, porDia] of Object.entries(s.celulas)) {
      for (const [iso, c] of Object.entries(porDia)) if (noMes.has(iso)) (celulas[id] ??= {})[iso] = c;
    }
    if (s.responsavel) responsaveis[somarDias(segunda, 5)] = s.responsavel;
  }
  return { mes, dias, celulas, responsaveis };
}

export interface MudancaMes {
  celulas: Celulas;
  responsaveis: Record<string, string>;
}

/**
 * Lê e limpa o que a tela enviou: só dias do mês e códigos válidos. Com `linhas`, só as linhas cadastradas;
 * sem, qualquer id válido.
 */
export function lerMudanca(mes: string, bruto: unknown, permitidos?: Set<string>, linhas?: Set<string>): MudancaMes {
  const noMes = new Set(diasDoMes(mes));
  const x = (bruto ?? {}) as { celulas?: Record<string, Record<string, unknown>>; responsaveis?: Record<string, unknown> };
  const celulas: Celulas = {};
  for (const [id, porDia] of Object.entries(x.celulas ?? {})) {
    if (!idItemValido(id) || (linhas && !linhas.has(id)) || !porDia || typeof porDia !== 'object') continue;
    celulas[id] = {};
    for (const [iso, c] of Object.entries(porDia)) {
      if (noMes.has(iso) && codigoValido(c) && (c === '' || !permitidos || permitidos.has(c))) celulas[id][iso] = c;
    }
  }
  const responsaveis: Record<string, string> = {};
  for (const [sab, nome] of Object.entries(x.responsaveis ?? {})) {
    if (!ISO.test(sab) || diaDaSemana(sab) !== 6) continue;
    if (!noMes.has(sab) && !noMes.has(somarDias(sab, 1))) continue;
    responsaveis[sab] = String(nome ?? '').trim().slice(0, 40);
  }
  return { celulas, responsaveis };
}

/**
 * Aplica a mudança do mês numa semana salva: troca só os dias do mês e o responsável
 * do fim de semana quando ele cai no mês. Dias de outro mês na mesma semana ficam como estavam.
 */
export function aplicarNaSemana(mes: string, segunda: string, textoAtual: string | null | undefined, m: MudancaMes): string {
  const s = lerSemana(textoAtual, segunda);
  const noMes = new Set(diasDoMes(mes));
  // Só as linhas que vieram da tela: linha que não estava na tela (outro mês, desativada) fica como estava.
  for (const id of Object.keys(m.celulas)) {
    const linha = { ...(s.celulas[id] ?? {}) };
    for (const iso of s.dias) {
      if (!noMes.has(iso)) continue;
      const c = m.celulas[id]?.[iso] ?? '';
      if (c) linha[iso] = c;
      else delete linha[iso];
    }
    s.celulas[id] = linha;
  }
  const sab = somarDias(segunda, 5);
  if (sab in m.responsaveis) s.responsavel = m.responsaveis[sab];
  return gravarSemana(s);
}

/** Códigos usados em algum dia do mês. */
export function codigosDoMes(escala: EscalaMes): Set<string> {
  const usados = new Set<string>();
  for (const porDia of Object.values(escala.celulas)) for (const c of Object.values(porDia)) if (c) usados.add(c);
  return usados;
}

/** Quantas linhas estão em cada situação num dia. Sem `ids`, conta todas as linhas que têm algo nas células. */
export function contarDia(celulas: Celulas, iso: string, ids: string[] = Object.keys(celulas)): Record<string, number> {
  const r: Record<string, number> = {};
  for (const id of ids) {
    const c = celulas[id]?.[iso] ?? '';
    r[c] = (r[c] ?? 0) + 1;
  }
  return r;
}

// ── Escala automática ───────────────────────────────────────────────────────
// O mês novo continua o ritmo das últimas semanas: cada dia vazio repete o mesmo dia de 2 semanas antes. Com 2 semanas
// cabem os dois ritmos da escala: quem repete toda semana (trilheiros, CW03) e quem reveza de 2 em 2 semanas (CW01/CW02,
// geração). Nada é gravado sozinho: a tela mostra o mês montado e a pessoa confere e salva.

/** Situações que seguem o ritmo. As outras (Confraternização, Manutenção, as criadas) acontecem uma vez e não se repetem. */
export const SITUACOES_QUE_REPETEM = new Set(['O', 'F', 'D']);
const PASSO_RITMO = 14;
/** Quantos passos para trás olhar quando o dia de 2 semanas antes foi uma situação que não se repete. */
const TENTATIVAS_RITMO = 4;

/** O que já existe antes e em volta do mês: células de qualquer dia e responsáveis pela data do sábado. */
export interface HistoricoEscala {
  celulas: Celulas;
  responsaveis: Record<string, string>;
}

export interface SugestaoMes {
  celulas: Celulas;
  responsaveis: Record<string, string>;
  /** Quantas células foram preenchidas. */
  dias: number;
}

/** Junta semanas salvas (texto por segunda-feira) num histórico com todos os dias delas, dentro ou fora do mês. */
export function montarHistorico(textos: Record<string, string | null | undefined>): HistoricoEscala {
  const celulas: Celulas = {};
  const responsaveis: Record<string, string> = {};
  for (const [segunda, texto] of Object.entries(textos)) {
    if (!ISO.test(segunda)) continue;
    const s = lerSemana(texto, segunda);
    for (const [id, porDia] of Object.entries(s.celulas)) celulas[id] = { ...(celulas[id] ?? {}), ...porDia };
    if (s.responsavel.trim()) responsaveis[somarDias(segunda, 5)] = s.responsavel.trim();
  }
  return { celulas, responsaveis };
}

/** Junta a sugestão de um mês no histórico, para o mês seguinte continuar dela. */
export function somarAoHistorico(h: HistoricoEscala, s: { celulas: Celulas; responsaveis: Record<string, string> }): HistoricoEscala {
  const celulas: Celulas = {};
  for (const id of new Set([...Object.keys(h.celulas), ...Object.keys(s.celulas)])) celulas[id] = { ...(h.celulas[id] ?? {}), ...(s.celulas[id] ?? {}) };
  return { celulas, responsaveis: { ...h.responsaveis, ...s.responsaveis } };
}

/**
 * Rodízio dos responsáveis do fim de semana: o menor intervalo (1 a 4 fins de semana) em que todo nome conhecido se
 * repete. Marcelo, Higor, Daniel, Marcelo → 3. Sem nenhum par para conferir, não há rodízio (null).
 */
export function rodizioResponsaveis(responsaveis: Record<string, string>): number | null {
  const nomes = Object.entries(responsaveis).filter(([sab, n]) => ISO.test(sab) && n.trim());
  const de = new Map(nomes.map(([sab, n]) => [sab, n.trim().toLowerCase()]));
  for (let p = 1; p <= 4; p++) {
    let pares = 0;
    let bate = true;
    for (const [sab, n] of de) {
      const antes = de.get(somarDias(sab, -7 * p));
      if (antes === undefined) continue;
      pares++;
      if (antes !== n) {
        bate = false;
        break;
      }
    }
    if (bate && pares > 0) return p;
  }
  return null;
}

/** Sábados dos fins de semana que tocam o mês (o domingo 1º conta pelo sábado anterior). */
function sabadosDoMes(dias: string[]): string[] {
  const sabados = new Set<string>();
  for (const iso of dias) {
    const dow = diaDaSemana(iso);
    if (dow === 6) sabados.add(iso);
    else if (dow === 0) sabados.add(somarDias(iso, -1));
  }
  return [...sabados].sort();
}

/**
 * Monta os dias vazios do mês pelo ritmo: cada um repete o mesmo item 2 semanas antes (ou 4, 6, 8, quando lá havia algo
 * que não se repete). Dias já marcados ficam como estão. Responsável vazio segue o rodízio.
 */
export function sugerirMes(
  escala: EscalaMes,
  historico: HistoricoEscala,
  /** Linhas que recebem sugestão (as ativas). Sem a lista, todas as que têm algum dia no histórico ou no mês. */
  ids: string[] = [...new Set([...Object.keys(historico.celulas), ...Object.keys(escala.celulas)])],
): SugestaoMes {
  const celulas: Celulas = {};
  let dias = 0;
  const valor = (id: string, iso: string) => escala.celulas[id]?.[iso] || celulas[id]?.[iso] || historico.celulas[id]?.[iso] || '';
  for (const iso of escala.dias) {
    for (const id of ids) {
      if (escala.celulas[id]?.[iso]) continue;
      for (let k = 1; k <= TENTATIVAS_RITMO; k++) {
        const v = valor(id, somarDias(iso, -PASSO_RITMO * k));
        if (SITUACOES_QUE_REPETEM.has(v)) {
          (celulas[id] ??= {})[iso] = v;
          dias++;
          break;
        }
      }
    }
  }

  const responsaveis: Record<string, string> = {};
  const conhecidos = { ...historico.responsaveis, ...Object.fromEntries(Object.entries(escala.responsaveis).filter(([, n]) => n.trim())) };
  const p = rodizioResponsaveis(conhecidos);
  if (p) {
    for (const sab of sabadosDoMes(escala.dias)) {
      if (conhecidos[sab]?.trim()) continue;
      const antes = responsaveis[somarDias(sab, -7 * p)] || conhecidos[somarDias(sab, -7 * p)];
      if (antes) responsaveis[sab] = antes;
    }
  }
  return { celulas, responsaveis, dias };
}

// ── Versão da escala ────────────────────────────────────────────────────────
// Várias pessoas editam a escala. A versão do mês é o horário da semana gravada por último: a tela guarda a versão
// que carregou, confere de tempos em tempos se apareceu uma mais nova e, ao salvar, o servidor recusa se a versão
// mudou no meio do caminho (assim ninguém grava por cima do que o outro acabou de salvar).

export interface VersaoEscala {
  /** Horário ISO da última gravação; '' quando o mês nunca foi salvo. */
  versao: string;
  /** Quem gravou por último ('' quando não se sabe). */
  por: string;
}

export function versaoDaEscala(semanas: { atualizadoEm: Date; atualizadoPor?: string | null }[]): VersaoEscala {
  let ultima: (typeof semanas)[number] | undefined;
  for (const s of semanas) if (!ultima || s.atualizadoEm > ultima.atualizadoEm) ultima = s;
  return ultima ? { versao: ultima.atualizadoEm.toISOString(), por: ultima.atualizadoPor ?? '' } : { versao: '', por: '' };
}

/** A versão `a` é mais nova que a `b`? (ISO compara como texto; '' é a mais antiga.) */
export const versaoMaisNova = (a: string, b: string) => a > b;

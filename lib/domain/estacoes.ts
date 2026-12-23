// Estações da Rumo (sigla, nome e km do mapa geral): busca pelo nome ou pela sigla enquanto a pessoa digita o local,
// e sugestão da estação pelo km do papel que vem com a carga da geração. Funções puras, usadas pela tela e pelo servidor.

import { ESTACOES, type Estacao } from '@/lib/dados/estacoesRumo';
import { chaveBusca } from '@/lib/domain/locais';

export type { Estacao };

const PORSIGLA = new Map(ESTACOES.map((e) => [e.sigla, e]));
const CHAVES = ESTACOES.map((e) => ({ e, chave: chaveBusca(e.nome) }));

/** Palavras que ficam minúsculas no nome ("Ev. de Souza", "Rio das Antas"). */
const MINUSCULAS = new Set(['DE', 'DA', 'DO', 'DAS', 'DOS', 'E']);

/** "EMBU-GUAÇU" vira "Embu-Guaçu"; "EV. DE SOUZA" vira "Ev. de Souza". */
export function nomeDaEstacao(e: Pick<Estacao, 'nome'>): string {
  return e.nome
    .toLocaleLowerCase('pt-BR')
    .split(' ')
    .map((p, i) => (i > 0 && MINUSCULAS.has(p.toLocaleUpperCase('pt-BR')) ? p : p.replace(/(^|[-.'])(\p{L})/gu, (_, a: string, b: string) => a + b.toLocaleUpperCase('pt-BR'))))
    .join(' ');
}

export function estacaoPorSigla(sigla: string | null | undefined): Estacao | null {
  return PORSIGLA.get((sigla ?? '').trim().toUpperCase()) ?? null;
}

/** Estações que combinam com o texto: sigla exata, depois nome que começa com o texto, sigla que começa, nome que contém. */
export function buscarEstacoes(texto: string, max = 8): Estacao[] {
  const chave = chaveBusca(texto);
  if (!chave) return [];
  const notas: { e: Estacao; nota: number }[] = [];
  for (const { e, chave: c } of CHAVES) {
    const nota = e.sigla === chave ? 0 : c.startsWith(chave) ? 1 : e.sigla.startsWith(chave) ? 2 : c.includes(chave) ? 3 : -1;
    if (nota >= 0) notas.push({ e, nota });
  }
  return notas
    // Empate: as de São Paulo (sigla com Z), onde as equipes da usina mais trabalham, vêm antes.
    .sort((a, b) => a.nota - b.nota || Number(!a.e.sigla.startsWith('Z')) - Number(!b.e.sigla.startsWith('Z')) || a.e.nome.localeCompare(b.e.nome, 'pt-BR'))
    .slice(0, max)
    .map((x) => x.e);
}

/** Todas as estações na ordem da lista aberta: as de São Paulo (sigla com Z) primeiro, depois as demais, por sigla. */
export const ESTACOES_EM_ORDEM: readonly Estacao[] = [...ESTACOES].sort((a, b) => Number(!a.sigla.startsWith('Z')) - Number(!b.sigla.startsWith('Z')) || a.sigla.localeCompare(b.sigla));

/** Siglas de estação que levam este nome ("PARATINGA" dá ["ZPT"]; "PEDERNEIRAS" tem duas). A cidade pode vir com o estado. */
export function siglasDoNome(nome: string | null | undefined): string[] {
  const chave = chaveBusca(nome);
  return chave ? CHAVES.filter((c) => c.chave === chave).map((c) => c.e.sigla) : [];
}

/** Lista aberta antes de digitar: as siglas usadas há pouco e, embaixo, todas as outras do mapa. */
export function listaAberta(usadas: readonly string[]): { usadas: { sigla: string; estacao: Estacao | null }[]; demais: Estacao[] } {
  const vistas = new Set(usadas);
  return { usadas: usadas.map((sigla) => ({ sigla, estacao: estacaoPorSigla(sigla) })), demais: ESTACOES_EM_ORDEM.filter((e) => !vistas.has(e.sigla)) };
}

/** Km do papel em número: "243+900", "243,9", "243.900" e "243900" dão 243,9. */
export function lerKm(texto: string | null | undefined): number | null {
  const t = (texto ?? '').replace(/\s+/g, '');
  if (!t) return null;
  let km: number;
  const mais = /^(\d+)\+(\d{1,3})$/.exec(t);
  if (mais) km = Number(mais[1]) + Number(mais[2]!.padEnd(3, '0')) / 1000;
  else if (/^\d+$/.test(t)) km = t.length >= 5 ? Number(t) / 1000 : Number(t);
  else if (/^\d+[.,]\d+$/.test(t)) km = Number(t.replace(',', '.'));
  else return null;
  return Math.round(km * 1000) / 1000;
}

export type EstacaoPerto = { estacao: Estacao; km: number; distancia: number };

/**
 * Estações perto do trecho do km (até 15 km), para o Pátio confirmar a de onde veio a carga. O km se repete em várias
 * linhas, então a ordem pesa: primeiro as já ligadas àquela sub, depois as de São Paulo (sigla com Z) quando a cidade é
 * de SP, depois a mais perto. Dentro do trecho a distância é zero.
 */
export function estacoesPertoDoKm(
  kmIni: number,
  kmFim?: number | null,
  opcoes: { sp?: boolean; preferidas?: readonly string[]; max?: number } = {},
): EstacaoPerto[] {
  const lo = Math.min(kmIni, kmFim ?? kmIni);
  const hi = Math.max(kmIni, kmFim ?? kmIni);
  const preferidas = opcoes.preferidas ?? [];
  const achadas: EstacaoPerto[] = [];
  for (const e of ESTACOES) {
    let melhor: EstacaoPerto | null = null;
    for (const k of e.kms) {
      const d = k < lo ? lo - k : k > hi ? k - hi : 0;
      if (!melhor || d < melhor.distancia) melhor = { estacao: e, km: k, distancia: Math.round(d * 1000) / 1000 };
    }
    if (melhor && melhor.distancia <= 15) achadas.push(melhor);
  }
  const peso = (x: EstacaoPerto) => {
    const p = preferidas.indexOf(x.estacao.sigla);
    return [p >= 0 ? p : preferidas.length, opcoes.sp && !x.estacao.sigla.startsWith('Z') ? 1 : 0];
  };
  return achadas
    .sort((a, b) => {
      const [pa, sa] = peso(a);
      const [pb, sb] = peso(b);
      return pa! - pb! || sa! - sb! || a.distancia - b.distancia;
    })
    .slice(0, opcoes.max ?? 8);
}

/** As partes de um local com várias siglas: "ZEV, ZEM" e "zev / zem" dão ["ZEV", "ZEM"]. */
export function siglasDoTexto(texto: string | null | undefined): string[] {
  return (texto ?? '')
    .split(/[,;/]+/)
    .map((p) => p.trim().toUpperCase())
    .filter(Boolean);
}

/** Nome das estações de um local ("ZEV, ZEM" dá "Ev. de Souza · Embu-Guaçu"); sigla desconhecida fica de fora. */
export function nomesDoLocal(texto: string | null | undefined): string {
  return siglasDoTexto(texto)
    .map((s) => estacaoPorSigla(s))
    .filter((e): e is Estacao => e !== null)
    .map(nomeDaEstacao)
    .join(' · ');
}

export type EstacaoAchada = { estacao: Estacao; km?: number; distancia?: number };

/**
 * Busca do campo de estação e do mapa: número ("243+900", "km 243,6") procura pelo km, com a mais perto primeiro;
 * texto procura pelo nome ou pela sigla. O km se repete em várias linhas, por isso vem a lista, não uma estação só.
 */
export function buscarEstacoesOuKm(texto: string, max = 8): EstacaoAchada[] {
  const t = texto.trim();
  if (/^(km\s*)?\d[\d\s+.,]*$/i.test(t)) {
    const km = lerKm(t.replace(/^km\s*/i, ''));
    if (km === null) return [];
    return estacoesPertoDoKm(km, null, { sp: true, max }).map(({ estacao, km: k, distancia }) => ({ estacao, km: k, distancia }));
  }
  return buscarEstacoes(t, max).map((estacao) => ({ estacao }));
}

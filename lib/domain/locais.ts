// Cadastro de locais (cidades de origem e destino): busca que perdoa acento, pontuação, sigla do estado e erro de
// digitação, e a sugestão do local mais parecido. Funções puras, usadas pela tela (busca enquanto digita) e pelo
// servidor (o que é gravado e o que vai para revisão do escritório).

import { normalizarLocal } from '@/lib/domain/local';

const UFS = new Set(['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO']);

/**
 * Chave para achar o mesmo local escrito de outro jeito: sem acento, sem pontuação, sem espaço e sem a sigla do estado
 * no fim. "Itu - SP", "ITU SP" e "itu" dão "ITU"; "EMBU-GUAÇU" e "EMBUGUACU-SP" dão "EMBUGUACU".
 */
export function chaveBusca(valor: string | null | undefined): string {
  let t = normalizarLocal(valor)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
  // "INOCÊNCIA-MS MS": a sigla pode vir repetida.
  for (let i = 0; i < 2; i++) {
    const m = /^(.*\S)\s+([A-Z]{2})$/.exec(t);
    if (m && UFS.has(m[2]!)) t = m[1]!;
  }
  return t.replace(/ /g, '');
}

/** Quantas letras é preciso trocar, tirar ou pôr para ir de um texto ao outro. */
export function distancia(a: string, b: string): number {
  if (a === b) return 0;
  let anterior = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const atual = [i];
    for (let j = 1; j <= b.length; j++) {
      atual[j] = Math.min(anterior[j]! + 1, atual[j - 1]! + 1, anterior[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    anterior = atual;
  }
  return anterior[b.length]!;
}

/** Erros de digitação aceitos para dizer que é o mesmo nome: 1 em nome curto, 2 em médio, 3 em longo. */
const tolerancia = (n: number) => (n <= 5 ? 1 : n <= 10 ? 2 : 3);

/** Local da lista que tem a mesma chave do texto (a mesma cidade escrita de outro jeito), ou null. */
export function mesmoLocal(texto: string, lista: readonly string[]): string | null {
  const k = chaveBusca(texto);
  if (!k) return null;
  return lista.find((l) => chaveBusca(l) === k) ?? null;
}

/**
 * Local da lista mais parecido com o que foi digitado, quando a diferença parece erro de digitação ("FEENANDO
 * PRESTES" → "FERNANDO PRESTES", "IBUGUACU" → "EMBU-GUAÇU"). Null quando nada é parecido o bastante.
 */
export function sugerirLocal(texto: string, lista: readonly string[]): string | null {
  const k = chaveBusca(texto);
  if (!k) return null;
  let melhor: string | null = null;
  let menor = Infinity;
  for (const l of lista) {
    const d = distancia(k, chaveBusca(l));
    if (d < menor) {
      menor = d;
      melhor = l;
    }
  }
  return melhor !== null && menor <= tolerancia(k.length) ? melhor : null;
}

/**
 * Locais que combinam com o que está sendo digitado, os melhores primeiro: começa igual, depois contém, depois
 * parecido (com erro de digitação). Sem texto, a lista toda em ordem alfabética.
 */
export function buscarLocais(texto: string, lista: readonly string[], max = 8): string[] {
  const k = chaveBusca(texto);
  const ordenada = [...lista].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  if (!k) return ordenada.slice(0, max);
  const pontos = (l: string): number => {
    const c = chaveBusca(l);
    if (c.startsWith(k)) return 0;
    if (c.includes(k)) return 1;
    // Compara com o começo do nome, do tamanho do que foi digitado (uma letra a mais ou a menos, para quem pulou ou
    // trocou uma letra): "IBUGUAC" acha "EMBU-GUAÇU" mesmo com erro.
    const d = Math.min(distancia(k, c), ...[-1, 0, 1].map((n) => distancia(k, c.slice(0, Math.max(1, k.length + n)))));
    return d <= tolerancia(k.length) ? 2 + d : Infinity;
  };
  return ordenada
    .map((l) => ({ l, p: pontos(l) }))
    .filter((x) => x.p < Infinity)
    .sort((a, b) => a.p - b.p)
    .slice(0, max)
    .map((x) => x.l);
}

/** Separador de mais de um local no mesmo campo (uma carreta com dois destinos): "SÃO VICENTE / PARATINGA". */
export const SEPARADOR_LOCAIS = ' / ';

/**
 * Locais de um campo, um por cidade. Aceita "/" e o "E" entre nomes ("FERNANDO PRESTES E CÂNDIDO RODRIGUES"), como
 * a portaria escrevia antes. Campo com um só local volta uma lista de um.
 */
export function separarLocais(valor: string | null | undefined): string[] {
  return (valor ?? '')
    .split(/\s*\/\s*|\s+[Ee]\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Junta os locais num campo, sem repetir a mesma cidade. */
export function juntarLocais(locais: readonly string[]): string {
  const vistos = new Set<string>();
  const out: string[] = [];
  for (const l of locais) {
    const k = chaveBusca(l);
    if (!k || vistos.has(k)) continue;
    vistos.add(k);
    out.push(normalizarLocal(l));
  }
  return out.join(SEPARADOR_LOCAIS);
}

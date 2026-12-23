// Reconhece a cidade digitada, do jeito que vier: sem acento, com a sigla do estado ou com erro de digitação. Usa o
// cadastro de locais, os municípios do Brasil e as estações da Rumo. Ninguém precisa escolher nem revisar cidade.
// Funções puras, usadas pelo campo (na tela) e pelo servidor (o que é gravado).

import { ESTACOES } from '@/lib/dados/estacoesRumo';
import { MUNICIPIOS } from '@/lib/dados/municipios';
import { normalizarLocal } from '@/lib/domain/local';
import { chaveBusca, distancia, sugerirLocal } from '@/lib/domain/locais';
import { siglasDoNome } from '@/lib/domain/estacoes';

/** Estados por onde a carga da usina passa: ganham no empate e são os únicos em que erro de digitação é corrigido. */
const REGIAO = ['SP', 'MS', 'MT', 'PR', 'GO', 'MG', 'RJ', 'SC', 'RS'];

type Lugar = { nome: string; chave: string; uf: string | null; perto: boolean };

const LUGARES: Lugar[] = [];
const PORCHAVE = new Map<string, Lugar>();
const por = (nome: string, uf: string | null, perto: boolean) => {
  const n = normalizarLocal(nome);
  const chave = chaveBusca(n);
  if (!chave || PORCHAVE.has(chave)) return;
  const l = { nome: n, chave, uf, perto };
  PORCHAVE.set(chave, l);
  LUGARES.push(l);
};
// A ordem decide o nome repetido em mais de um estado: primeiro a região da usina, depois as estações, depois o resto.
for (const uf of REGIAO) for (const nome of MUNICIPIOS[uf]!.split(';')) por(nome, uf, true);
for (const e of ESTACOES) por(e.nome, null, true);
for (const uf of Object.keys(MUNICIPIOS)) if (!REGIAO.includes(uf)) for (const nome of MUNICIPIOS[uf]!.split(';')) por(nome, uf, false);
const PORSIGLA = new Map(ESTACOES.map((e) => [e.sigla, normalizarLocal(e.nome)]));

/** "Usina de Trilho Bauru", "Usina ZTP" e "ZTP" são a própria usina, que fica em Bauru. */
const A_USINA = /^(USINA(DE)?(TRILHOS?)?(ZTP|BAURU)|ZTP|USINA(DE)?TRILHOS?)$/;

export type CidadeReconhecida = {
  nome: string;
  /** false quando o texto não parece nenhuma cidade conhecida: fica como foi digitado. */
  reconhecida: boolean;
};

export function reconhecerCidade(texto: string, cadastro: readonly string[]): CidadeReconhecida {
  const digitado = normalizarLocal(texto);
  const chave = chaveBusca(digitado);
  if (!chave) return { nome: digitado, reconhecida: false };
  const certa = (nome: string) => ({ nome, reconhecida: true });

  const doCadastro = cadastro.find((l) => chaveBusca(l) === chave);
  if (doCadastro) return certa(doCadastro);
  if (A_USINA.test(chave)) return certa('BAURU');
  const exata = PORCHAVE.get(chave);
  if (exata) return certa(exata.nome);
  const estacao = PORSIGLA.get(chave);
  if (estacao) return certa(estacao);

  // Erro de digitação. As cidades que a usina já usa aceitam mais diferença; entre as outras, só quando há uma
  // única candidata bem parecida, para não trocar um lugar de verdade por outro.
  let menor = Infinity;
  let achadas: Lugar[] = [];
  for (const l of LUGARES) {
    if (!l.perto || Math.abs(l.chave.length - chave.length) > 2) continue;
    const d = distancia(chave, l.chave);
    if (d < menor) { menor = d; achadas = [l]; } else if (d === menor) achadas.push(l);
  }
  const usada = sugerirLocal(digitado, cadastro);
  if (usada && distancia(chave, chaveBusca(usada)) <= menor) return certa(usada);
  const limite = chave.length < 5 ? 0 : chave.length < 9 ? 1 : 2;
  if (menor <= limite && achadas.length === 1) return certa(achadas[0]!.nome);
  return { nome: digitado, reconhecida: false };
}

export type OpcaoCidade = {
  nome: string;
  uf: string | null;
  /** Sigla da estação no mapa da Rumo, quando a cidade tem uma ("PARATINGA" é ZPT). */
  sigla: string | null;
};

/** Bauru leva também a sigla da usina (ZTP), que no mapa se chama Triagem Paulista. */
const siglaDaCidade = (nome: string) => [...(chaveBusca(nome) === 'BAURU' ? ['ZTP'] : []), ...siglasDoNome(nome)].join(' / ') || null;

/** Cidades que começam com o que está sendo digitado, ou cuja sigla é essa: primeiro a da sigla exata, depois as que a usina já usa, depois a região, depois o país. */
export function buscarCidades(texto: string, cadastro: readonly string[], max = 6): OpcaoCidade[] {
  const chave = chaveBusca(texto);
  if (!chave) return [];
  const vistas = new Set<string>();
  const saida: OpcaoCidade[] = [];
  const entrar = (nome: string, k: string) => {
    if (saida.length >= max || vistas.has(k)) return;
    vistas.add(k);
    saida.push({ nome, uf: PORCHAVE.get(k)?.uf ?? null, sigla: siglaDaCidade(nome) });
  };
  const daSigla = chave === 'ZTP' ? 'BAURU' : PORSIGLA.get(chave);
  if (daSigla) {
    entrar(cadastro.find((l) => chaveBusca(l) === chaveBusca(daSigla)) ?? daSigla, chaveBusca(daSigla));
    // Cidade com outro nome na ponta da sigla digitada: mostra a sigla que a pessoa escreveu.
    if (saida[0] && !saida[0].sigla?.includes(chave)) saida[0].sigla = chave;
  }
  for (const l of [...cadastro].sort((a, b) => a.localeCompare(b, 'pt-BR'))) if (chaveBusca(l).startsWith(chave)) entrar(l, chaveBusca(l));
  if (chave.length >= 2) {
    const exata = PORCHAVE.get(chave);
    if (exata?.uf === 'SP') entrar(exata.nome, chave);
    // nome completo de outro estado ("MATA", RS) não pode ficar de fora por falta de espaço
    const guardar = exata && !vistas.has(chave) ? 1 : 0;
    for (const l of LUGARES) if (l !== exata && saida.length < max - guardar && l.chave.startsWith(chave)) entrar(l.nome, l.chave);
    if (exata) entrar(exata.nome, chave);
  }
  if (chave.length === 2) for (const e of ESTACOES) if (e.sigla.startsWith(chave)) entrar(normalizarLocal(e.nome), chaveBusca(e.nome));
  if (!saida.length && chave.length >= 4) {
    const r = reconhecerCidade(texto, cadastro);
    if (r.reconhecida) entrar(r.nome, chaveBusca(r.nome));
  }
  return saida;
}

/** Lista aberta antes de digitar: as cidades que a usina já usa, com a sigla da estação de cada uma. */
export function cidadesDoCadastro(cadastro: readonly string[]): OpcaoCidade[] {
  return [...cadastro].sort((a, b) => a.localeCompare(b, 'pt-BR')).map((nome) => ({ nome, uf: PORCHAVE.get(chaveBusca(nome))?.uf ?? null, sigla: siglaDaCidade(nome) }));
}

export { siglaDaCidade };

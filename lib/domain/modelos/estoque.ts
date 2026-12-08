/**
 * Relatórios em imagem do estoque de trilhos: trilho novo, reemprego e sucata. Usa os mesmos números
 * do estoque (lib/estoque/visao) e só monta a apresentação no modelo único dos relatórios.
 */
import {
  ORDEM_PERFIS,
  ROTULO_CLASSE_NOVO,
  ROTULO_FABRICANTE,
  rotuloPerfilEstoque,
  toneladas as toneladasDe,
  tlsPossiveisPorFabricante,
  type ClasseNovo,
  type Saldo,
} from '@/lib/estoque/trilhos';
import { barrasPorClasse, cartaoPerfil, perfisDeSolda, resumoSucata, tabelaNovo, type ColunasNovo, type GrupoNovo, type LinhaNovo } from '@/lib/estoque/visao';
import { dataBr, formatarNumero, type ItemComposicao, type LinhaTabela, type ModeloRelatorio, type TabelaDetalhe } from '@/lib/domain/modeloRelatorio';
import { COR_BARRA, COR_CINZA, COR_META, COR_PERDA, COR_REAL, COR_ROXO } from '@/lib/domain/tokensRelatorio';
import { geradoEmDe, type ContextoModelo } from '@/lib/domain/modelos/comum';

export type VisaoEstoque = 'geral' | 'novo' | 'reemprego' | 'sucata';

export const VISOES_ESTOQUE: { visao: VisaoEstoque; titulo: string }[] = [
  { visao: 'geral', titulo: 'Geral' },
  { visao: 'novo', titulo: 'Trilho novo' },
  { visao: 'reemprego', titulo: 'Trilho reemprego' },
  { visao: 'sucata', titulo: 'Sucata' },
];

export interface ContextoEstoque extends ContextoModelo {
  /** Dia da posição do estoque (AAAA-MM-DD). */
  posicao: string;
}

const FONTE = 'Controle de estoque de trilhos';

/** Inteiro com milhar ("150.648"). */
const n = (v: number) => formatarNumero(Math.round(v), 0);
/** Metros sempre inteiros, como na planilha ("2.452"). */
const m = n;
/** Zero (ou menos de meio metro) vira "—" na tabela, para o olho achar só o que tem. */
const z = (v: number, f: (x: number) => string = m) => (Math.abs(v) < 0.5 ? '—' : f(v));
const t1 = (v: number) => formatarNumero(v, 1);
/** Ordem dos perfis da planilha (TR45, TR57, TR60, UIC60, TR68...). */
const porPerfil = (a: { perfil: string }, b: { perfil: string }) => ORDEM_PERFIS.indexOf(a.perfil) - ORDEM_PERFIS.indexOf(b.perfil);
const pct = (parte: number, total: number) => (total > 0 ? Math.round((parte / total) * 100) : 0);

function base(visao: VisaoEstoque, ctx: ContextoEstoque) {
  const titulo = VISOES_ESTOQUE.find((v) => v.visao === visao)!.titulo;
  return {
    id: `estoque-${visao}`,
    titulo: visao === 'geral' ? 'Estoque de trilhos' : `Estoque · ${titulo}`,
    subtitulo: `Posição em ${dataBr(ctx.posicao)}`,
    porMes: true,
    fonte: FONTE,
    geradoEm: geradoEmDe(ctx),
    observacao: ctx.observacao ?? null,
  };
}

export function modeloEstoque(saldos: Saldo[], visao: VisaoEstoque, ctx: ContextoEstoque): ModeloRelatorio {
  if (visao === 'reemprego') return modeloReemprego(saldos, ctx);
  if (visao === 'sucata') return modeloSucata(saldos, ctx);
  if (visao === 'geral') return modeloGeral(saldos, ctx);
  return modeloNovo(saldos, ctx);
}

// ─── Trilho novo ─────────────────────────────────────────────────────────────────────────────────

const PARTES_NOVO: { chave: keyof ColunasNovo; rotulo: string; cor: string; textoEscuro?: boolean }[] = [
  { chave: 'tlsM', rotulo: 'TLS', cor: COR_BARRA },
  { chave: 'lisa', rotulo: 'Barras lisas', cor: COR_REAL },
  { chave: 'tala', rotulo: 'Com furos', cor: COR_META, textoEscuro: true },
  { chave: 'curta12', rotulo: 'Curtas 12 m', cor: COR_ROXO },
  { chave: 'menor12', rotulo: 'Menores de 12 m', cor: COR_CINZA },
];

function modeloNovo(saldos: Saldo[], ctx: ContextoEstoque): ModeloRelatorio {
  const grupos = tabelaNovo(saldos);
  const soma = (f: (c: ColunasNovo) => number) => grupos.reduce((t, g) => t + f(g.total), 0);
  const geral = soma((c) => c.geral);
  const tlsUn = soma((c) => c.tlsUn);
  const tlsM = soma((c) => c.tlsM);
  const curtos = soma((c) => c.curtos);
  const toneladas = soma((c) => c.toneladas);
  const possiveis = perfisDeSolda(saldos).reduce((t, p) => t + cartaoPerfil(saldos, p).totalPossiveis, 0);

  // Só entram na legenda as partes que algum perfil tem.
  const usadas = PARTES_NOVO.filter((p) => grupos.some((g) => (g.total[p.chave] as number) > 0));
  const itens: ItemComposicao[] = [...grupos]
    .sort((a, b) => b.total.geral - a.total.geral)
    .map((g) => ({
      nome: rotuloPerfilEstoque(g.perfil),
      resumo: `${n(g.total.geral)} m\n${n(g.total.toneladas)} t`,
      partes: usadas.map((p) => ({ rotulo: p.rotulo, valor: g.total[p.chave] as number, cor: p.cor, textoEscuro: p.textoEscuro })),
    }));

  return {
    ...base('novo', ctx),
    destaques: [
      { rotulo: 'Trilho novo', valor: n(geral), unidade: 'm', detalhe: `${n(toneladas)} t em ${grupos.length} ${grupos.length === 1 ? 'perfil' : 'perfis'}` },
      { rotulo: 'TLS prontos', valor: n(tlsUn), unidade: 'TLS', detalhe: `${n(tlsM)} m soldados` },
      {
        rotulo: 'Barras soltas',
        valor: n(curtos),
        unidade: 'm',
        detalhe: possiveis > 0 ? `Dá para formar mais ${n(possiveis)} TLS` : 'Não fecham TLS (falta lisa ou com furos)',
        tom: possiveis > 0 ? 'bom' : 'neutro',
      },
    ],
    notaDestaques: '1 TLS = 312 m, soldado com 11 barras lisas e 2 com furos, todas de 24 m.',
    composicao: {
      titulo: 'Por perfil',
      legenda: usadas.map((p) => ({ rotulo: p.rotulo, cor: p.cor })),
      itens,
      nota: 'Metros. Todas as barras na mesma escala: o perfil com mais trilho ocupa a largura toda.',
    },
    avisos: avisosNovo(saldos),
    tabela: tabelaDetalhadaNovo(saldos, grupos, 'Visão detalhada'),
  };
}

const ORDEM_CLASSE_NOVO: Record<string, number> = { NORMAL: 0, TESTE: 1, '21M': 2, TORCIDO: 3 };
const rotuloClasse = (l: LinhaNovo) => ROTULO_CLASSE_NOVO[l.classe as ClasseNovo] ?? l.classe;
const rotuloFab = (l: LinhaNovo) => (l.fabricante ? ROTULO_FABRICANTE[l.fabricante] : 'Diversos');

/**
 * Tabela do trilho novo: um bloco por perfil (linha de título), uma linha por material e marca,
 * e a coluna "Formam" com os TLS que dá para soldar com as lisas e as com furos daquela marca.
 */
function tabelaDetalhadaNovo(saldos: Saldo[], grupos: GrupoNovo[], titulo: string): TabelaDetalhe {
  const linhas: LinhaTabela[] = [];
  for (const g of grupos) {
    const possiveis = new Map(tlsPossiveisPorFabricante(saldos, g.perfil).map((p) => [p.fabricante, p.tls]));
    const formam = (l: LinhaNovo) => (l.fabricante && (l.classe === 'NORMAL' || l.classe === 'TESTE') ? possiveis.get(l.fabricante) ?? 0 : 0);
    const totalFormam = [...possiveis.values()].reduce((t, v) => t + v, 0);
    linhas.push({ celulas: [rotuloPerfilEstoque(g.perfil), `${n(g.total.geral)} m · ${n(g.total.toneladas)} t`], subtitulo: true, cor: COR_BARRA });
    const ordenadas = [...g.linhas].sort((a, b) => (ORDEM_CLASSE_NOVO[a.classe] ?? 9) - (ORDEM_CLASSE_NOVO[b.classe] ?? 9) || b.geral - a.geral);
    for (const l of ordenadas) linhas.push({ celulas: [rotuloClasse(l), rotuloFab(l), ...colunasDaTabelaNovo(l), z(formam(l), n)] });
    if (g.linhas.length > 1) linhas.push({ celulas: [`Total ${rotuloPerfilEstoque(g.perfil)}`, '', ...colunasDaTabelaNovo(g.total), z(totalFormam, n)], destaque: true });
  }
  return {
    titulo,
    nota: 'Metros · TLS de 312 m · barras de 24 m',
    colunas: [
      { titulo: 'Material', largura: 150 },
      { titulo: 'Marca', largura: 125 },
      { titulo: 'TLS\n(un.)', largura: 70, direita: true },
      { titulo: 'TLS\n(m)', largura: 90, direita: true },
      { titulo: 'Barras\nlisas', largura: 95, direita: true },
      { titulo: 'Com\nfuros', largura: 90, direita: true },
      { titulo: 'Curtas\n12 m', largura: 75, direita: true },
      { titulo: 'Menores\nde 12 m', largura: 85, direita: true },
      { titulo: 'Total', largura: 95, direita: true },
      { titulo: 'Formam\n(TLS)', largura: 80, direita: true },
    ],
    linhas,
  };
}

function colunasDaTabelaNovo(c: ColunasNovo): string[] {
  return [z(c.tlsUn, n), z(c.tlsM), z(c.lisa), z(c.tala), z(c.curta12), z(c.menor12), m(c.geral)];
}

/** "a", "a e b", "a, b e c". */
const listaE = (l: string[]) => (l.length <= 1 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`);

/** Sobra que vale citar: dá pelo menos este tanto de barras paradas. */
const SOBRA_RELEVANTE = 50;
const barras = (q: number, nome: string) => `${n(q)} ${nome}`;

/**
 * O que trava a solda e o que fica de fora dela, uma frase por perfil: as marcas que não formam nenhum TLS
 * (só lisa ou só com furos) e as que formam, mas deixam muita barra parada.
 */
function avisosNovo(saldos: Saldo[]): { titulo: string; linhas: string[] } | undefined {
  const linhas: string[] = [];
  for (const perfil of perfisDeSolda(saldos)) {
    const travadas: string[] = [];
    const sobras: string[] = [];
    for (const p of tlsPossiveisPorFabricante(saldos, perfil)) {
      const marca = ROTULO_FABRICANTE[p.fabricante];
      if (p.tls === 0 && (p.lisasBarras > 0 || p.talasBarras > 0)) {
        const tem = [p.lisasBarras ? barras(p.lisasBarras, p.lisasBarras === 1 ? 'lisa' : 'lisas') : 'nenhuma lisa', p.talasBarras ? barras(p.talasBarras, 'com furos') : 'nenhuma com furos'];
        travadas.push(`${marca} (${tem.join(' e ')})`);
      } else if (p.tls > 0 && p.sobraLisas >= SOBRA_RELEVANTE) sobras.push(`${marca} forma ${n(p.tls)} TLS e sobram ${barras(p.sobraLisas, 'lisas')} (falta barra com furos)`);
      else if (p.tls > 0 && p.sobraTalas >= SOBRA_RELEVANTE) sobras.push(`${marca} forma ${n(p.tls)} TLS e sobram ${barras(p.sobraTalas, 'barras com furos')} (falta lisa)`);
    }
    const nome = rotuloPerfilEstoque(perfil);
    if (travadas.length) linhas.push(`${nome}: não formam TLS ${listaE(travadas)}. Lisa e com furos precisam ser da mesma marca.`);
    if (sobras.length) linhas.push(`${nome}: ${listaE(sobras)}.`);
  }
  const novo = saldos.filter((s) => s.secao === 'NOVO');
  const porPerfil = (f: (s: Saldo) => boolean) =>
    ORDEM_PERFIS.map((p) => [p, novo.filter((s) => s.perfil === p && f(s)).reduce((t, s) => t + s.metros, 0)] as const)
      .filter(([, v]) => v >= 0.5)
      .map(([p, v]) => `${rotuloPerfilEstoque(p)} ${n(v)} m`);
  const de21 = porPerfil((s) => s.classe === '21M');
  const torcido = porPerfil((s) => s.classe === 'TORCIDO');
  if (de21.length || torcido.length) {
    const partes = [de21.length ? `barras de 21 m (${listaE(de21)})` : '', torcido.length ? `torcidas (${listaE(torcido)})` : ''].filter(Boolean);
    linhas.push(`Não entram na conta de TLS: ${listaE(partes)}.`);
  }
  return linhas.length ? { titulo: 'Pontos de atenção', linhas } : undefined;
}

// ─── Reemprego ───────────────────────────────────────────────────────────────────────────────────

const CLASSES_REEMPREGO = [
  { classe: 'G1', rotulo: 'G1', cor: COR_REAL },
  { classe: 'G2', rotulo: 'G2', cor: COR_META, textoEscuro: true },
  { classe: 'G3', rotulo: 'G3', cor: COR_PERDA },
];

function modeloReemprego(saldos: Saldo[], ctx: ContextoEstoque): ModeloRelatorio {
  const linhasClasse = barrasPorClasse(saldos, 'REEMPREGO');
  const parte = (l: { partes: { classe: string; metros: number }[] }, c: string) => l.partes.find((p) => p.classe === c)?.metros ?? 0;
  const porClasse = CLASSES_REEMPREGO.map((c) => linhasClasse.reduce((t, l) => t + parte(l, c.classe), 0));
  const total = linhasClasse.reduce((t, l) => t + l.metros, 0);
  const toneladas = linhasClasse.reduce((t, l) => t + l.toneladas, 0);
  const tls = linhasClasse.reduce((t, l) => t + l.tls, 0);

  const itens: ItemComposicao[] = linhasClasse.map((l) => ({
    nome: rotuloPerfilEstoque(l.perfil),
    resumo: `${n(l.metros)} m\n${t1(l.toneladas)} t${l.tls ? ` · ${n(l.tls)} TLS` : ''}`,
    partes: CLASSES_REEMPREGO.map((c) => ({ rotulo: c.classe, valor: parte(l, c.classe), cor: c.cor, textoEscuro: c.textoEscuro })),
  }));

  return {
    ...base('reemprego', ctx),
    destaques: CLASSES_REEMPREGO.map((c, i) => ({
      rotulo: c.rotulo,
      valor: n(porClasse[i]!),
      unidade: 'm',
      detalhe: `${pct(porClasse[i]!, total)}% do reemprego`,
    })),
    notaDestaques: `Total do reemprego: ${n(total)} m (${t1(toneladas)} t)${tls ? ` · ${n(tls)} TLS de reemprego prontos` : ''}.`,
    composicao: {
      titulo: 'Por perfil',
      legenda: CLASSES_REEMPREGO.map((c) => ({ rotulo: c.classe, cor: c.cor })),
      itens,
    },
    tabela: tabelaReemprego(saldos, 'Detalhe por perfil'),
  };
}

// ─── Sucata ──────────────────────────────────────────────────────────────────────────────────────

const CLASSES_SUCATA = [
  { classe: 'SC1', rotulo: 'SC-1 · Longas', cor: COR_BARRA },
  { classe: 'SC2', rotulo: 'SC-2 · Curtas', cor: COR_ROXO },
  { classe: 'SC3', rotulo: 'SC-3 · Tocos', cor: COR_CINZA },
] as const;

function modeloSucata(saldos: Saldo[], ctx: ContextoEstoque): ModeloRelatorio {
  const resumo = resumoSucata(saldos);
  const total = resumo.find((r) => r.classe === 'TOTAL')!;
  const linhasClasse = barrasPorClasse(saldos, 'SUCATA');
  const parte = (l: { partes: { classe: string; metros: number }[] }, c: string) => l.partes.find((p) => p.classe === c)?.metros ?? 0;

  // A sucata vai por peso: a barra é em toneladas (com o desgaste), dividida por classe.
  const itens: ItemComposicao[] = linhasClasse.map((l) => ({
    nome: rotuloPerfilEstoque(l.perfil),
    resumo: `${t1(l.toneladas)} t\n${n(l.metros)} m`,
    partes: CLASSES_SUCATA.map((c) => ({ rotulo: c.classe, valor: toneladasDe({ secao: 'SUCATA', perfil: l.perfil }, parte(l, c.classe)), cor: c.cor })),
  }));

  return {
    ...base('sucata', ctx),
    destaques: CLASSES_SUCATA.map((c) => {
      const r = resumo.find((x) => x.classe === c.classe)!;
      return { rotulo: c.rotulo, valor: n(r.metros), unidade: 'm', detalhe: `${t1(r.toneladas)} t · ${pct(r.metros, total.metros)}% da sucata` };
    }),
    notaDestaques: `Total da sucata: ${n(total.metros)} m · ${t1(total.toneladas)} t, já com 5% de desgaste.`,
    composicao: {
      titulo: 'Por perfil',
      legenda: CLASSES_SUCATA.map((c) => ({ rotulo: c.rotulo.replace(' · ', ' '), cor: c.cor })),
      itens,
      nota: 'Toneladas, já com 5% de desgaste. O perfil com mais sucata ocupa a largura toda.',
    },
    tabela: tabelaSucata(saldos, 'Detalhe por perfil'),
  };
}

const parteDe = (l: { partes: { classe: string; metros: number }[] }, c: string) => l.partes.find((p) => p.classe === c)?.metros ?? 0;

/** Reemprego por perfil: G1, G2 e G3 (procedimento MAN-VP-T-PRO-TR-0028). A coluna de TLS só aparece quando há algum. */
function tabelaReemprego(saldos: Saldo[], titulo: string): TabelaDetalhe {
  const linhasClasse = barrasPorClasse(saldos, 'REEMPREGO');
  const porClasse = CLASSES_REEMPREGO.map((c) => linhasClasse.reduce((t, l) => t + parteDe(l, c.classe), 0));
  const total = linhasClasse.reduce((t, l) => t + l.metros, 0);
  const toneladas = linhasClasse.reduce((t, l) => t + l.toneladas, 0);
  const tls = linhasClasse.reduce((t, l) => t + l.tls, 0);
  return {
    titulo,
    nota: 'Metros · procedimento MAN-VP-T-PRO-TR-0028',
    colunas: [
      { titulo: 'Perfil', largura: 150 },
      { titulo: 'G1', largura: 120, direita: true },
      { titulo: 'G2', largura: 120, direita: true },
      { titulo: 'G3', largura: 120, direita: true },
      { titulo: 'Total', largura: 130, direita: true },
      ...(tls ? [{ titulo: 'TLS de\nreemprego', largura: 110, direita: true }] : []),
      { titulo: 'Toneladas', largura: 110, direita: true },
    ],
    linhas: [
      ...[...linhasClasse]
        .sort(porPerfil)
        .map((l) => ({ celulas: [rotuloPerfilEstoque(l.perfil), ...CLASSES_REEMPREGO.map((c) => z(parteDe(l, c.classe))), m(l.metros), ...(tls ? [z(l.tls, n)] : []), t1(l.toneladas)] })),
      { celulas: ['Total', ...porClasse.map((v) => z(v)), m(total), ...(tls ? [z(tls, n)] : []), t1(toneladas)], destaque: true },
    ],
  };
}

/** Sucata por perfil: longas, curtas e tocos, em metros, e o peso já com 5% de desgaste. */
function tabelaSucata(saldos: Saldo[], titulo: string): TabelaDetalhe {
  const resumo = resumoSucata(saldos);
  const total = resumo.find((r) => r.classe === 'TOTAL')!;
  const linhasClasse = barrasPorClasse(saldos, 'SUCATA');
  return {
    titulo,
    nota: 'Metros · toneladas com 5% de desgaste',
    colunas: [
      { titulo: 'Perfil', largura: 150 },
      { titulo: 'SC-1\nlongas', largura: 130, direita: true },
      { titulo: 'SC-2\ncurtas', largura: 130, direita: true },
      { titulo: 'SC-3\ntocos', largura: 130, direita: true },
      { titulo: 'Total (m)', largura: 140, direita: true },
      { titulo: 'Toneladas', largura: 130, direita: true },
    ],
    linhas: [
      ...[...linhasClasse]
        .sort(porPerfil)
        .map((l) => ({ celulas: [rotuloPerfilEstoque(l.perfil), ...CLASSES_SUCATA.map((c) => z(parteDe(l, c.classe))), m(l.metros), t1(l.toneladas)] })),
      { celulas: ['Total', ...CLASSES_SUCATA.map((c) => z(resumo.find((r) => r.classe === c.classe)!.metros)), m(total.metros), t1(total.toneladas)], destaque: true },
    ],
  };
}

// ─── Geral ───────────────────────────────────────────────────────────────────────────────────────

const PARTES_GERAL = [
  { secao: 'NOVO', rotulo: 'Trilho novo', cor: COR_BARRA },
  { secao: 'REEMPREGO', rotulo: 'Reemprego', cor: COR_REAL },
  { secao: 'SUCATA', rotulo: 'Sucata', cor: COR_CINZA },
] as const;

interface LinhaGeral {
  perfil: string;
  metros: Record<'NOVO' | 'REEMPREGO' | 'SUCATA', number>;
  toneladas: Record<'NOVO' | 'REEMPREGO' | 'SUCATA', number>;
  tlsNovo: number;
  tlsReemprego: number;
}

/** Cada perfil com o novo, o reemprego e a sucata, em metros e toneladas. */
export function linhasGerais(saldos: Saldo[]): LinhaGeral[] {
  const linhas: LinhaGeral[] = [];
  for (const perfil of ORDEM_PERFIS) {
    const doPerfil = saldos.filter((s) => s.perfil === perfil);
    if (!doPerfil.length) continue;
    const metros = { NOVO: 0, REEMPREGO: 0, SUCATA: 0 };
    const tons = { NOVO: 0, REEMPREGO: 0, SUCATA: 0 };
    let tlsNovo = 0;
    let tlsReemprego = 0;
    for (const s of doPerfil) {
      // TLS de reemprego já pronto: conta à parte (o G1 que virou TLS já saiu das barras).
      if (s.secao === 'REEMPREGO' && s.tipo === 'TLS') {
        tlsReemprego += s.unidades ?? 0;
        continue;
      }
      if (s.secao === 'NOVO' && s.tipo === 'TLS') tlsNovo += s.unidades ?? 0;
      metros[s.secao] += s.metros;
      tons[s.secao] += toneladasDe(s, s.metros);
    }
    if (Object.values(metros).every((v) => Math.abs(v) < 0.5) && !tlsReemprego) continue;
    linhas.push({ perfil, metros, toneladas: tons, tlsNovo, tlsReemprego });
  }
  return linhas;
}

function modeloGeral(saldos: Saldo[], ctx: ContextoEstoque): ModeloRelatorio {
  const linhas = linhasGerais(saldos);
  const soma = (f: (l: LinhaGeral) => number) => linhas.reduce((t, l) => t + f(l), 0);
  const tM = (l: LinhaGeral) => l.metros.NOVO + l.metros.REEMPREGO + l.metros.SUCATA;
  const tT = (l: LinhaGeral) => l.toneladas.NOVO + l.toneladas.REEMPREGO + l.toneladas.SUCATA;
  const totalM = soma(tM);
  const totalT = soma(tT);
  const novoM = soma((l) => l.metros.NOVO);
  const novoT = soma((l) => l.toneladas.NOVO);
  const reM = soma((l) => l.metros.REEMPREGO);
  const reT = soma((l) => l.toneladas.REEMPREGO);
  const sucM = soma((l) => l.metros.SUCATA);
  const sucT = soma((l) => l.toneladas.SUCATA);
  const tlsNovo = soma((l) => l.tlsNovo);
  const tlsRe = soma((l) => l.tlsReemprego);
  const g1 = barrasPorClasse(saldos, 'REEMPREGO').reduce((t, l) => t + parteDe(l, 'G1'), 0);
  const possiveis = perfisDeSolda(saldos).reduce((t, p) => t + cartaoPerfil(saldos, p).totalPossiveis, 0);
  const sc1 = resumoSucata(saldos).find((r) => r.classe === 'SC1')?.toneladas ?? 0;

  const itens: ItemComposicao[] = [...linhas]
    .sort((a, b) => tT(b) - tT(a))
    .map((l) => ({
      nome: rotuloPerfilEstoque(l.perfil),
      resumo: `${n(tT(l))} t\n${n(tM(l))} m`,
      partes: PARTES_GERAL.map((p) => ({ rotulo: p.rotulo, valor: l.toneladas[p.secao], cor: p.cor })),
    }));

  const resumo: TabelaDetalhe = {
    titulo: 'Resumo por perfil',
    nota: 'Metros e toneladas',
    colunas: [
      { titulo: 'Perfil', largura: 150 },
      { titulo: 'Trilho novo\n(m)', largura: 115, direita: true },
      { titulo: 'TLS novos\n(un.)', largura: 90, direita: true },
      { titulo: 'Reemprego\n(m)', largura: 110, direita: true },
      ...(tlsRe ? [{ titulo: 'TLS reemp.\n(un.)', largura: 90, direita: true }] : []),
      { titulo: 'Sucata\n(m)', largura: 105, direita: true },
      { titulo: 'Total\n(m)', largura: 115, direita: true },
      { titulo: 'Toneladas', largura: 105, direita: true },
    ],
    linhas: [
      ...linhas.map((l) => ({
        celulas: [
          rotuloPerfilEstoque(l.perfil),
          z(l.metros.NOVO),
          z(l.tlsNovo, n),
          z(l.metros.REEMPREGO),
          ...(tlsRe ? [z(l.tlsReemprego, n)] : []),
          z(l.metros.SUCATA),
          m(tM(l)),
          t1(tT(l)),
        ],
      })),
      { celulas: ['Total', m(novoM), z(tlsNovo, n), m(reM), ...(tlsRe ? [z(tlsRe, n)] : []), m(sucM), m(totalM), t1(totalT)], destaque: true },
    ],
  };

  return {
    ...base('geral', ctx),
    destaques: [
      { rotulo: 'Total no pátio', valor: n(totalT), unidade: 't', detalhe: `${n(totalM)} m em ${linhas.length} perfis`, negrito: true },
      { rotulo: 'Trilho novo', valor: n(novoM), unidade: 'm', detalhe: `${n(novoT)} t · ${n(tlsNovo)} TLS prontos` },
      { rotulo: 'Reemprego', valor: n(reM), unidade: 'm', detalhe: `${n(reT)} t · G1 ${n(g1)} m${tlsRe ? ` · ${n(tlsRe)} TLS` : ''}` },
      { rotulo: 'Sucata', valor: n(sucT), unidade: 't', detalhe: `${n(sucM)} m · ${pct(sc1, sucT)}% longas (SC-1)` },
    ],
    notaDestaques:
      possiveis > 0
        ? `Com as barras soltas do trilho novo dá para formar mais ${n(possiveis)} TLS. Toneladas pelo peso de cada perfil; sucata com 5% de desgaste.`
        : 'Toneladas pelo peso de cada perfil; sucata com 5% de desgaste.',
    composicao: {
      titulo: 'Por perfil',
      legenda: PARTES_GERAL.map((p) => ({ rotulo: p.rotulo, cor: p.cor })),
      itens,
      nota: 'Toneladas. UIC 60 e GB 60: reemprego G1 já separado (contagem de 07/12/2026); o resto do 60 segue como TR60 diversos.',
    },
    avisos: avisosNovo(saldos),
    tabela: resumo,
    tabelas: [tabelaDetalhadaNovo(saldos, tabelaNovo(saldos), 'Trilho novo · visão detalhada'), tabelaReemprego(saldos, 'Reemprego · por classificação'), tabelaSucata(saldos, 'Sucata · por classe')],
  };
}

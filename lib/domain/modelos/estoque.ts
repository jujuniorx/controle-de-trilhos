/**
 * Relatórios em imagem do estoque de trilhos: trilho novo, reemprego e sucata. Usa os mesmos números
 * do estoque (lib/estoque/visao) e só monta a apresentação no modelo único dos relatórios.
 */
import { ORDEM_PERFIS, ROTULO_CLASSE_NOVO, ROTULO_FABRICANTE, toneladas as toneladasDe, type ClasseNovo, type Saldo } from '@/lib/estoque/trilhos';
import { barrasPorClasse, cartaoPerfil, perfisDeSolda, resumoSucata, tabelaNovo, type ColunasNovo } from '@/lib/estoque/visao';
import { dataBr, formatarNumero, type ItemComposicao, type LinhaTabela, type ModeloRelatorio } from '@/lib/domain/modeloRelatorio';
import { COR_BARRA, COR_CINZA, COR_META, COR_PERDA, COR_REAL, COR_ROXO } from '@/lib/domain/tokensRelatorio';
import { geradoEmDe, type ContextoModelo } from '@/lib/domain/modelos/comum';

export type VisaoEstoque = 'novo' | 'reemprego' | 'sucata';

export const VISOES_ESTOQUE: { visao: VisaoEstoque; titulo: string }[] = [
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
    titulo: `Estoque · ${titulo}`,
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
      nome: g.perfil,
      resumo: `${n(g.total.geral)} m\n${n(g.total.toneladas)} t`,
      partes: usadas.map((p) => ({ rotulo: p.rotulo, valor: g.total[p.chave] as number, cor: p.cor, textoEscuro: p.textoEscuro })),
    }));

  const linhas: LinhaTabela[] = grupos.flatMap((g) => [
    ...g.linhas.map((l) => ({
      celulas: [g.perfil, ROTULO_CLASSE_NOVO[l.classe as ClasseNovo] ?? l.classe, l.fabricante ? ROTULO_FABRICANTE[l.fabricante] : 'Diversos', ...colunasDaTabelaNovo(l)],
    })),
    // Perfil com uma linha só não precisa da linha de total.
    ...(g.linhas.length > 1 ? [{ celulas: [`Total ${g.perfil}`, '', '', ...colunasDaTabelaNovo(g.total)], destaque: true }] : []),
  ]);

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
    tabela: {
      titulo: 'Detalhe por fabricante',
      nota: 'Metros',
      colunas: [
        { titulo: 'Perfil', largura: 100 },
        { titulo: 'Classificação', largura: 140 },
        { titulo: 'Fabricante', largura: 120 },
        { titulo: 'TLS\n(un.)', largura: 70, direita: true },
        { titulo: 'TLS', largura: 95, direita: true },
        { titulo: 'Barras\nlisas', largura: 100, direita: true },
        { titulo: 'Com\nfuros', largura: 95, direita: true },
        { titulo: 'Curtas\n12 m', largura: 85, direita: true },
        { titulo: 'Menores\nde 12 m', largura: 90, direita: true },
        { titulo: 'Total', largura: 105, direita: true },
      ],
      linhas,
    },
  };
}

function colunasDaTabelaNovo(c: ColunasNovo): string[] {
  return [z(c.tlsUn, n), z(c.tlsM), z(c.lisa), z(c.tala), z(c.curta12), z(c.menor12), m(c.geral)];
}

// ─── Reemprego ───────────────────────────────────────────────────────────────────────────────────

const CLASSES_REEMPREGO = [
  { classe: 'G1', rotulo: 'G1 · Linha principal', cor: COR_REAL, uso: 'Pode ir para a linha principal' },
  { classe: 'G2', rotulo: 'G2 · Desviada e ramais', cor: COR_META, uso: 'Linha desviada e ramais', textoEscuro: true },
  { classe: 'G3', rotulo: 'G3 · Sem trem de carga', cor: COR_PERDA, uso: 'Só trechos sem trem de carga' },
];

function modeloReemprego(saldos: Saldo[], ctx: ContextoEstoque): ModeloRelatorio {
  const linhasClasse = barrasPorClasse(saldos, 'REEMPREGO');
  const parte = (l: { partes: { classe: string; metros: number }[] }, c: string) => l.partes.find((p) => p.classe === c)?.metros ?? 0;
  const porClasse = CLASSES_REEMPREGO.map((c) => linhasClasse.reduce((t, l) => t + parte(l, c.classe), 0));
  const total = linhasClasse.reduce((t, l) => t + l.metros, 0);
  const toneladas = linhasClasse.reduce((t, l) => t + l.toneladas, 0);
  const tls = linhasClasse.reduce((t, l) => t + l.tls, 0);

  const itens: ItemComposicao[] = linhasClasse.map((l) => ({
    nome: l.perfil,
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
      nota: 'G1: linha principal dos corredores. G2: linha desviada e ramais. G3: só trechos sem trem de carga.',
    },
    tabela: {
      titulo: 'Detalhe por perfil',
      nota: 'Metros (procedimento MAN-VP-T-PRO-TR-0028)',
      // A coluna de TLS de reemprego só aparece quando há algum pronto.
      colunas: [
        { titulo: 'Perfil', largura: 120 },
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
          .map((l) => ({ celulas: [l.perfil, ...CLASSES_REEMPREGO.map((c) => z(parte(l, c.classe))), m(l.metros), ...(tls ? [z(l.tls, n)] : []), t1(l.toneladas)] })),
        { celulas: ['Total', ...porClasse.map((v) => z(v)), m(total), ...(tls ? [z(tls, n)] : []), t1(toneladas)], destaque: true },
      ],
    },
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
    nome: l.perfil,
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
    tabela: {
      titulo: 'Detalhe por perfil',
      nota: 'Metros e toneladas (com 5% de desgaste)',
      colunas: [
        { titulo: 'Perfil', largura: 120 },
        { titulo: 'SC-1\nlongas', largura: 130, direita: true },
        { titulo: 'SC-2\ncurtas', largura: 130, direita: true },
        { titulo: 'SC-3\ntocos', largura: 130, direita: true },
        { titulo: 'Total (m)', largura: 140, direita: true },
        { titulo: 'Toneladas', largura: 130, direita: true },
      ],
      linhas: [
        ...[...linhasClasse]
          .sort(porPerfil)
          .map((l) => ({ celulas: [l.perfil, ...CLASSES_SUCATA.map((c) => z(parte(l, c.classe))), m(l.metros), t1(l.toneladas)] })),
        {
          celulas: ['Total', ...CLASSES_SUCATA.map((c) => z(resumo.find((r) => r.classe === c.classe)!.metros)), m(total.metros), t1(total.toneladas)],
          destaque: true,
        },
      ],
    },
  };
}

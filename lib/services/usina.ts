import { contaNaGeracao, metrosGeracao } from '@/lib/domain/trilhoInfra';
import { lancamentosInfra } from '@/lib/services/trilhoInfra';
import { guardarNaLixeira } from '@/lib/services/descarte';
import { aprendidoDoSetor, ensinar } from '@/lib/services/aprendizado';
import { chaveObservacao } from '@/lib/domain/fraseGerencial';
// Relatório da usina — leitura e gravação dos lançamentos. Datas sempre como 'AAAA-MM-DD'.
import { acumularDescargas, ajustarCiclo, descargasDoDia, levarCicloAdiante, levarLocalAdiante, semLocal, situacaoTrilheiro, type Situacao } from '@/lib/domain/cicloTrilheiro';
import { metasDoAno, parametros } from '@/lib/services/configuracao';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { intervaloDoPeriodo, inicioDaSemana, type Periodo, type Faixa } from '@/lib/usina/periodo';
import { somarDias, diasUteisNaUsina, conjuntoFeriados } from '@/lib/usina/diasUteis';
import { METROS_POR_BARRA } from '@/lib/domain/informativo';

export const TIPOS_TLS = ['UIC60_REEMPREGO', 'UIC60_NOVO', 'GB60_REEMPREGO', 'TR68_REEMPREGO', 'TR68_NOVO'] as const;
export type TipoTlsValor = (typeof TIPOS_TLS)[number];
export const MALHAS_TLS = ['PAULISTA', 'NORTE', 'FIPS'] as const;
export type MalhaTlsValor = (typeof MALHAS_TLS)[number];

export const ROTULO_TLS: Record<TipoTlsValor, string> = {
  UIC60_REEMPREGO: 'UIC 60 reemprego',
  UIC60_NOVO: 'UIC 60 novo',
  GB60_REEMPREGO: 'GB 60 reemprego',
  TR68_REEMPREGO: 'TR68 reemprego',
  TR68_NOVO: 'TR68 novo',
};

const iso = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);
const dataBanco = (s: string) => new Date(`${s}T00:00:00Z`);

export async function estaleiroDoPeriodo(periodo: Periodo | Faixa, data: string) {
  const { inicio, fim } = intervaloDoPeriodo(periodo, data);
  const semana = inicioDaSemana(data);

  const [dias, estoque, malhas, curtas, manutencao, escala, carreta] = await Promise.all([
    prisma.estaleiroDia.findMany({ where: { data: { gte: dataBanco(inicio), lte: dataBanco(fim) } }, orderBy: { data: 'asc' } }),
    prisma.estoqueTlsDia.findMany({ where: { data: dataBanco(data) } }),
    prisma.estoqueTlsMalha.findMany({ where: { data: dataBanco(data) } }),
    prisma.estoqueBarraCurtaMalha.findMany({ where: { data: dataBanco(data) } }),
    prisma.manutencaoSemana.findUnique({ where: { semanaInicio: dataBanco(semana) } }),
    prisma.escalaSemana.findUnique({ where: { semanaInicio: dataBanco(semana) } }),
    carregamentoCarretaDoPeriodo(inicio, fim),
  ]);

  const soldasNoDia = (d: string) => dias.find((x) => iso(x.data) === d);
  const totais = dias.reduce(
    (acc, d) => ({ soldas: acc.soldas + (d.soldas ?? 0), cortes: acc.cortes + (d.cortes ?? 0) }),
    { soldas: 0, cortes: 0 },
  );

  return {
    inicio,
    fim,
    semana,
    diaDoLancamento: soldasNoDia(data) ?? null,
    totais,
    estoqueDoDia: Object.fromEntries(
      TIPOS_TLS.map((t) => [t, estoque.find((e) => e.tipo === t)?.quantidade ?? null]),
    ) as Record<TipoTlsValor, number | null>,
    malhasDoDia: Object.fromEntries(
      TIPOS_TLS.map((t) => [t, Object.fromEntries(MALHAS_TLS.map((m) => [m, malhas.find((x) => x.tipo === t && x.malha === m)?.quantidade ?? null]))]),
    ) as Record<TipoTlsValor, Record<MalhaTlsValor, number | null>>,
    barrasCurtasDoDia: Object.fromEntries(
      TIPOS_TLS.map((t) => [t, Object.fromEntries(MALHAS_TLS.map((m) => [m, curtas.find((x) => x.tipo === t && x.malha === m)?.quantidade ?? null]))]),
    ) as Record<TipoTlsValor, Record<MalhaTlsValor, number | null>>,
    manutencaoDia: iso(manutencao?.diaManutencao) ?? addSextaFeira(semana),
    escala: escala?.conteudo ?? '',
    carreta,
  };
}

/** Segunda a domingo da semana, com soldas e cortes de cada dia (vazio quando ainda não lançado). */
export async function estaleiroDiasDaSemana(semana: string) {
  const fim = somarDias(semana, 6);
  const linhas = await prisma.estaleiroDia.findMany({ where: { data: { gte: dataBanco(semana), lte: dataBanco(fim) } } });
  return [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const d = somarDias(semana, i);
    const r = linhas.find((x) => iso(x.data) === d);
    return { data: d, soldas: r?.soldas ?? null, cortes: r?.cortes ?? null, observacao: r?.observacao ?? null };
  });
}

/** Sexta-feira da semana (dia padrão da manutenção). */
export function addSextaFeira(semanaInicio: string): string {
  return somarDias(semanaInicio, 4);
}

/** O que saiu da usina nos remetidos do período: tampão (m), trilho novo (m) e sucata (t). */
export async function carregamentoCarretaDoPeriodo(inicio: string, fim: string) {
  const grupos = await prisma.grupo.findMany({
    where: {
      movimentacao: {
        tipo: 'REMETIDO',
        dataMovimentacao: { gte: dataBanco(inicio), lte: dataBanco(fim) },
      },
    },
    select: { classificacao: true, tipoMaterial: true, metrosTotal: true, pesoInformado: true, pesoCalculado: true, movimentacao: { select: { tipoTransporte: true } } },
  });
  let tampoesM = 0;
  let trilhoNovoM = 0;
  let sucataT = 0;
  for (const g of grupos) {
    // Trilheiro (remetido de vagão) não entra no envio da carreta.
    if (g.movimentacao.tipoTransporte === 'VAGAO') continue;
    // Tampão = todo reemprego G1, G2 ou G3.
    if (g.tipoMaterial === 'REEMPREGO' && (g.classificacao === 'G1' || g.classificacao === 'G2' || g.classificacao === 'G3')) tampoesM += Number(g.metrosTotal);
    if (g.tipoMaterial === 'NOVO') trilhoNovoM += Number(g.metrosTotal);
    if (g.tipoMaterial === 'SUCATA') sucataT += Number(g.pesoInformado ?? g.pesoCalculado ?? 0);
  }
  return { tampoesM: round2(tampoesM), trilhoNovoM: round2(trilhoNovoM), sucataT: round2(sucataT) };
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export async function salvarEstaleiroDia(data: string, soldas: number | null, cortes: number | null, observacao?: string | null) {
  await prisma.estaleiroDia.upsert({
    where: { data: dataBanco(data) },
    // Sem observação informada, mantém a que já estava salva.
    update: observacao === undefined ? { soldas, cortes } : { soldas, cortes, observacao },
    create: { data: dataBanco(data), soldas, cortes, observacao: observacao ?? null },
  });
}

/** Lança a quantidade de cada malha do perfil; o total do perfil no dia é a soma das malhas. */
export async function salvarEstoqueTlsMalhas(data: string, valores: Partial<Record<TipoTlsValor, Partial<Record<MalhaTlsValor, number | null>>>>) {
  for (const tipo of TIPOS_TLS) {
    const linha = valores[tipo];
    if (!linha) continue;
    if (MALHAS_TLS.every((m) => linha[m] == null)) continue;
    let total = 0;
    for (const m of MALHAS_TLS) {
      const q = linha[m] ?? 0;
      total += q;
      await prisma.estoqueTlsMalha.upsert({
        where: { data_tipo_malha: { data: dataBanco(data), tipo, malha: m } },
        update: { quantidade: q },
        create: { data: dataBanco(data), tipo, malha: m, quantidade: q },
      });
    }
    const v: Partial<Record<TipoTlsValor, number | null>> = {};
    v[tipo] = total;
    await salvarEstoqueTls(data, v);
  }
}

/** Barras curtas por malha no dia. Não tem total próprio: a soma das malhas é mostrada no relatório. */
export async function salvarBarrasCurtasMalhas(data: string, valores: Partial<Record<TipoTlsValor, Partial<Record<MalhaTlsValor, number | null>>>>) {
  for (const tipo of TIPOS_TLS) {
    const linha = valores[tipo];
    if (!linha) continue;
    if (MALHAS_TLS.every((m) => linha[m] == null)) continue;
    for (const m of MALHAS_TLS) {
      const q = linha[m] ?? 0;
      await prisma.estoqueBarraCurtaMalha.upsert({
        where: { data_tipo_malha: { data: dataBanco(data), tipo, malha: m } },
        update: { quantidade: q },
        create: { data: dataBanco(data), tipo, malha: m, quantidade: q },
      });
    }
  }
}

export async function salvarEstoqueTls(data: string, valores: Partial<Record<TipoTlsValor, number | null>>) {
  for (const tipo of TIPOS_TLS) {
    const q = valores[tipo];
    if (q == null) continue;
    await prisma.estoqueTlsDia.upsert({
      where: { data_tipo: { data: dataBanco(data), tipo } },
      update: { quantidade: q },
      create: { data: dataBanco(data), tipo, quantidade: q },
    });
  }
}

export async function salvarManutencaoSemana(semana: string, diaManutencao: string) {
  const dia = dataBanco(diaManutencao);
  await prisma.manutencaoSemana.upsert({
    where: { semanaInicio: dataBanco(inicioDaSemana(semana)) },
    update: { diaManutencao: dia },
    create: { semanaInicio: dataBanco(inicioDaSemana(semana)), diaManutencao: dia },
  });
}

// ─── Geração de trilho ────────────────────────────────────────────────────────
// As equipes têm nome fixo (Equipe 1, 2 e 3); quem está em cada uma fica em EquipeGeracao e pode mudar.
export const LIDERES = [
  { valor: 'ALECIO', rotulo: 'Equipe 1' },
  { valor: 'BRUNO', rotulo: 'Equipe 2' },
  { valor: 'REGINALDO', rotulo: 'Equipe 3' },
] as const;
export type LiderValor = (typeof LIDERES)[number]['valor'];

/** Nome de quem está em cada equipe (código da equipe -> nome). Equipe sem nome vem vazia. */
export async function nomesDasEquipes(): Promise<Record<string, string>> {
  const linhas = await prisma.equipeGeracao.findMany();
  const nomes: Record<string, string> = Object.fromEntries(LIDERES.map((l) => [l.valor, '']));
  for (const l of linhas) nomes[l.codigo] = l.nome;
  return nomes;
}

export async function salvarNomeEquipe(codigo: LiderValor, nome: string) {
  const limpo = nome.trim().slice(0, 60);
  await prisma.equipeGeracao.upsert({
    where: { codigo },
    update: { nome: limpo },
    create: { codigo, nome: limpo },
  });
}

/** Meta mensal da geração (padrão). A que vale é a da tela Configurações > Metas. */
export const META_GERACAO_MENSAL_M = 3500;

export async function geracaoDoPeriodo(periodo: Periodo | Faixa, data: string) {
  const { inicio, fim } = intervaloDoPeriodo(periodo, data);
  const mes = intervaloDoPeriodo('mes', data);
  const metas = await metasDoAno(Number(data.slice(0, 4)));
  const metaMes = metas.geracao.meses[Number(data.slice(5, 7)) - 1] ?? META_GERACAO_MENSAL_M;
  const [dias, doMes] = await Promise.all([
    prisma.geracaoDia.findMany({ where: { data: { gte: dataBanco(inicio), lte: dataBanco(fim) } }, include: { carretas: { orderBy: { ordem: 'asc' } } } }),
    prisma.geracaoDia.findMany({ where: { data: { gte: dataBanco(mes.inicio), lte: dataBanco(mes.fim) } }, include: { carretas: { orderBy: { ordem: 'asc' } } } }),
  ]);
  // Corte vem da linha do dia; carregado, deixado e barras vêm das carretas (podem ser várias por dia).
  const soma = (lista: typeof dias, lider: LiderValor) => {
    const do_ = lista.filter((x) => x.lider === lider);
    const carretas = do_.flatMap((x) => x.carretas);
    // O trilho infra (linha marcada) não conta na geração.
    const contadas = carretas.map(contaNaGeracao);
    const numC = (f: (c: (typeof contadas)[number]) => number) => contadas.reduce((acc, c) => acc + f(c), 0);
    return {
      corteM: round2(do_.reduce((acc, x) => acc + Number(x.corteM ?? 0), 0)),
      carregamentoM: round2(numC((c) => c.carregamentoM)),
      deixadaViaM: round2(numC((c) => c.deixadaViaM)),
      quantidade: numC((c) => c.quantidade),
    };
  };
  return {
    inicio,
    fim,
    mesRotulo: mes,
    porLider: LIDERES.map((l) => {
      const periodoL = soma(dias, l.valor);
      const mesL = soma(doMes, l.valor);
      const totalMesM = mesL.carregamentoM + mesL.deixadaViaM;
      return {
        ...l,
        periodo: periodoL,
        mes: { ...mesL, totalM: round2(totalMesM), metaAlcancada: totalMesM >= metaMes, metaM: metaMes },
        lancamentoDia: dias.find((x) => x.lider === l.valor && iso(x.data) === data) ?? null,
      };
    }),
  };
}

export interface CarretaGeracaoValor {
  perfis: string[];
  quantidade: number | null;
  carregamentoM: number | null;
  deixadaViaM: number | null;
  /** Subdivisão e km de onde os trilhos foram carregados (só quando há carregamento). */
  sub: string | null;
  km: string | null;
  /** Trilho infra: fica no trecho a pedido da via; conta na meta de recolhimento e não na geração. */
  infra?: boolean;
}

/**
 * Geração da semana (segunda a domingo): por dia e por líder, o corte digitado e os totais
 * das carretas (carregado, deixado na via e barras). Os totais não são digitados.
 */
export async function geracaoDaSemana(semana: string) {
  const fim = somarDias(semana, 6);
  const linhas = await prisma.geracaoDia.findMany({
    where: { data: { gte: dataBanco(semana), lte: dataBanco(fim) } },
    include: { carretas: { orderBy: { ordem: 'asc' } } },
  });
  return [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const d = somarDias(semana, i);
    const lideres = Object.fromEntries(
      LIDERES.map((l) => {
        const r = linhas.find((x) => iso(x.data) === d && x.lider === l.valor);
        const carretas = r?.carretas ?? [];
        const soma = (f: (c: (typeof carretas)[number]) => unknown) => carretas.reduce((acc, c) => acc + Number(f(c) ?? 0), 0);
        // Valores vão para a tela como números simples (Decimal do Prisma não serializa).
        return [
          l.valor,
          {
            local: r?.local ?? null,
            corteM: r?.corteM != null ? Number(r.corteM) : null,
            sub: r?.sub ?? null,
            km: r?.km ?? null,
            observacao: r?.observacao ?? null,
            carretas: carretas.map((c) => ({
              perfis: c.perfis,
              quantidade: c.quantidade ?? null,
              carregamentoM: c.carregamentoM != null ? Number(c.carregamentoM) : null,
              deixadaViaM: c.deixadaViaM != null ? Number(c.deixadaViaM) : null,
              sub: c.sub ?? null,
              km: c.km ?? null,
              infra: c.infra,
            })),
            carregamentoM: round2(soma((c) => contaNaGeracao(c).carregamentoM)),
            deixadaViaM: round2(soma((c) => contaNaGeracao(c).deixadaViaM)),
            quantidade: soma((c) => contaNaGeracao(c).quantidade),
          },
        ];
      }),
    );
    return { data: d, lideres };
  });
}

/**
 * Grava o dia do líder na semana: local, corte e a lista de carretas (com perfis), que substitui a anterior.
 */
export async function salvarGeracaoDia(
  data: string,
  lider: LiderValor,
  v: { local: string | null; corteM: number | null; sub: string | null; km: string | null; observacao: string | null; carretas: CarretaGeracaoValor[] },
) {
  const { carretas, ...cabecalho } = v;
  await prisma.$transaction(async (tx) => {
    const dia = await tx.geracaoDia.upsert({
      where: { data_lider: { data: dataBanco(data), lider } },
      update: cabecalho,
      create: { data: dataBanco(data), lider, ...cabecalho },
    });
    await tx.geracaoCarreta.deleteMany({ where: { geracaoDiaId: dia.id } });
    if (carretas.length > 0) {
      await tx.geracaoCarreta.createMany({
        data: carretas.map((c, i) => ({ geracaoDiaId: dia.id, ordem: i, ...c })),
      });
    }
  });
}

// ─── Composições ativas (W61 e W62) ───────────────────────────────────────────
export const COMPOSICOES = ['W61', 'W62'] as const;
// Cada composição tem rota fixa: W61 sempre Evangelista, W62 sempre Paratinga.
export const ROTA_COMPOSICAO: Record<(typeof COMPOSICOES)[number], string> = { W61: 'Evangelista', W62: 'Paratinga' };
export function rotuloComposicao(ativo: string): string {
  const rota = ROTA_COMPOSICAO[ativo as (typeof COMPOSICOES)[number]];
  return rota ? `${ativo} · ${rota}` : ativo;
}

export async function composicoesDoPeriodo(periodo: Periodo | Faixa, data: string) {
  const { inicio, fim } = intervaloDoPeriodo(periodo, data);
  const linhas = await prisma.composicaoDia.findMany({ where: { data: { gte: dataBanco(inicio), lte: dataBanco(fim) } } });
  return COMPOSICOES.map((c) => {
    const do_ = linhas.filter((x) => x.ativo === c);
    return {
      ativo: c,
      barras: do_.reduce((a, x) => a + (x.barras ?? 0), 0),
      jacares: do_.reduce((a, x) => a + (x.jacares ?? 0), 0),
      lancamentoDia: linhas.find((x) => x.ativo === c && iso(x.data) === data) ?? null,
    };
  });
}

export async function salvarComposicao(data: string, ativo: (typeof COMPOSICOES)[number], barras: number | null, jacares: number | null, observacao: string | null) {
  await prisma.composicaoDia.upsert({
    where: { data_ativo: { data: dataBanco(data), ativo } },
    update: { barras, jacares, observacao },
    create: { data: dataBanco(data), ativo, barras, jacares, observacao },
  });
}

/** Grava várias composições (dia x cidade) numa única transação: uma ida ao banco, como nos trilheiros. */
export async function salvarComposicoesDias(
  lista: { data: string; ativo: (typeof COMPOSICOES)[number]; barras: number | null; jacares: number | null; observacao: string | null }[],
) {
  if (lista.length === 0) return;
  await prisma.$transaction(
    lista.map(({ data, ativo, barras, jacares, observacao }) =>
      prisma.composicaoDia.upsert({
        where: { data_ativo: { data: dataBanco(data), ativo } },
        update: { barras, jacares, observacao },
        create: { data: dataBanco(data), ativo, barras, jacares, observacao },
      }),
    ),
  );
}

// ─── Caminhão de solda (CW01, CW02 e CW03) ─────────────────────────────────────
export const CAMINHOES_ATIVOS = ['CW01', 'CW02', 'CW03'] as const;

export async function caminhoesDoPeriodo(periodo: Periodo | Faixa, data: string) {
  const { inicio, fim } = intervaloDoPeriodo(periodo, data);
  const ano = `${data.slice(0, 4)}-01-01`;
  const mes = intervaloDoPeriodo('mes', data);
  const [linhas, doMes, doAno] = await Promise.all([
    prisma.caminhaoSoldaDia.findMany({ where: { data: { gte: dataBanco(inicio), lte: dataBanco(fim) } } }),
    prisma.caminhaoSoldaDia.findMany({ where: { data: { gte: dataBanco(mes.inicio), lte: dataBanco(mes.fim) } } }),
    prisma.caminhaoSoldaDia.findMany({ where: { data: { gte: dataBanco(ano), lte: dataBanco(`${data.slice(0, 4)}-12-31`) } } }),
  ]);
  const soma = (lista: typeof linhas, c: string) => {
    const do_ = lista.filter((x) => x.caminhao === c);
    return {
      producao: do_.reduce((a, x) => a + (x.producaoDiaria ?? 0), 0),
      perda: do_.reduce((a, x) => a + (x.perdaDiaria ?? 0), 0),
    };
  };
  return CAMINHOES_ATIVOS.map((c) => ({
    caminhao: c,
    periodo: soma(linhas, c),
    mes: soma(doMes, c),
    ano: soma(doAno, c),
    lancamentoDia: linhas.find((x) => x.caminhao === c && iso(x.data) === data) ?? null,
  }));
}

/** Serra da semana (segunda a domingo): barras, jacarés e observação de cada composição, por dia. */
export async function composicoesDaSemana(semana: string) {
  const fim = somarDias(semana, 6);
  const linhas = await prisma.composicaoDia.findMany({ where: { data: { gte: dataBanco(semana), lte: dataBanco(fim) } } });
  return [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const d = somarDias(semana, i);
    const ativos = Object.fromEntries(
      COMPOSICOES.map((a) => {
        const r = linhas.find((x) => iso(x.data) === d && x.ativo === a);
        return [a, { barras: r?.barras ?? null, jacares: r?.jacares ?? null, observacao: r?.observacao ?? null }];
      }),
    );
    return { data: d, ativos };
  });
}

/** Caminhões da semana (segunda a domingo): produção e perda de cada caminhão, por dia, com o resto do registro preservado. */
export async function caminhoesDaSemana(semana: string) {
  const fim = somarDias(semana, 6);
  const linhas = await prisma.caminhaoSoldaDia.findMany({ where: { data: { gte: dataBanco(semana), lte: dataBanco(fim) } } });
  return [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const d = somarDias(semana, i);
    const caminhoes = Object.fromEntries(
      CAMINHOES_ATIVOS.map((c) => {
        const r = linhas.find((x) => iso(x.data) === d && x.caminhao === c);
        return [c, { local: r?.local ?? null, sub: r?.sub ?? null, producaoDiaria: r?.producaoDiaria ?? null, perdaDiaria: r?.perdaDiaria ?? null, inicioMacro1: r?.inicioMacro1 ?? null, terminoMacro9: r?.terminoMacro9 ?? null, observacao: r?.observacao ?? null }];
      }),
    );
    return { data: d, caminhoes };
  });
}

export async function salvarCaminhao(
  data: string,
  caminhao: (typeof CAMINHOES_ATIVOS)[number],
  v: { local: string | null; sub?: string | null; producaoDiaria: number | null; inicioMacro1: string | null; terminoMacro9: string | null; perdaDiaria: number | null; observacao?: string | null },
) {
  await prisma.caminhaoSoldaDia.upsert({
    where: { data_caminhao: { data: dataBanco(data), caminhao } },
    update: v,
    create: { data: dataBanco(data), caminhao, ...v },
  });
}

// ─── Trilheiros (E40, E42, E46) ───────────────────────────────────────────────
export const TRILHEIROS = ['E40', 'E42', 'E46'] as const;

export async function trilheirosDoPeriodo(periodo: Periodo, data: string) {
  const { inicio, fim } = intervaloDoPeriodo(periodo, data);
  const [giros, manutencoes] = await Promise.all([
    prisma.trilheiroGiro.findMany({
      where: { OR: [{ boEm: { gte: dataBanco(inicio), lte: dataBanco(fim) } }, { partidaEm: { gte: dataBanco(inicio), lte: dataBanco(fim) } }] },
      orderBy: { boEm: 'desc' },
    }),
    prisma.trilheiroManutencao.findMany({
      where: { data: { gte: dataBanco(inicio), lte: dataBanco(fim) } },
      orderBy: { data: 'desc' },
    }),
  ]);
  const feriados = conjuntoFeriados();
  const comTempo = giros
    .map((g) => ({ g, dias: diasUteisNaUsina(iso(g.chegadaUsinaEm), iso(g.partidaEm), feriados) }))
    .filter((x): x is { g: (typeof giros)[number]; dias: number } => x.dias !== null);
  const media = comTempo.length ? round2(comTempo.reduce((a, x) => a + x.dias, 0) / comTempo.length) : null;
  return { giros, manutencoes, mediaDiasUteisNaUsina: media, girosComTempo: comTempo.length };
}

export async function apagarGiroTrilheiro(id: string, por: string) {
  await prisma.$transaction(async (tx) => {
    const giro = await tx.trilheiroGiro.findUnique({ where: { id } });
    if (!giro) return;
    // As barras por perfil do giro (mesmo trilheiro e B.O.) saem junto.
    const cargas = giro.boEm ? await tx.trilheiroCarga.findMany({ where: { trilheiro: giro.trilheiro, boEm: giro.boEm } }) : [];
    await guardarNaLixeira(tx, {
      tipo: 'Giro de trilheiro',
      rotulo: [giro.trilheiro, giro.boEm ? `B.O. ${fmtDia(giro.boEm)}` : null, giro.local].filter(Boolean).join(' · '),
      por,
      passos: [
        { acao: 'criar', modelo: 'TrilheiroGiro', registros: [giro] },
        { acao: 'criar', modelo: 'TrilheiroCarga', registros: cargas },
      ],
    });
    if (cargas.length) await tx.trilheiroCarga.deleteMany({ where: { id: { in: cargas.map((c) => c.id) } } });
    await tx.trilheiroGiro.delete({ where: { id } });
  });
}

/** Apaga uma manutenção do trilheiro (vai para a Lixeira). */
export async function apagarManutencaoTrilheiro(id: string, por: string) {
  await prisma.$transaction(async (tx) => {
    const m = await tx.trilheiroManutencao.findUnique({ where: { id } });
    if (!m) return;
    await guardarNaLixeira(tx, {
      tipo: 'Manutenção de trilheiro',
      rotulo: [m.trilheiro, fmtDia(m.data), m.tipo, m.local].filter(Boolean).join(' · '),
      por,
      passos: [{ acao: 'criar', modelo: 'TrilheiroManutencao', registros: [m] }],
    });
    await tx.trilheiroManutencao.delete({ where: { id } });
  });
}

const fmtDia = (d: Date) => d.toLocaleDateString('pt-BR', { timeZone: 'UTC' });

/** Reinicia um trilheiro: apaga todos os giros e manutenções dele. Usado quando o lançamento foi teste. */
export async function zerarTrilheiro(trilheiro: (typeof TRILHEIROS)[number]) {
  await prisma.$transaction([
    prisma.trilheiroGiro.deleteMany({ where: { trilheiro } }),
    prisma.trilheiroManutencao.deleteMany({ where: { trilheiro } }),
  ]);
}

/** Barras que cada trilheiro leva em um giro. */
export const BARRAS_POR_TRILHEIRO = 40;

/** Acompanhamento da semana (segunda a domingo): por trilheiro, o que foi lançado em cada dia. */
export async function trilheirosDaSemana(semana: string) {
  const fim = somarDias(semana, 6);
  const linhas = await prisma.trilheiroDia.findMany({ where: { data: { gte: dataBanco(semana), lte: dataBanco(fim) } } });
  // Último lançamento de cada trilheiro antes da semana (B.O., partida, local, total) e o último com barras descarregadas.
  const [anteriores, anterioresComBarras] = await Promise.all([
    Promise.all(TRILHEIROS.map((t) => prisma.trilheiroDia.findFirst({ where: { trilheiro: t, data: { lt: dataBanco(semana) } }, orderBy: { data: 'desc' } }))),
    Promise.all(
      TRILHEIROS.map((t) =>
        prisma.trilheiroDia.findFirst({ where: { trilheiro: t, data: { lt: dataBanco(semana) }, descarregadas: { not: null } }, orderBy: { data: 'desc' } }),
      ),
    ),
  ]);
  // Estado que corre dia a dia: o último lançamento até o dia e as últimas barras descarregadas (com o B.O. do giro delas).
  const locais = await Promise.all(TRILHEIROS.map((t) => ultimoLocal(t, semana)));
  const ultimo = Object.fromEntries(TRILHEIROS.map((t, i) => [t, anteriores[i] ? { ...anteriores[i], local: locais[i] } : null]));
  const ultimasBarras = Object.fromEntries(
    TRILHEIROS.map((t, i) => {
      const r = anterioresComBarras[i];
      return [t, r ? { valor: r.descarregadas as number, bo: iso(r.boEm) } : null];
    }),
  ) as Record<(typeof TRILHEIROS)[number], { valor: number; bo: string | null } | null>;
  return [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const d = somarDias(semana, i);
    const trilheiros = Object.fromEntries(
      TRILHEIROS.map((t) => {
        const r = linhas.find((x) => iso(x.data) === d && x.trilheiro === t);
        // Dia sem lançamento: mostra o que valia no último dia lançado, para só preencher o que mudou.
        const base = r ?? ultimo[t];
        // Dia sem local continua com o último lançado.
        const local = semLocal(r?.local) ? (ultimo[t]?.local ?? null) : (r?.local ?? null);
        if (r) ultimo[t] = { ...r, local };
        // Barras descarregadas são o acumulado do giro: o dia sem número próprio abre com o último número do mesmo giro
        // (mesmo B.O.). Giro novo (B.O. diferente) abre vazio.
        let descarregadas: number | null = null;
        let descarregadasHerdada = false;
        // Barras do próprio dia (o que aumentou em relação ao último lançamento do mesmo giro).
        let noDia: number | null = null;
        if (r?.descarregadas != null) {
          descarregadas = r.descarregadas;
          const antes = ultimasBarras[t];
          noDia = Math.max(0, r.descarregadas - (antes && antes.bo === iso(r.boEm) ? antes.valor : 0));
          ultimasBarras[t] = { valor: r.descarregadas, bo: iso(r.boEm) };
        } else {
          const ult = ultimasBarras[t];
          if (ult && ult.bo === iso(base?.boEm)) {
            descarregadas = ult.valor;
            descarregadasHerdada = true;
          }
        }
        return [
          t,
          {
            /** O dia já tem linha no banco (false = só mostra o que vinha do último lançamento). */
            gravado: !!r,
            chegadaUsinaEm: iso(base?.chegadaUsinaEm),
            boEm: iso(base?.boEm),
            partidaEm: iso(base?.partidaEm),
            local,
            descarregadas,
            noDia,
            /** true quando o número veio de um dia anterior (o dia não tem lançamento próprio de barras). */
            descarregadasHerdada,
            total: base?.total ?? null,
            programacao: base?.programacao ?? null,
            // A observação é só do dia: nunca herda do registro anterior (senão a semana inteira regrava o mesmo texto).
            observacao: r?.observacao ?? null,
          },
        ];
      }),
    );
    return { data: d, trilheiros };
  });
}

/** Último local de verdade lançado antes do dia (ou até ele, com `inclusive`). */
async function ultimoLocal(trilheiro: (typeof TRILHEIROS)[number], data: string, inclusive = false): Promise<string | null> {
  const r = await prisma.trilheiroDia.findFirst({
    where: { trilheiro, data: inclusive ? { lte: dataBanco(data) } : { lt: dataBanco(data) }, local: { not: null, notIn: ['', '-', '–', '—'] } },
    orderBy: { data: 'desc' },
    select: { local: true },
  });
  return r?.local ?? null;
}

/** Datas do lançamento do trilheiro no formato do banco (a chegada só é gravada quando veio no lançamento). */
function paraBanco<T extends { chegadaUsinaEm?: string | null; boEm: string | null; partidaEm: string | null }>(v: T) {
  const { chegadaUsinaEm, ...resto } = v;
  return {
    ...resto,
    ...(chegadaUsinaEm !== undefined ? { chegadaUsinaEm: chegadaUsinaEm ? dataBanco(chegadaUsinaEm) : null } : {}),
    boEm: v.boEm ? dataBanco(v.boEm) : null,
    partidaEm: v.partidaEm ? dataBanco(v.partidaEm) : null,
  };
}

/** Último acumulado de barras de cada trilheiro antes da semana, com o B.O. do giro dele. */
export async function descargasAntesDaSemana(semana: string) {
  const r = await Promise.all(
    TRILHEIROS.map((t) =>
      prisma.trilheiroDia.findFirst({ where: { trilheiro: t, data: { lt: dataBanco(semana) }, descarregadas: { not: null } }, orderBy: { data: 'desc' } }),
    ),
  );
  return Object.fromEntries(TRILHEIROS.map((t, i) => [t, r[i] ? { valor: r[i]!.descarregadas as number, bo: iso(r[i]!.boEm) } : null])) as Record<
    (typeof TRILHEIROS)[number],
    { valor: number; bo: string | null } | null
  >;
}

export interface PainelTrilheiro {
  trilheiro: (typeof TRILHEIROS)[number];
  chegada: string | null;
  bo: string | null;
  partida: string | null;
  local: string | null;
  carregado: number;
  descarregadas: number;
  diasComDescarga: number;
  situacao: Situacao;
  /** Descargas do giro, dia a dia (barras do próprio dia), para conferir e corrigir no cartão. */
  descargas: { data: string; barras: number }[];
  /** Observação lançada no próprio dia. */
  observacao: string | null;
  /** Motivo do dia já gravado (código), outros fatores e se veio da observação. */
  motivo: string | null;
  fatores: string[];
  motivoAuto: boolean | null;
}

/** Situação de cada trilheiro no dia: o lançamento mais recente diz o ciclo; as barras são as do mesmo giro (mesmo B.O.). */
export async function painelTrilheiros(data: string): Promise<PainelTrilheiro[]> {
  return Promise.all(
    TRILHEIROS.map(async (t) => {
      const atual = await prisma.trilheiroDia.findFirst({ where: { trilheiro: t, data: { lte: dataBanco(data) } }, orderBy: { data: 'desc' } });
      const bo = iso(atual?.boEm);
      const [doGiro, doDia, motivoDia] = await Promise.all([
        atual?.boEm
          ? prisma.trilheiroDia.findMany({
              where: { trilheiro: t, boEm: atual.boEm, data: { lte: dataBanco(data) }, descarregadas: { not: null } },
              orderBy: { data: 'asc' },
              select: { data: true, descarregadas: true },
            })
          : Promise.resolve([] as { data: Date; descarregadas: number | null }[]),
        prisma.trilheiroDia.findUnique({ where: { data_trilheiro: { data: dataBanco(data), trilheiro: t } }, select: { observacao: true } }),
        prisma.trilheiroMotivoDia.findUnique({ where: { data_trilheiro: { data: dataBanco(data), trilheiro: t } }, select: { motivo: true, fatores: true, auto: true } }),
      ]);
      const acumulados = doGiro.map((x) => x.descarregadas as number);
      const descarregadas = acumulados.length ? acumulados[acumulados.length - 1] : 0;
      const porDia = descargasDoDia(0, acumulados);
      const descargas = doGiro.map((x, k) => ({ data: iso(x.data) as string, barras: porDia[k] ?? 0 }));
      const diasComDescarga = descargas.filter((x) => x.barras > 0).length;
      const carregado = atual?.total ?? 40;
      const c = { chegada: iso(atual?.chegadaUsinaEm), bo, partida: iso(atual?.partidaEm) };
      return {
        trilheiro: t,
        ...c,
        local: semLocal(atual?.local) ? await ultimoLocal(t, data, true) : (atual?.local ?? null),
        carregado,
        descarregadas,
        diasComDescarga,
        situacao: situacaoTrilheiro({ ...c, carregado, descarregadas }),
        descargas,
        observacao: doDia?.observacao ?? null,
        motivo: motivoDia?.motivo ?? null,
        fatores: motivoDia?.fatores ?? [],
        motivoAuto: motivoDia ? motivoDia.auto : null,
      };
    }),
  );
}

/**
 * Lança as barras descarregadas num dia (pelo painel): soma ao acumulado do giro e grava no dia.
 * Se o dia ainda não tem lançamento, copia o ciclo (chegada, B.O., partida, local, carregado) do último dia lançado.
 */
export async function lancarDescargaDoDia(trilheiro: (typeof TRILHEIROS)[number], data: string, barras: number): Promise<{ ok: true; total: number } | { ok: false; erro: string }> {
  const atual = await prisma.trilheiroDia.findFirst({ where: { trilheiro, data: { lte: dataBanco(data) } }, orderBy: { data: 'desc' } });
  if (!atual?.boEm) return { ok: false, erro: `${trilheiro} não tem B.O. lançado.` };
  const ultimo = await prisma.trilheiroDia.findFirst({
    where: { trilheiro, boEm: atual.boEm, data: { lte: dataBanco(data) }, descarregadas: { not: null } },
    orderBy: { data: 'desc' },
  });
  const carregado = atual.total ?? 40;
  const r = acumularDescargas(ultimo?.descarregadas ?? 0, [barras], carregado);
  if (!r.ok) return { ok: false, erro: r.faltavam === 0 ? `${trilheiro} já descarregou todas as barras.` : `Só faltam ${r.faltavam} barras no ${trilheiro}.` };
  await prisma.trilheiroDia.upsert({
    where: { data_trilheiro: { data: dataBanco(data), trilheiro } },
    update: { descarregadas: r.total },
    create: {
      data: dataBanco(data),
      trilheiro,
      chegadaUsinaEm: atual.chegadaUsinaEm,
      boEm: atual.boEm,
      partidaEm: atual.partidaEm,
      local: atual.local,
      total: atual.total,
      descarregadas: r.total,
    },
  });
  return { ok: true, total: r.total };
}

/**
 * Cartão do trilheiro no dia: grava o ciclo (chegada, B.O., partida), o local, o carregado e a observação no dia, e
 * recalcula o acumulado do giro inteiro a partir das barras de cada dia (as corrigidas e a do próprio dia).
 */
export async function salvarTrilheiroDoDia(
  trilheiro: (typeof TRILHEIROS)[number],
  data: string,
  v: { chegada: string | null; bo: string | null; partida: string | null; local: string | null; carregado: number | null; observacao: string | null; descargas: Record<string, number | null>; motivo?: { motivo: string | null; fatores: string[]; auto: boolean | null } },
): Promise<{ ok: true; chegouAgora: boolean } | { ok: false; erro: string }> {
  const ciclo = ajustarCiclo({ chegada: v.chegada, bo: v.bo, partida: v.partida });
  // Chegada nova na usina (não a mesma de antes, sem partida depois dela, lançada até 3 dias depois): vira aviso de preventivas.
  const anterior = await prisma.trilheiroDia.findFirst({ where: { trilheiro, data: { lte: dataBanco(data) } }, orderBy: { data: 'desc' }, select: { chegadaUsinaEm: true, boEm: true, partidaEm: true, local: true } });
  const diasDesdeChegada = ciclo.chegada ? (Date.parse(data) - Date.parse(ciclo.chegada)) / 86_400_000 : -1;
  const chegouAgora =
    !!ciclo.chegada &&
    iso(anterior?.chegadaUsinaEm) !== ciclo.chegada &&
    (!ciclo.partida || ciclo.partida < ciclo.chegada) &&
    diasDesdeChegada >= 0 &&
    diasDesdeChegada <= 3;
  // Sem local no dia: continua o último lançado.
  const local = semLocal(v.local) ? await ultimoLocal(trilheiro, data) : v.local;
  const carregado = v.carregado ?? (await parametros()).barrasPorTrilheiro;
  const temBarras = Object.values(v.descargas).some((n) => n !== null);
  if (temBarras && !ciclo.bo) return { ok: false, erro: `${trilheiro}: lance o B.O. antes das barras descarregadas.` };

  // Dias do giro: os que já têm barras gravadas, os que vieram do cartão e o próprio dia.
  const gravados = ciclo.bo
    ? await prisma.trilheiroDia.findMany({
        where: { trilheiro, boEm: dataBanco(ciclo.bo), descarregadas: { not: null } },
        orderBy: { data: 'asc' },
        select: { data: true, descarregadas: true },
      })
    : [];
  const porDiaGravado = descargasDoDia(0, gravados.map((x) => x.descarregadas as number));
  const barrasDoDia = new Map<string, number | null>(gravados.map((x, k) => [iso(x.data) as string, porDiaGravado[k]]));
  for (const [d, n] of Object.entries(v.descargas)) barrasDoDia.set(d, n);
  if (!barrasDoDia.has(data)) barrasDoDia.set(data, null);
  const datas = [...barrasDoDia.keys()].sort();
  const r = acumularDescargas(0, datas.map((d) => barrasDoDia.get(d) ?? null), carregado);
  if (!r.ok) return { ok: false, erro: `${trilheiro}: passou das ${carregado} barras carregadas (em ${datas[r.dia].split('-').reverse().join('/')} só faltavam ${r.faltavam}).` };
  const acumuladoEm = new Map(datas.map((d, k) => [d, r.acumulados[k]]));

  const ops: Prisma.PrismaPromise<unknown>[] = [
    prisma.trilheiroDia.upsert({
      where: { data_trilheiro: { data: dataBanco(data), trilheiro } },
      update: {
        chegadaUsinaEm: ciclo.chegada ? dataBanco(ciclo.chegada) : null,
        boEm: ciclo.bo ? dataBanco(ciclo.bo) : null,
        partidaEm: ciclo.partida ? dataBanco(ciclo.partida) : null,
        local,
        total: carregado,
        observacao: v.observacao,
        descarregadas: acumuladoEm.get(data) ?? null,
      },
      create: {
        data: dataBanco(data),
        trilheiro,
        chegadaUsinaEm: ciclo.chegada ? dataBanco(ciclo.chegada) : null,
        boEm: ciclo.bo ? dataBanco(ciclo.bo) : null,
        partidaEm: ciclo.partida ? dataBanco(ciclo.partida) : null,
        local,
        total: carregado,
        observacao: v.observacao,
        descarregadas: acumuladoEm.get(data) ?? null,
      },
    }),
    // Os outros dias do giro recebem o acumulado recalculado (e o carregado, que vale para o giro todo).
    ...datas
      .filter((d) => d !== data && ciclo.bo)
      .map((d) =>
        prisma.trilheiroDia.updateMany({
          where: { trilheiro, data: dataBanco(d), boEm: dataBanco(ciclo.bo as string) },
          data: { descarregadas: acumuladoEm.get(d) ?? null, total: carregado },
        }),
      ),
  ];
  // Os dias seguintes que já estavam gravados (a semana é salva de uma vez) acompanham o ciclo novo: sem isto o relatório de
  // domingo continuaria mostrando a viagem anterior de um trilheiro que chegou na sexta.
  const seguintes = await prisma.trilheiroDia.findMany({
    where: { trilheiro, data: { gt: dataBanco(data) } },
    orderBy: { data: 'asc' },
    select: { id: true, chegadaUsinaEm: true, boEm: true, partidaEm: true, local: true, descarregadas: true },
  });
  const antes = { chegada: iso(anterior?.chegadaUsinaEm), bo: iso(anterior?.boEm), partida: iso(anterior?.partidaEm) };
  const dias = seguintes.map((x) => ({ id: x.id, local: x.local, chegada: iso(x.chegadaUsinaEm), bo: iso(x.boEm), partida: iso(x.partidaEm), temBarras: x.descarregadas !== null }));
  const mudancas = new Map<string, Prisma.TrilheiroDiaUpdateInput>();
  for (const { dia, ciclo: c } of levarCicloAdiante(ciclo, antes, dias)) {
    mudancas.set(dia.id, { chegadaUsinaEm: c.chegada ? dataBanco(c.chegada) : null, boEm: c.bo ? dataBanco(c.bo) : null, partidaEm: c.partida ? dataBanco(c.partida) : null });
  }
  for (const dia of levarLocalAdiante(local, anterior?.local ?? null, dias)) mudancas.set(dia.id, { ...mudancas.get(dia.id), local });
  for (const [id, dados] of mudancas) ops.push(prisma.trilheiroDia.update({ where: { id }, data: dados }));
  // Motivo do dia, na tabela própria: vazio apaga o que havia. Escolha à mão ensina; leitura automática usa o ensinado.
  if (v.motivo?.motivo && v.motivo.auto === false) await ensinar('trilheiros', v.observacao, { motivo: v.motivo.motivo }, 'painel');
  else if (v.motivo?.auto) {
    const ensinado = (await aprendidoDoSetor('trilheiros')).get(chaveObservacao(v.observacao ?? ''))?.motivo;
    if (ensinado) v.motivo = { ...v.motivo, motivo: ensinado };
  }
  if (v.motivo) {
    const chave = { data_trilheiro: { data: dataBanco(data), trilheiro } };
    if (v.motivo.motivo) {
      const campos = { motivo: v.motivo.motivo, fatores: v.motivo.fatores, auto: !!v.motivo.auto, fonte: 'LANCAMENTO', evidencia: v.observacao };
      ops.push(prisma.trilheiroMotivoDia.upsert({ where: chave, update: campos, create: { data: dataBanco(data), trilheiro, ...campos } }));
    } else ops.push(prisma.trilheiroMotivoDia.deleteMany({ where: { data: dataBanco(data), trilheiro } }));
  }
  await prisma.$transaction(ops);
  return { ok: true, chegouAgora };
}

export async function salvarTrilheiroDia(
  data: string,
  trilheiro: (typeof TRILHEIROS)[number],
  v: {
    chegadaUsinaEm?: string | null;
    boEm: string | null;
    partidaEm: string | null;
    local: string | null;
    descarregadas: number | null;
    total: number | null;
    programacao: string | null;
    observacao: string | null;
  },
) {
  const valores = paraBanco(v);
  await prisma.trilheiroDia.upsert({
    where: { data_trilheiro: { data: dataBanco(data), trilheiro } },
    update: valores,
    create: { data: dataBanco(data), trilheiro, ...valores },
  });
}

/** Grava vários dias de trilheiros numa única transação (uma ida ao banco, em vez de uma por dia). */
export async function salvarTrilheirosDias(
  lista: {
    data: string;
    trilheiro: (typeof TRILHEIROS)[number];
    v: { chegadaUsinaEm?: string | null; boEm: string | null; partidaEm: string | null; local: string | null; descarregadas: number | null; total: number | null; programacao: string | null; observacao: string | null };
  }[],
) {
  if (lista.length === 0) return;
  await prisma.$transaction(
    lista.map(({ data, trilheiro, v }) => {
      const valores = paraBanco(v);
      return prisma.trilheiroDia.upsert({
        where: { data_trilheiro: { data: dataBanco(data), trilheiro } },
        update: valores,
        create: { data: dataBanco(data), trilheiro, ...valores },
      });
    }),
  );
}

export async function salvarManutencaoTrilheiro(v: { data: string; trilheiro: (typeof TRILHEIROS)[number]; local: string | null; tipo: string | null; detalhamento: string | null }) {
  await prisma.trilheiroManutencao.create({ data: { ...v, data: dataBanco(v.data) } });
}

/** Escala do mês (yyyy-mm): junta as semanas salvas que tocam o mês. */
export async function escalaDoMes(mes: string) {
  const { montarMes, semanasDoMes } = await import('@/lib/usina/escala');
  const semanas = semanasDoMes(mes);
  const linhas = await prisma.escalaSemana.findMany({ where: { semanaInicio: { in: semanas.map(dataBanco) } } });
  const textos: Record<string, string | null> = {};
  for (const l of linhas) textos[l.semanaInicio.toISOString().slice(0, 10)] = l.conteudo;
  return montarMes(mes, textos);
}

/**
 * Escala automática do mês: os dias vazios montados pelo ritmo das últimas semanas (ver sugerirMes). Só para o mês atual
 * em diante, até 12 meses à frente; um mês mais longe continua dos meses sugeridos antes dele. Nada é gravado aqui.
 */
export async function sugestaoDoMes(mes: string, mesAtual: string, linhasAtivas?: string[]) {
  const { montarMes, montarHistorico, somarAoHistorico, sugerirMes, semanasDoMes, outroMes, somarDias } = await import('@/lib/usina/escala');
  if (mes < mesAtual) return null;
  const meses: string[] = [];
  for (let m = mesAtual; m <= mes && meses.length < 13; m = outroMes(m, 1)) meses.push(m);
  if (meses[meses.length - 1] !== mes) return null;
  const desde = somarDias(semanasDoMes(mesAtual)[0], -8 * 7);
  const ate = semanasDoMes(mes).slice(-1)[0];
  const linhas = await prisma.escalaSemana.findMany({ where: { semanaInicio: { gte: dataBanco(desde), lte: dataBanco(ate) } } });
  const textos: Record<string, string | null> = {};
  for (const l of linhas) textos[l.semanaInicio.toISOString().slice(0, 10)] = l.conteudo;
  let historico = montarHistorico(textos);
  let sugestao = null;
  for (const m of meses) {
    sugestao = sugerirMes(montarMes(m, textos), historico, linhasAtivas);
    historico = somarAoHistorico(historico, sugestao);
  }
  return sugestao;
}

/** Versão da escala do mês: horário e autor da semana gravada por último. */
export async function versaoDoMes(mes: string) {
  const { semanasDoMes, versaoDaEscala } = await import('@/lib/usina/escala');
  const semanas = semanasDoMes(mes);
  const linhas = await prisma.escalaSemana.findMany({
    where: { semanaInicio: { in: semanas.map(dataBanco) } },
    select: { atualizadoEm: true, atualizadoPor: true },
  });
  return versaoDaEscala(linhas);
}

/**
 * Grava o mês: cada semana que toca o mês recebe só os dias do mês; os outros dias dela ficam como estavam.
 * Com `base` (a versão que a tela carregou), recusa se alguém salvou depois: devolve a versão de quem salvou.
 */
export async function salvarEscalaDoMes(
  mes: string,
  mudanca: import('@/lib/usina/escala').MudancaMes,
  opcoes: { base?: string; por?: string } = {},
): Promise<{ ok: true; versao: string } | { ok: false; conflito: import('@/lib/usina/escala').VersaoEscala }> {
  const { semanasDoMes, aplicarNaSemana, versaoDaEscala, versaoMaisNova } = await import('@/lib/usina/escala');
  const semanas = semanasDoMes(mes);
  return prisma.$transaction(async (tx) => {
    // Um salvamento de escala por vez: dois "Salvar" ao mesmo tempo não passam juntos pela conferência da versão.
    // $executeRaw: a função devolve void, que o $queryRaw não consegue ler.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('escala-salvar'))`;
    const atuais = await tx.escalaSemana.findMany({ where: { semanaInicio: { in: semanas.map(dataBanco) } } });
    const atual = versaoDaEscala(atuais);
    if (opcoes.base !== undefined && versaoMaisNova(atual.versao, opcoes.base)) return { ok: false as const, conflito: atual };
    const porSemana = new Map(atuais.map((a) => [a.semanaInicio.toISOString().slice(0, 10), a.conteudo]));
    const por = opcoes.por ?? null;
    for (const segunda of semanas) {
      const conteudo = aplicarNaSemana(mes, segunda, porSemana.get(segunda), mudanca);
      await tx.escalaSemana.upsert({
        where: { semanaInicio: dataBanco(segunda) },
        update: { conteudo, atualizadoPor: por },
        create: { semanaInicio: dataBanco(segunda), conteudo, atualizadoPor: por },
      });
    }
    const gravadas = await tx.escalaSemana.findMany({
      where: { semanaInicio: { in: semanas.map(dataBanco) } },
      select: { atualizadoEm: true, atualizadoPor: true },
    });
    return { ok: true as const, versao: versaoDaEscala(gravadas).versao };
  });
}

/**
 * Acumulado do ano, de 1 de janeiro até a data escolhida (inclusive), de todos os setores da usina.
 * Mesmos números das colunas do relatório: soldas e cortes, metros de geração, metros da serra e soldas dos caminhões.
 */
export async function totaisDoAnoAte(data: string) {
  const ano = data.slice(0, 4);
  const faixa = { gte: dataBanco(`${ano}-01-01`), lte: dataBanco(data) };
  const [est, ger, serra, cam, infra] = await Promise.all([
    prisma.estaleiroDia.aggregate({ where: { data: faixa }, _sum: { soldas: true, cortes: true } }),
    prisma.geracaoDia.findMany({ where: { data: faixa }, include: { carretas: true } }),
    prisma.composicaoDia.findMany({ where: { data: faixa }, select: { ativo: true, barras: true } }),
    prisma.caminhaoSoldaDia.findMany({ where: { data: faixa }, select: { caminhao: true, producaoDiaria: true } }),
    lancamentosInfra(faixa.gte, faixa.lte),
  ]);
  const geracaoM = metrosGeracao(ger.flatMap((x) => x.carretas));
  const barrasSerra = serra.reduce((t, x) => t + (x.barras ?? 0), 0);
  const metrosInfra = infra.reduce((t, x) => t + x.metros, 0);
  const producaoCaminhao = (c: string) => cam.filter((x) => x.caminhao === c).reduce((t, x) => t + (x.producaoDiaria ?? 0), 0);
  return {
    ano,
    inicio: `${ano}-01-01`,
    fim: data,
    soldas: est._sum.soldas ?? 0,
    cortes: est._sum.cortes ?? 0,
    metrosGeracao: geracaoM,
    metrosSerra: round2(barrasSerra * METROS_POR_BARRA + metrosInfra),
    caminhoes: CAMINHOES_ATIVOS.map((c) => ({ caminhao: c, soldas: producaoCaminhao(c) })),
  };
}


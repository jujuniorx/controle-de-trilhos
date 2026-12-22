/**
 * RDE (relatório diário de estoque) da Usina de Trilhos: indicadores de produção, estoque de trilho novo,
 * estoque contábil e reemprego, na ordem do e-mail da Usina Triagem Paulista. Funções puras, sem banco.
 */
import { ORDEM_PERFIS, ROTULO_CLASSE_NOVO, ROTULO_FABRICANTE, type ClasseNovo, type Saldo } from '@/lib/estoque/trilhos';
import { MALHAS_SAP, PERFIS_SAP, malhaSap, totalSap, type TipoSap, type ValoresSap } from '@/lib/estoque/sap';
import { tabelaNovo } from '@/lib/estoque/visao';

/** A partir deste dia o envio vem dos remetidos do sistema; antes, da planilha de remetidos. */
export const ENVIO_DO_SISTEMA_DESDE = '2026-12-01';
/** Primeiro dia com saldo de estoque no sistema (o saldo inicial fecha em 24/11/2026). */
export const PRIMEIRO_RDE = '2026-11-25';
/** Depois de tantos dias sem lançar o SAP, a tela avisa. */
export const DIAS_SAP_ATUAL = 7;

export interface DiaSerie {
  data: string;
  real: number;
  meta: number;
}

export interface Indicador {
  area: string;
  unidade: string;
  realAc: number;
  /** null = área sem meta cadastrada. */
  planAc: number | null;
  gapAc: number | null;
  media: number;
  metaAno: number | null;
  /** Projeção de fechamento do ano pela média diária. */
  ritmo: number;
  /** Quanto passa (+) ou falta (-) para a meta do ano. */
  gapAno: number | null;
  d1: number;
  /** null = mês anterior em outro ano. */
  m1: number | null;
}

const soma = (l: readonly number[]) => l.reduce((a, b) => a + b, 0);

/** Números de uma área até `ate`, com a média por dia útil decorrido. */
export function indicador(area: string, unidade: string, dias: readonly DiaSerie[], ate: string, uteis: { ate: number; ano: number }): Indicador {
  const passados = dias.filter((d) => d.data <= ate);
  const realAc = soma(passados.map((d) => d.real));
  const metaAno = soma(dias.map((d) => d.meta));
  const temMeta = metaAno > 0;
  const planAc = soma(passados.map((d) => d.meta));
  const media = uteis.ate ? realAc / uteis.ate : 0;
  const mes = Number(ate.slice(5, 7));
  const anterior = `${ate.slice(0, 4)}-${String(mes - 1).padStart(2, '0')}`;
  return {
    area,
    unidade,
    realAc,
    planAc: temMeta ? planAc : null,
    gapAc: temMeta ? realAc - planAc : null,
    media,
    metaAno: temMeta ? metaAno : null,
    ritmo: realAc + media * Math.max(0, uteis.ano - uteis.ate),
    gapAno: temMeta ? realAc - metaAno : null,
    d1: dias.find((d) => d.data === ate)?.real ?? 0,
    m1: mes === 1 ? null : soma(dias.filter((d) => d.data.startsWith(anterior)).map((d) => d.real)),
  };
}

export interface Curva {
  titulo: string;
  unidade: string;
  /** Acumulado de cada dia do ano; o real para no dia do relatório. */
  meta: number[];
  real: number[];
}

export function curva(titulo: string, unidade: string, dias: readonly DiaSerie[], ate: string): Curva {
  let m = 0;
  let r = 0;
  return { titulo, unidade, meta: dias.map((d) => (m += d.meta)), real: dias.filter((d) => d.data <= ate).map((d) => (r += d.real)) };
}

export interface GrupoRemetido {
  tipoMaterial: string;
  metros: number;
  toneladas: number;
}

/**
 * Toneladas que contam no envio de trilho: tudo o que sai em vagão e o reemprego em caminhão. Sucata e trilho novo
 * em caminhão ficam fora, como na coluna "Considerar real meta" da planilha de remetidos.
 */
export function toneladasDeEnvio(transporte: string, grupos: readonly GrupoRemetido[]): number {
  return soma(grupos.filter((g) => g.tipoMaterial !== 'SUCATA' && (transporte === 'VAGAO' || g.tipoMaterial !== 'NOVO')).map((g) => g.toneladas));
}

export interface LinhaEstoqueNovo {
  perfil: string;
  classificacao: string;
  fabricante: string;
  tls: number;
  tlsM: number;
  lisas: number;
  furos: number;
  curta12: number;
  menor12: number;
  curtos: number;
  total?: boolean;
}

const NOME_PERFIL: Record<string, string> = { UIC60: 'UIC 60', GB60: 'GB 60' };
const nomePerfil = (p: string) => NOME_PERFIL[p] ?? p;
/** O UIC 60 e o GB 60 somam no total do TR60, como na planilha. */
const familia = (p: string) => (p === 'UIC60' || p === 'GB60' ? 'TR60' : p);

export function estoqueNovo(saldos: Saldo[]): LinhaEstoqueNovo[] {
  const saida: LinhaEstoqueNovo[] = [];
  const grupos = tabelaNovo(saldos);
  for (const f of [...new Set(grupos.map((g) => familia(g.perfil)))]) {
    const linhas = grupos
      .filter((g) => familia(g.perfil) === f)
      .flatMap((g) =>
        g.linhas
          .filter((l) => l.geral !== 0 || l.tlsUn !== 0)
          .map((l) => ({
            perfil: nomePerfil(g.perfil),
            classificacao: ROTULO_CLASSE_NOVO[l.classe as ClasseNovo] ?? l.classe,
            fabricante: l.fabricante ? ROTULO_FABRICANTE[l.fabricante] : 'Diversos',
            tls: l.tlsUn,
            tlsM: l.tlsM,
            lisas: l.lisa,
            furos: l.tala,
            curta12: l.curta12,
            menor12: l.menor12,
            curtos: l.curtos,
          })),
      );
    if (!linhas.length) continue;
    const t = (k: 'tls' | 'tlsM' | 'lisas' | 'furos' | 'curta12' | 'menor12' | 'curtos') => soma(linhas.map((l) => l[k]));
    saida.push(...linhas, { perfil: f, classificacao: '', fabricante: '', tls: t('tls'), tlsM: t('tlsM'), lisas: t('lisas'), furos: t('furos'), curta12: t('curta12'), menor12: t('menor12'), curtos: t('curtos'), total: true });
  }
  return saida;
}

export interface LinhaReemprego {
  perfil: string;
  classificacao: string;
  tls: number;
  tlsM: number;
  barras: number;
}

/** Reemprego por perfil e grau. Os TLS de reemprego saem de barras G1, então aparecem na linha do G1. */
export function estoqueReemprego(saldos: Saldo[]): { linhas: LinhaReemprego[]; total: { tls: number; tlsM: number; barras: number } } {
  const ree = saldos.filter((s) => s.secao === 'REEMPREGO');
  const linhas: LinhaReemprego[] = [];
  for (const perfil of ORDEM_PERFIS) {
    for (const g of ['G1', 'G2', 'G3']) {
      const doPerfil = ree.filter((s) => s.perfil === perfil);
      const tls = g === 'G1' ? doPerfil.filter((s) => s.tipo === 'TLS') : [];
      const linha = {
        // Com UIC 60 e GB 60 contados à parte, o que ainda não foi separado aparece como TR60 diversos.
        perfil: perfil === 'TR60' && ree.some((s) => familia(s.perfil) === 'TR60' && s.perfil !== 'TR60' && s.metros !== 0) ? 'TR60 diversos' : nomePerfil(perfil),
        classificacao: `${g} - Reemprego`,
        tls: soma(tls.map((s) => s.unidades ?? 0)),
        tlsM: soma(tls.map((s) => s.metros)),
        barras: soma(doPerfil.filter((s) => s.tipo !== 'TLS' && s.classe === g).map((s) => s.metros)),
      };
      if (linha.tls || linha.barras) linhas.push(linha);
    }
  }
  return { linhas, total: { tls: soma(linhas.map((l) => l.tls)), tlsM: soma(linhas.map((l) => l.tlsM)), barras: soma(linhas.map((l) => l.barras)) } };
}

export interface LinhaContabil {
  perfil: string;
  tls: (number | null)[];
  barras: (number | null)[];
}

/** Estoque contábil: MP, MN, FIPS e total de cada perfil. null = ainda não lançado no sistema. */
export function estoqueContabil(sap: ValoresSap): LinhaContabil[] {
  const valores = (t: TipoSap, p: (typeof PERFIS_SAP)[number]['id']) => [...MALHAS_SAP.map((m) => malhaSap(sap, t, p, m)), totalSap(sap, t, p)];
  return PERFIS_SAP.map((p) => ({ perfil: p.rotulo, tls: valores('TLS', p.id), barras: valores('BARRAS', p.id) }));
}

/** Linhas com saldo abaixo de zero: falta lançar entrada ou ajuste, e o RDE não deve sair assim. */
export function saldosNegativos(novo: readonly LinhaEstoqueNovo[], reemprego: readonly LinhaReemprego[]): string[] {
  return [
    ...novo.filter((l) => !l.total && [l.tls, l.lisas, l.furos, l.curta12, l.menor12].some((v) => v <= -0.5)).map((l) => `${l.perfil} ${l.classificacao} ${l.fabricante}`),
    ...reemprego.filter((l) => l.tls < 0 || l.barras <= -0.5).map((l) => `${l.perfil} ${l.classificacao.slice(0, 2)}`),
  ];
}

export interface Rde {
  ate: string;
  indicadores: Indicador[];
  curvas: Curva[];
  novo: LinhaEstoqueNovo[];
  contabil: LinhaContabil[];
  /** Dia do último lançamento do SAP (yyyy-mm-dd). */
  contabilEm: string | null;
  reemprego: ReturnType<typeof estoqueReemprego>;
}


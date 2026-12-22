import type { ReactNode } from 'react';
import type { Curva, Rde } from '@/lib/domain/rde';
import { CSS_FONTE_INTER_RELATORIO, FAMILIA_INTER_RELATORIO } from '@/components/relatorios/fonteInterRelatorio';

/**
 * RDE em um SVG só (igual na tela, no PNG e no PDF), no visual dos outros relatórios e na ordem do e-mail:
 * indicadores, curvas, estoque novo, estoque contábil, reemprego e classificação.
 */

const W = 1240;
const M = 60;
const FONTE = `${FAMILIA_INTER_RELATORIO}, Inter, 'Segoe UI', Arial, Helvetica, sans-serif`;
const AZUL = '#2d74c7';
const LARANJA = '#f39a5b';
const TINTA = '#0f1720';
const APAGADO = '#5f6b7a';
const ZERO = '#b9c1cc';
const LINHA = '#e3e8ef';
const FUNDO = '#f3f5f8';
const ESCURO = '#0d1014';
const VERDE = '#23824a';
const VERMELHO = '#c8492f';
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const num = (n: number, casas = 0) => {
  const v = Math.round(n * 10 ** casas) / 10 ** casas;
  return (v === 0 ? 0 : v).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
};
const comSinal = (n: number) => `${Math.round(n) > 0 ? '+' : Math.round(n) < 0 ? '−' : ''}${num(Math.abs(n))}`;
const dataBR = (iso: string) => iso.split('-').reverse().join('/');

interface Celula {
  t: string;
  cor?: string;
  peso?: number;
}
interface Coluna {
  /** Linhas do título da coluna. */
  rotulo: string[];
  larg: number;
  esquerda?: boolean;
}
interface LinhaTabela {
  celulas: Celula[];
  total?: boolean;
}

const valor = (n: number | null, casas = 0): Celula => (n === null ? { t: '–', cor: ZERO } : Math.abs(n) < 0.5 / 10 ** casas ? { t: num(0, casas), cor: ZERO } : { t: num(n, casas), cor: n < 0 ? VERMELHO : undefined });
const texto = (t: string, peso = 500): Celula => ({ t, peso });

const ALT = 34;

/** Tabela em cartão branco: cabeçalho grafite, zeros apagados e total destacado. */
function Tabela({ y, colunas, linhas, grupos, alt = ALT }: { y: number; colunas: Coluna[]; linhas: LinhaTabela[]; grupos?: { rotulo: string; de: number; ate: number }[]; alt?: number }) {
  const w = W - 2 * M;
  const unidade = w / colunas.reduce((a, c) => a + c.larg, 0);
  const xs = colunas.reduce<number[]>((a, c) => [...a, a.at(-1)! + c.larg * unidade], [M]);
  const hg = grupos ? 30 : 0;
  const hc = hg + 50;
  const h = hc + linhas.length * alt;
  const pos = (i: number) => (colunas[i].esquerda ? { x: xs[i] + 18, textAnchor: 'start' as const } : { x: xs[i + 1] - 18, textAnchor: 'end' as const });
  return (
    <g>
      <rect x={M} y={y} width={w} height={h} rx={14} fill="#ffffff" filter="url(#rde-sombra)" />
      <path d={`M${M} ${y + hc}V${y + 14}a14 14 0 0 1 14-14H${M + w - 14}a14 14 0 0 1 14 14V${y + hc}Z`} fill="#1c2732" />
      {grupos?.map((g) => (
        <g key={g.rotulo}>
          <text x={(xs[g.de] + xs[g.ate + 1]) / 2} y={y + 22} textAnchor="middle" fontSize={13} fontWeight={800} letterSpacing={1.2} fill={LARANJA}>{g.rotulo}</text>
          <line x1={xs[g.de] + 14} x2={xs[g.ate + 1] - 14} y1={y + 32} y2={y + 32} stroke="#3a4753" />
        </g>
      ))}
      {colunas.map((c, i) =>
        c.rotulo.map((r, k) => (
          <text key={`${i}-${k}`} {...pos(i)} y={y + hg + (c.rotulo.length === 1 ? 30 : 22 + k * 17)} fontSize={14} fontWeight={700} fill="#e8edf3">{r}</text>
        )),
      )}
      {linhas.map((l, j) => {
        const ly = y + hc + j * alt;
        const ultima = j === linhas.length - 1;
        return (
          <g key={j}>
            {l.total && (ultima ? <path d={`M${M} ${ly}H${M + w}V${ly + alt - 14}a14 14 0 0 1 -14 14H${M + 14}a14 14 0 0 1 -14 -14Z`} fill="#e4edf8" /> : <rect x={M} y={ly} width={w} height={alt} fill="#e4edf8" />)}
            {j > 0 && !l.total && <line x1={M} x2={M + w} y1={ly} y2={ly} stroke={LINHA} />}
            {l.celulas.map((c, i) => (
              <text key={i} {...pos(i)} y={ly + alt / 2 + 6} fontSize={16} fontWeight={l.total ? 800 : (c.peso ?? 600)} fill={c.cor ?? TINTA} style={{ fontVariantNumeric: 'tabular-nums' }}>{c.t}</text>
            ))}
          </g>
        );
      })}
    </g>
  );
}
const alturaTabela = (n: number, grupos: boolean, alt = ALT) => (grupos ? 80 : 50) + n * alt;

function Secao({ y, titulo, sub }: { y: number; titulo: string; sub?: ReactNode }) {
  return (
    <>
      <rect x={M} y={y - 22} width={5} height={26} rx={2.5} fill={LARANJA} />
      <text x={M + 18} y={y} fontSize={26} fontWeight={800} fill={TINTA}>{titulo}</text>
      {sub && <text x={W - M} y={y} textAnchor="end" fontSize={15} fontWeight={600} fill={APAGADO}>{sub}</text>}
    </>
  );
}

function CurvaAcumulada({ c, x, y, w, h, ano }: { c: Curva; x: number; y: number; w: number; h: number; ano: number }) {
  const max = Math.max(1, c.meta.at(-1) ?? 0, c.real.at(-1) ?? 0);
  const passo = [500, 1000, 2000, 5000, 10000, 20000, 50000, 100000].find((s) => max / s <= 5) ?? 200000;
  const topo = Math.ceil(max / passo) * passo;
  const x0 = x + 74;
  const x1 = x + w - 30;
  const y0 = y + h - 46;
  const y1 = y + 84;
  const n = c.meta.length;
  const px = (i: number) => x0 + ((x1 - x0) * i) / Math.max(1, n - 1);
  const py = (v: number) => y0 - ((y0 - y1) * v) / topo;
  const linha = (v: number[]) => v.map((p, i) => `${i ? 'L' : 'M'}${px(i).toFixed(1)} ${py(p).toFixed(1)}`).join('');
  const fim = c.real.length - 1;
  const atual = c.real[fim] ?? 0;
  const acima = atual >= (c.meta[fim] ?? 0);
  const inicioMes = MESES.map((_, m) => Math.round((Date.UTC(ano, m, 1) - Date.UTC(ano, 0, 1)) / 86400000));
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={14} fill="#ffffff" filter="url(#rde-sombra)" />
      <text x={x + 24} y={y + 34} fontSize={18} fontWeight={800} fill={TINTA}>{c.titulo}</text>
      <text x={x + 24} y={y + 56} fontSize={14} fontWeight={500} fill={APAGADO}>acumulado no ano, em {c.unidade === 'm' ? 'metros' : 'unidades'}</text>
      <line x1={x + w - 178} x2={x + w - 156} y1={y + 29} y2={y + 29} stroke={AZUL} strokeWidth={4} />
      <text x={x + w - 148} y={y + 34} fontSize={14} fontWeight={600} fill={APAGADO}>Real</text>
      <line x1={x + w - 98} x2={x + w - 76} y1={y + 29} y2={y + 29} stroke={APAGADO} strokeWidth={2.5} strokeDasharray="5 4" />
      <text x={x + w - 68} y={y + 34} fontSize={14} fontWeight={600} fill={APAGADO}>Meta</text>
      {Array.from({ length: Math.round(topo / passo) + 1 }, (_, k) => k * passo).map((v) => (
        <g key={v}>
          <line x1={x0} x2={x1} y1={py(v)} y2={py(v)} stroke={LINHA} />
          <text x={x0 - 10} y={py(v) + 5} textAnchor="end" fontSize={13} fontWeight={600} fill={APAGADO}>{num(v)}</text>
        </g>
      ))}
      {MESES.map((m, i) => (
        <text key={m} x={(px(inicioMes[i]) + px(inicioMes[i + 1] ?? n - 1)) / 2} y={y0 + 24} textAnchor="middle" fontSize={13} fontWeight={600} fill={APAGADO}>{m}</text>
      ))}
      {fim >= 0 && <path d={`${linha(c.real)}L${px(fim).toFixed(1)} ${y0}L${x0} ${y0}Z`} fill="url(#rde-area)" />}
      <path d={linha(c.meta)} fill="none" stroke={APAGADO} strokeWidth={2.5} strokeDasharray="5 4" />
      {fim >= 0 && (
        <>
          <path d={linha(c.real)} fill="none" stroke={AZUL} strokeWidth={4} strokeLinejoin="round" />
          <circle cx={px(fim)} cy={py(atual)} r={6} fill={AZUL} stroke="#ffffff" strokeWidth={2.5} />
          <text x={Math.max(x0 + 40, px(fim) - 10)} y={acima ? py(atual) - 13 : py(atual) + 52} textAnchor="end" fontSize={18} fontWeight={800} fill={AZUL} stroke="#ffffff" strokeWidth={4} paintOrder="stroke">{num(atual)}</text>
        </>
      )}
    </g>
  );
}

const CLASSIFICACAO: { nome: string; linhas: string[] }[] = [
  { nome: 'Trilho G1', linhas: ['Reemprego sem defeitos nem deformações, que atende aos parâmetros técnicos de desempenho e segurança em trechos de maior', 'solicitação. Recomendado para a linha principal dos corredores.'] },
  { nome: 'Trilho G2', linhas: ['Reemprego sem defeitos, com deformações e desgastes maiores que não comprometem o desempenho e a segurança em trechos', 'de menor solicitação. Recomendado para linhas desviadas e ramais.'] },
  { nome: 'Trilho G3', linhas: ['Reemprego com algum defeito ou deformação além dos limites de segurança. Não permitido em trechos com trens de carga,', 'produtos perigosos ou passageiros. Recomendado para trechos não operacionais ou com passagem apenas de veículos leves de', 'inspeção.'] },
  { nome: 'Trilho SC', linhas: ['Sucata: defeitos e deformações fora dos parâmetros de segurança. Destinado à área de receita alternativa.'] },
];

export function RelatorioRdeSvg({ r, id, geradoEm }: { r: Rde; id: string; geradoEm: string }) {
  const ano = Number(r.ate.slice(0, 4));
  const d1 = r.ate.slice(8) + '/' + r.ate.slice(5, 7);
  const mesAnterior = MESES[Number(r.ate.slice(5, 7)) - 2];
  const gap = (n: number | null): Celula => (n === null ? { t: '–', cor: ZERO } : { t: comSinal(n), cor: n < -0.5 ? VERMELHO : VERDE, peso: 800 });

  const linhasInd: LinhaTabela[] = r.indicadores.map((i) => ({
    celulas: [
      { t: `${i.area} (${i.unidade})`, peso: 800 },
      { t: num(i.realAc), peso: 800 },
      valor(i.planAc),
      gap(i.gapAc),
      valor(i.media),
      valor(i.metaAno),
      { t: num(i.ritmo), cor: i.metaAno === null ? undefined : i.ritmo >= i.metaAno - 0.5 ? VERDE : VERMELHO, peso: 800 },
      gap(i.gapAno),
      valor(i.d1),
      valor(i.m1),
    ],
  }));
  const linhasNovo: LinhaTabela[] = r.novo.map((l) => ({
    total: l.total,
    celulas: [
      { t: l.total ? `Total ${l.perfil}` : l.perfil, peso: 800 },
      texto(l.classificacao),
      texto(l.fabricante),
      valor(l.tls),
      l.total || !l.tls ? { t: '–', cor: ZERO } : valor(l.tlsM / l.tls),
      valor(l.tlsM),
      valor(l.lisas),
      valor(l.furos),
      valor(l.curta12),
      valor(l.menor12),
      { ...valor(l.curtos), peso: 800 },
    ],
  }));
  const linhasSap: LinhaTabela[] = r.contabil.map((l) => ({ celulas: [{ t: l.perfil, peso: 800 }, ...[...l.tls, ...l.barras].map((v, i) => ({ ...valor(v, 3), peso: i % 4 === 3 ? 800 : 500 }))] }));
  const linhasRee: LinhaTabela[] = [
    ...r.reemprego.linhas.map((l) => ({ celulas: [{ t: l.perfil, peso: 800 }, texto(l.classificacao), texto('Diversos'), valor(l.tls), l.tls ? valor(l.tlsM / l.tls) : { t: '–', cor: ZERO }, valor(l.tlsM), { ...valor(l.barras), peso: 800 }] })),
    { total: true, celulas: [{ t: 'Total' }, texto(''), texto(''), valor(r.reemprego.total.tls), { t: '–', cor: ZERO }, valor(r.reemprego.total.tlsM), valor(r.reemprego.total.barras)] },
  ];

  const altInd = 46;
  const y1 = 262;
  const yCurvas = y1 + 24 + alturaTabela(linhasInd.length, false, altInd) + 48;
  const hCurva = 340;
  const yNovo = yCurvas + hCurva + 66;
  const ySap = yNovo + 24 + alturaTabela(linhasNovo.length, true) + 66;
  const yRee = ySap + 24 + alturaTabela(linhasSap.length, true) + 66;
  const yCla = yRee + 24 + alturaTabela(linhasRee.length, true) + 66;
  const hCla = 24 + CLASSIFICACAO.reduce((a, c) => a + 14 + c.linhas.length * 23, 0);
  const H = yCla + 24 + hCla + 74;
  const lc = (W - 2 * M - 20) / 2;
  const yCl = CLASSIFICACAO.reduce<number[]>((a, c) => [...a, a.at(-1)! + 14 + c.linhas.length * 23], [yCla + 24 + 36]);

  return (
    <svg id={id} xmlns="http://www.w3.org/2000/svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} fontFamily={FONTE} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label={`RDE da Usina de Trilhos ZTP, posição de ${dataBR(r.ate)}`}>
      <defs>
        <style dangerouslySetInnerHTML={{ __html: CSS_FONTE_INTER_RELATORIO }} />
        <linearGradient id="rde-cabeca" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={ESCURO} />
          <stop offset="1" stopColor="#1c2732" />
        </linearGradient>
        <linearGradient id="rde-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={AZUL} stopOpacity={0.22} />
          <stop offset="1" stopColor={AZUL} stopOpacity={0.02} />
        </linearGradient>
        <filter id="rde-sombra" x="-5%" y="-10%" width="110%" height="130%">
          <feDropShadow dx="0" dy="3" stdDeviation="6" floodColor={ESCURO} floodOpacity={0.08} />
        </filter>
      </defs>
      <rect width={W} height={H} fill={FUNDO} />

      <rect width={W} height={208} fill="url(#rde-cabeca)" />
      {Array.from({ length: 26 }, (_, i) => (
        <rect key={i} x={690 + i * 22} y={116} width={9} height={66} rx={2} fill="#ffffff" opacity={0.05} />
      ))}
      <rect x={680} y={132} width={560} height={7} fill="#ffffff" opacity={0.09} />
      <rect x={680} y={159} width={560} height={7} fill="#ffffff" opacity={0.09} />
      <rect x={M} y={42} width={6} height={26} rx={3} fill={LARANJA} />
      <text x={78} y={62} fontSize={17} fontWeight={700} letterSpacing={3} fill="#f5b98d">USINA DE TRILHOS ZTP · TRIAGEM PAULISTA, BAURU</text>
      <text x={58} y={130} fontSize={54} fontWeight={900} fill="#ffffff">
        RDE <tspan fill={LARANJA}>{dataBR(r.ate)}</tspan>
      </text>
      <text x={M} y={172} fontSize={20} fontWeight={500} fill="#9aa6b4">Relatório diário de estoque, no fechamento do dia</text>

      <Secao y={y1} titulo={`Indicadores de produção ${ano}`} sub={`acumulado até ${d1}`} />
      <Tabela
        y={y1 + 24}
        alt={altInd}
        linhas={linhasInd}
        colunas={[
          { rotulo: ['Área'], larg: 190, esquerda: true },
          { rotulo: ['Real', 'acumulado'], larg: 112 },
          { rotulo: ['Plano', 'acumulado'], larg: 112 },
          { rotulo: ['GAP', 'acumulado'], larg: 108 },
          { rotulo: ['Média por', 'dia útil'], larg: 104 },
          { rotulo: ['Meta', 'do ano'], larg: 100 },
          { rotulo: ['Ritmo', 'do ano'], larg: 100 },
          { rotulo: ['GAP', 'do ano'], larg: 100 },
          { rotulo: ['Produção', `D-1 (${d1})`], larg: 118 },
          { rotulo: ['Produção', mesAnterior ? `M-1 (${mesAnterior})` : 'M-1'], larg: 112 },
        ]}
      />
      <text x={M} y={y1 + 24 + alturaTabela(linhasInd.length, false, altInd) + 26} fontSize={14} fontWeight={500} fill={APAGADO}>
        Ritmo do ano: projeção de fechamento pela média por dia útil. Envio de trilho: vagões e reemprego, sem meta definida.
      </text>

      {r.curvas.map((c, i) => (
        <CurvaAcumulada key={c.titulo} c={c} x={M + i * (lc + 20)} y={yCurvas} w={lc} h={hCurva} ano={ano} />
      ))}

      <Secao y={yNovo} titulo="Estoque de trilho novo" sub="em metros" />
      <Tabela
        y={yNovo + 24}
        linhas={linhasNovo}
        grupos={[{ rotulo: 'TRILHOS LONGOS SOLDADOS', de: 3, ate: 5 }, { rotulo: 'BARRAS CURTAS', de: 6, ate: 10 }]}
        colunas={[
          { rotulo: ['Perfil'], larg: 120, esquerda: true },
          { rotulo: ['Classificação'], larg: 150, esquerda: true },
          { rotulo: ['Fabricante'], larg: 126, esquerda: true },
          { rotulo: ['TLS', '(unidades)'], larg: 100 },
          { rotulo: ['Tamanho', 'do TLS'], larg: 92 },
          { rotulo: ['Total', 'de TLS'], larg: 92 },
          { rotulo: ['Barras', 'lisas'], larg: 92 },
          { rotulo: ['Barras', 'com furos'], larg: 98 },
          { rotulo: ['Barras', 'de 12 m'], larg: 88 },
          { rotulo: ['Menores', 'de 12 m'], larg: 88 },
          { rotulo: ['Total', 'curtas'], larg: 96 },
        ]}
      />

      <Secao y={ySap} titulo="Estoque contábil (SAP)" sub={r.contabilEm ? `em toneladas, posição de ${dataBR(r.contabilEm)}` : 'em toneladas, sem lançamento'} />
      <Tabela
        y={ySap + 24}
        linhas={linhasSap}
        grupos={[{ rotulo: 'TLS', de: 1, ate: 4 }, { rotulo: 'BARRAS CURTAS', de: 5, ate: 8 }]}
        colunas={[{ rotulo: ['Perfil'], larg: 124, esquerda: true }, ...['MP', 'MN', 'FIPS (FPSO)', 'Total', 'MP', 'MN', 'FIPS (FPSO)', 'Total'].map((t) => ({ rotulo: [t], larg: 125 }))]}
      />

      <Secao y={yRee} titulo="Estoque de trilho de reemprego" sub="em metros" />
      <Tabela
        y={yRee + 24}
        linhas={linhasRee}
        grupos={[{ rotulo: 'TRILHOS LONGOS SOLDADOS', de: 3, ate: 5 }, { rotulo: 'BARRAS CURTAS', de: 6, ate: 6 }]}
        colunas={[
          { rotulo: ['Perfil'], larg: 170, esquerda: true },
          { rotulo: ['Classificação'], larg: 190, esquerda: true },
          { rotulo: ['Fabricante'], larg: 160, esquerda: true },
          { rotulo: ['TLS', '(unidades)'], larg: 140 },
          { rotulo: ['Tamanho', 'do TLS'], larg: 140 },
          { rotulo: ['Total', 'de TLS'], larg: 140 },
          { rotulo: ['Barras', 'lisas'], larg: 180 },
        ]}
      />

      <Secao y={yCla} titulo="Classificação do reemprego" sub="procedimento MAN-VP-T-PRO-TR-0028" />
      <rect x={M} y={yCla + 24} width={W - 2 * M} height={hCla} rx={14} fill="#ffffff" filter="url(#rde-sombra)" />
      {CLASSIFICACAO.map((c, i) => (
        <g key={c.nome}>
          <text x={M + 24} y={yCl[i]} fontSize={16} fontWeight={800} fill={TINTA}>{c.nome}</text>
          {c.linhas.map((l, k) => (
            <text key={k} x={M + 124} y={yCl[i] + k * 23} fontSize={15.5} fontWeight={500} fill="#3b4654">{l}</text>
          ))}
        </g>
      ))}
      <text x={M} y={H - 32} fontSize={14} fontWeight={500} fill={APAGADO}>Emitido em {geradoEm} pelo Controle de Trilhos.</text>
    </svg>
  );
}

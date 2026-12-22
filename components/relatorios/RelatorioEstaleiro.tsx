import { GRUPOS_PERDA } from '@/lib/domain/estaleiroCausas';
import type { ColunaEstaleiro, LinhaCausa, RelatorioEstaleiro } from '@/lib/domain/relatorioEstaleiro';
import { CSS_FONTE_INTER_RELATORIO, FAMILIA_INTER_RELATORIO } from '@/components/relatorios/fonteInterRelatorio';
const W = 1240;
const FONTE = `${FAMILIA_INTER_RELATORIO}, Inter, 'Segoe UI', Arial, Helvetica, sans-serif`;
const ROXO = '#6d4fd1';
const ROXO_CLARO = '#a68cf2';
const TINTA = '#0f1720';
const APAGADO = '#5f6b7a';
const LINHA = '#e3e8ef';
const FUNDO = '#f3f5f8';
const ESCURO = '#0d1014';
const VERDE = '#2e9e5b';
const VERMELHO = '#d9644a';

const pct = (f: number, casas = 0) => (f > 0 && f < 0.005 ? '<1%' : `${(f * 100 + 1e-9).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`);
const num = (n: number, casas = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

function Secao({ y, titulo, sub }: { y: number; titulo: string; sub?: string }) {
  return (
    <>
      <text x={60} y={sub ? y : y + 20} fontSize={30} fontWeight={800} fill={TINTA}>{titulo}</text>
      {sub && <text x={60} y={y + 28} fontSize={16} fontWeight={500} fill={APAGADO}>{sub}</text>}
    </>
  );
}

function Cartao({ x, y, w, h, escuro }: { x: number; y: number; w: number; h: number; escuro?: boolean }) {
  return <rect x={x} y={y} width={w} height={h} rx={16} fill={escuro ? '#141a21' : '#ffffff'} filter="url(#es-sombra)" />;
}

/** Quebra um texto em linhas de até `max` caracteres, sem cortar palavra. */
function quebrar(texto: string, max: number): string[] {
  const linhas: string[] = [];
  let atual = '';
  for (const p of texto.split(' ')) {
    if ((atual + ' ' + p).trim().length > max) {
      linhas.push(atual.trim());
      atual = p;
    } else atual += ' ' + p;
  }
  if (atual.trim()) linhas.push(atual.trim());
  return linhas;
}


/** "1.322 acima da meta acumulada (6.053)", em verde ou vermelho. */
function Saldo({ v, nome, ate }: { v: number; nome: string; ate: number }) {
  const n = Math.round(v);
  return (
    <>
      <tspan fontWeight={900} fill={n >= 0 ? VERDE : VERMELHO}>{num(Math.abs(n))}</tspan>
      {` ${n >= 0 ? 'acima' : 'abaixo'} ${nome} (${num(Math.round(ate))})`}
    </>
  );
}

/** Passo "redondo" da escala, para caber de 4 a 8 linhas. */
function passoDaEscala(max: number): number {
  const base = 10 ** Math.floor(Math.log10(Math.max(1, max / 5)));
  return [1, 2, 5, 10].map((k) => k * base).find((p) => max / p <= 8) ?? 10 * base;
}
const escala = (max: number) => {
  const p = passoDaEscala(max);
  return Array.from({ length: Math.floor(max / p) + 1 }, (_, i) => i * p);
};

/** Relatório gerencial do estaleiro: um SVG só, igual na tela e no PNG. As contas vêm de lib/domain/relatorioEstaleiro.ts. */
export function RelatorioEstaleiroSvg({ r, geradoEm, id = 'relatorio-estaleiro' }: { r: RelatorioEstaleiro; geradoEm: string; id?: string }) {
  const d = r.dias, mt = r.manutencao, X0 = 100, X1 = W - 100, N = r.colunas.length, mensal = r.mes !== null;
  const div = (a: number, b: number) => (b ? a / b : 0);
  const cw = (W - 180) / 4;
  const cartoes = [
    ['SOLDAS REALIZADAS', num(r.soldas), 'und', `${pct(div(r.soldas, r.metaTotal))} da meta ${mensal ? 'do mês' : 'anual'} de ${num(Math.round(r.metaTotal))}`, TINTA],
    ['ATENDIMENTO À META', pct(div(r.soldas, r.metaAte)), '', `meta acumulada: ${num(Math.round(r.metaAte))} soldas`, r.soldas >= r.metaAte - 0.5 ? VERDE : VERMELHO],
    ['PRODUTIVIDADE MÉDIA', num(div(r.soldas, r.diasComProducao), 1), 'und/dia', `em ${num(r.diasComProducao)} dias com produção`, TINTA],
    ['ÍNDICE DE CORTES', pct(div(r.cortes, r.soldas), 1), '', `${num(r.cortes)} cortes no período`, TINTA],
  ];
  const lr = quebrar(r.resumo, 116), yRes = 452, hRes = 66 + lr.length * 26;
  // mês a mês
  const y0 = yRes + hRes + 60, gx0 = 150, passo = (W - 250) / N, base = y0 + 428, topo = y0 + 128, maxM = Math.max(1, ...r.colunas.map((m) => Math.max(m.soldas ?? 0, m.desafio, m.meta))), al = (v: number) => ((base - topo) * v) / maxM, larg = mensal ? 20 : 46, xm = (i: number) => gx0 + passo * i + passo / 2;
  const yI = y0 + 580;
  const ind = [
    ['Dias acima do desafio', num(d.acimaDoDesafio), `de ${num(d.escala)}`, `${pct(div(d.acimaDoDesafio, d.escala))} dos dias de trabalho`],
    ['Maior produção diária', num(r.melhorDia?.soldas ?? 0), 'soldas', r.melhorDia ? `em ${r.melhorDia.data.slice(8)}/${r.melhorDia.data.slice(5, 7)}/${r.melhorDia.data.slice(0, 4)}` : 'sem produção no período'],
    ['Dias sem produção', num(d.semProducao), `de ${num(d.escala)}`, `${pct(div(d.semProducao, d.escala))} dos dias de trabalho`],
    mensal
      ? ['Dias com meta atingida', num(d.naMeta), `de ${num(d.escala)}`, `${pct(div(d.naMeta, d.escala))} dos dias de trabalho`]
      : ['Meses com meta atingida', num(r.colunasNaMeta), `de ${num(r.colunasTotal)}`, r.melhorColuna ? `maior produção: ${r.melhorColuna.rotulo} (${num(r.melhorColuna.soldas)} soldas)` : ''],
  ];
  // disponibilidade
  const y1 = yI + 260, yO = y1 + 296, yR = yO + (r.causas.length ? 266 : 60), AL = 46, yT = yR + r.causas.length * AL + 44, hD = yT - 28 - (y1 + 60), maxF = Math.max(1, ...r.causas.map((l) => l.falta));
  const partes = [['em produção regular', d.regular, ROXO], ['em atividades programadas', d.programadas, '#b3bcc7'], ['com perda de produção', d.perdas, VERMELHO]] as [string, number, string][];
  // manutenção e acumulado
  const yM = y1 + 60 + hD + 50, hM = mensal ? 180 : 506, yA = yM + 60 + hM + 50, hA = 470;
  const somaAte = (f: (c: ColunaEstaleiro) => number) => r.colunas.reduce<number[]>((a, c) => (c.soldas === null ? a : [...a, (a.at(-1) ?? 0) + f(c)]), []);
  const acS = somaAte((c) => c.soldas ?? 0), acM = somaAte((c) => c.meta), acD = somaAte((c) => c.desafio);
  const maxA = Math.max(1, ...acS, ...acM, ...acD), ax0 = 150, ax1 = W - 110, ab = yA + 50 + hA - 70, at = yA + 170, ay = (v: number) => ab - ((ab - at) * v) / maxA, ax = (i: number) => ax0 + ((ax1 - ax0) * i) / N, linhaA = (v: number[]) => `M ${ax(0)} ${ay(0)} ${v.map((q, i) => `L ${ax(i + 1)} ${ay(q)}`).join(' ')}`;
  const yN = yA + 50 + hA + 40, notas = [...r.notas, `Emitido em ${geradoEm}.`].flatMap((n) => quebrar(n, 150)), H = yN + notas.length * 22 + 50;
  const maxManut = Math.max(1, ...r.colunas.map((c) => c.programada + c.corretiva));
  const C1 = 748, C2 = 852, C3 = 940;
  const L = r.linha, outros = L.parados - L.schlatter;
  const origem = !L.parados ? '' : !outros ? ` Nos outros ${num(L.parados)}, a causa foi a Schlatter.` : !L.schlatter ? ` Nos outros ${num(L.parados)}, a causa foi o restante da linha.` : ` Nos outros ${num(L.parados)}, a causa foi a Schlatter em ${num(L.schlatter)} e o restante da linha em ${num(outros)}.`;
  const fraseLinha = `A linha operou sem perda por falha de máquina em ${num(L.previstos - L.parados)} dos ${num(L.previstos)} dias previstos (${pct(L.disponibilidade, 1)}).${origem}`;
  let bx = X0, ox = X0, lx = X0;
  return (
    <svg id={id} xmlns="http://www.w3.org/2000/svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} fontFamily={FONTE} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <defs>
        <style dangerouslySetInnerHTML={{ __html: CSS_FONTE_INTER_RELATORIO }} />
        <linearGradient id="es-cabeca" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={ESCURO} />
          <stop offset="1" stopColor="#211c33" />
        </linearGradient>
        <linearGradient id="es-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={ROXO} stopOpacity={0.24} />
          <stop offset="1" stopColor={ROXO} stopOpacity={0.02} />
        </linearGradient>
        <filter id="es-sombra" x="-10%" y="-10%" width="120%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="6" floodColor={ESCURO} floodOpacity={0.08} />
        </filter>
      </defs>

      <rect width={W} height={H} fill={FUNDO} />

      {/* Cabeçalho */}
      <rect width={W} height={250} fill="url(#es-cabeca)" />
      {Array.from({ length: 26 }, (_, i) => (
        <rect key={i} x={690 + i * 22} y={150} width={9} height={66} rx={2} fill="#ffffff" opacity={0.05} />
      ))}
      <rect x={680} y={166} width={560} height={7} fill="#ffffff" opacity={0.09} />
      <rect x={680} y={193} width={560} height={7} fill="#ffffff" opacity={0.09} />
      <rect x={60} y={62} width={6} height={26} rx={3} fill={ROXO_CLARO} />
      <text x={78} y={82} fontSize={17} fontWeight={700} letterSpacing={3} fill="#c9b9f7">USINA DE TRILHOS ZTP · CONTROLE DE TRILHOS</text>
      <text x={58} y={160} fontSize={mensal ? 54 : 64} fontWeight={900} fill="#ffffff">
        Estaleiro de Soldas <tspan fill={ROXO_CLARO}>{r.titulo}</tspan>
      </text>
      <text x={60} y={205} fontSize={22} fontWeight={500} fill="#9aa6b4">{r.periodo}</text>


      {cartoes.map(([a, v, u, ap, cor], i) => { const x = 60 + i * (cw + 20); return (<g key={a}><Cartao x={x} y={280} w={cw} h={150} /><rect x={x} y={302} width={4} height={22} rx={2} fill={ROXO_CLARO} /><text x={x + 22} y={320} fontSize={14} fontWeight={700} letterSpacing={1.4} fill={APAGADO}>{a}</text><text x={x + 22} y={380} fontSize={54} fontWeight={900} fill={cor}>{v}{u && <tspan fontSize={22} fontWeight={600} fill={APAGADO} dx={8}>{u}</tspan>}</text><text x={x + 22} y={412} fontSize={15.5} fontWeight={500} fill={APAGADO}>{ap}</text></g>); })}

      <Cartao x={60} y={yRes} w={W - 120} h={hRes} escuro />
      <rect x={60} y={yRes} width={6} height={hRes} rx={3} fill={ROXO_CLARO} />
      <text x={92} y={yRes + 36} fontSize={14} fontWeight={800} letterSpacing={2} fill={ROXO_CLARO}>SÍNTESE DO PERÍODO</text>
      {lr.map((l, i) => <text key={i} x={92} y={yRes + 72 + i * 26} fontSize={18} fontWeight={500} fill="#dbe2ea">{l}</text>)}

      <Secao y={y0} titulo={mensal ? 'Soldas por dia × meta' : 'Soldas por mês × meta'} />
      <text x={60} y={y0 + 44} fontSize={14} fontWeight={500} fill={APAGADO}>{r.notaGrafico}</text>
      <rect x={W - 420} y={y0 - 1} width={16} height={16} rx={4} fill={ROXO} /><text x={W - 396} y={y0 + 12} fontSize={16} fontWeight={600} fill={APAGADO}>Soldas</text>
      <line x1={W - 316} x2={W - 296} y1={y0 + 7} y2={y0 + 7} stroke={TINTA} strokeWidth={3} /><text x={W - 288} y={y0 + 12} fontSize={16} fontWeight={600} fill={APAGADO}>Meta</text>
      <line x1={W - 216} x2={W - 196} y1={y0 + 7} y2={y0 + 7} stroke={VERDE} strokeWidth={3} strokeDasharray="3 3" /><text x={W - 188} y={y0 + 12} fontSize={16} fontWeight={600} fill={APAGADO}>Desafio</text>
      <Cartao x={60} y={y0 + 66} w={W - 120} h={462} />
      {escala(maxM).map((v) => <g key={v}><line x1={gx0 - 20} x2={W - 80} y1={base - al(v)} y2={base - al(v)} stroke={LINHA} strokeWidth={1.5} /><text x={gx0 - 30} y={base - al(v) + 5} textAnchor="end" fontSize={13} fontWeight={600} fill={APAGADO}>{num(v)}</text></g>)}
      {r.colunas.map((m, i) => {
        const v = m.soldas ?? 0, ok = v >= m.meta - 1e-6, x = xm(i), l = larg / 2 + (mensal ? 4 : 8);
        return (
          <g key={i}>
            {v > 0 && <rect x={x - larg / 2} y={base - al(v)} width={larg} height={al(v)} rx={mensal ? 4 : 6} fill={ok ? ROXO : ROXO_CLARO} />}
            {m.meta > 0 && <line x1={x - l} x2={x + l} y1={base - al(m.meta)} y2={base - al(m.meta)} stroke={TINTA} strokeWidth={3} />}
            {m.desafio > 0 && <line x1={x - l} x2={x + l} y1={base - al(m.desafio)} y2={base - al(m.desafio)} stroke={VERDE} strokeWidth={3} strokeDasharray="3 3" />}
            {m.soldas !== null && (v > 0 || m.meta > 0) && <text x={x} y={base - Math.max(al(v), al(m.desafio), al(m.meta)) - 12} textAnchor="middle" fontSize={mensal ? 13 : 15} fontWeight={800} fill={TINTA}>{num(v)}</text>}
            <text x={x} y={base + 28} textAnchor="middle" fontSize={mensal ? 13 : 15} fontWeight={600} fill={APAGADO}>{m.rotulo}</text>
            {!mensal && m.meta > 0 && <text x={x} y={base + 50} textAnchor="middle" fontSize={14} fontWeight={800} fill={ok ? VERDE : VERMELHO}>{pct(v / m.meta)}</text>}
            {m.motivo && <text x={x} y={base + 72} textAnchor="middle" fontSize={13} fontWeight={700} fill={APAGADO}>{m.motivo}</text>}
          </g>
        );
      })}

      <Secao y={yI} titulo="Indicadores de produtividade" />
      {ind.map(([a, v, u, ap], i) => { const x = 60 + i * (cw + 20); return (<g key={a}><Cartao x={x} y={yI + 50} w={cw} h={150} /><rect x={x} y={yI + 72} width={4} height={22} rx={2} fill={ROXO} /><text x={x + 22} y={yI + 89} fontSize={15} fontWeight={800} fill={TINTA}>{a}</text><text x={x + 22} y={yI + 146} fontSize={44} fontWeight={900} fill={TINTA}>{v}<tspan fontSize={17} fontWeight={600} fill={APAGADO} dx={6}>{u}</tspan></text><text x={x + 22} y={yI + 178} fontSize={14} fontWeight={600} fill={APAGADO}>{ap}</text></g>); })}

      <Secao y={y1} titulo="Disponibilidade operacional" />
      <Cartao x={60} y={y1 + 60} w={W - 120} h={hD} />
      <text x={X0} y={y1 + 104} fontSize={18} fontWeight={800} fill={TINTA}>Distribuição dos dias de trabalho</text>
      <text x={X1} y={y1 + 104} textAnchor="end" fontSize={14} fontWeight={600} fill={APAGADO}>{`${num(d.escala)} dias de trabalho na escala do estaleiro`}</text>
      {partes.map(([a, n, cor], k) => { const w = (X1 - X0) * div(n, d.escala), x = bx, tx = X0 + (k * (X1 - X0)) / 3; bx += w; return (<g key={a}><rect x={x} y={y1 + 122} width={Math.max(0, w - 4)} height={16} rx={8} fill={cor} /><rect x={tx} y={y1 + 160} width={4} height={62} rx={2} fill={cor} /><text x={tx + 18} y={y1 + 194} fontSize={34} fontWeight={900} fill={TINTA}>{pct(div(n, d.escala))}</text><text x={tx + 18} y={y1 + 218} fontSize={15} fontWeight={700} fill={TINTA}>{a}</text><text x={tx + 18} y={y1 + 238} fontSize={13} fontWeight={500} fill={APAGADO}>{k === 0 ? `${num(n)} dias, sendo ${num(d.naMeta)} com meta atingida` : k === 1 ? `${num(n)} dias de manutenção, treinamentos e eventos` : `${num(n)} dias`}</text></g>); })}
      <line x1={X0} x2={X1} y1={y1 + 266} y2={y1 + 266} stroke={LINHA} strokeWidth={1.5} />

      <text x={X0} y={yO + 22} fontSize={18} fontWeight={800} fill={TINTA}>Origem das perdas de produção</text>
      <text x={X1} y={yO + 22} textAnchor="end" fontSize={14} fontWeight={700} fill={APAGADO}>{`Disponibilidade da linha ${pct(r.linha.disponibilidade, 1)}`}</text>
      {r.causas.length === 0 && <text x={X0} y={yO + 60} fontSize={16} fontWeight={600} fill={APAGADO}>Nenhum dia do período teve perda de produção.</text>}
      {r.causas.length > 0 && (<>
      {r.grupos.map(({ grupo: g, falta: f }) => { const G = GRUPOS_PERDA[g], w = (X1 - X0) * div(f, r.falta), x = ox; ox += w; const tx = `${G.rotulo} ${pct(div(f, r.falta))}`, lg = lx; lx += 20 + tx.length * 8.4 + 26; return (<g key={g}><rect x={x} y={yO + 40} width={Math.max(3, w - 4)} height={16} rx={Math.min(8, w / 2)} fill={G.cor} /><rect x={lg} y={yO + 72} width={12} height={12} rx={3} fill={G.cor} /><text x={lg + 20} y={yO + 83} fontSize={15} fontWeight={800} fill={G.tinta}>{tx}</text></g>); })}
      <text x={X0} y={yO + 112} fontSize={13} fontWeight={500} fill={APAGADO}>{`Nos ${num(d.perdas)} dias com perda, deixaram de ser produzidas ${num(r.falta)} soldas em relação à meta. Os percentuais indicam a participação de cada origem.`}</text>
      <text x={X0} y={yO + 132} fontSize={13} fontWeight={500} fill={APAGADO}>{fraseLinha}</text>
      <line x1={X0} x2={X1} y1={yO + 158} y2={yO + 158} stroke={LINHA} strokeWidth={1.5} />

      <text x={X0} y={yR - 72} fontSize={18} fontWeight={800} fill={TINTA}>Principais causas de perda de produção</text>
      <rect x={C1 - 54} y={yR - 46} width={X1 - C1 + 54} height={28} rx={8} fill="#f3f5f8" />
      {([[C1, 'Sem produção'], [C2, 'Abaixo da meta'], [C3 + 10, 'Dias']] as [number, string][]).map(([x, a]) => <text key={a} x={x} y={yR - 27} textAnchor="middle" fontSize={12} fontWeight={800} fill={APAGADO}>{a}</text>)}
      <text x={X1 - 12} y={yR - 27} textAnchor="end" fontSize={12} fontWeight={800} fill={APAGADO}>Déficit de soldas</text>
      {r.causas.map((l: LinhaCausa, i: number) => { const y = yR + i * AL, cor = GRUPOS_PERDA[l.grupo].cor; return (<g key={l.codigo}><line x1={X0} x2={X1} y1={y - 8} y2={y - 8} stroke={LINHA} strokeWidth={1.3} /><text x={X0} y={y + 20} fontSize={16} fontWeight={700} fill={TINTA}>{l.rotulo}</text><rect x={400} y={y + 6} width={260} height={16} rx={5} fill="#f1f4f7" /><rect x={400} y={y + 6} width={Math.max(6, (260 * l.falta) / maxF)} height={16} rx={5} fill={cor} /><text x={C1} y={y + 20} textAnchor="middle" fontSize={15} fontWeight={600} fill={APAGADO}>{l.semProducao || '—'}</text><text x={C2} y={y + 20} textAnchor="middle" fontSize={15} fontWeight={600} fill={APAGADO}>{l.abaixo || '—'}</text><text x={C3 + 10} y={y + 20} textAnchor="middle" fontSize={16} fontWeight={800} fill={TINTA}>{l.dias}</text><text x={X1 - 12} y={y + 20} textAnchor="end" fontSize={18} fontWeight={900} fill={GRUPOS_PERDA[l.grupo].tinta}>{num(l.falta)}</text></g>); })}
      <line x1={X0} x2={X1} y1={yR + r.causas.length * AL - 8} y2={yR + r.causas.length * AL - 8} stroke={LINHA} strokeWidth={1.3} />
      </>)}


      <Secao y={yM} titulo="Manutenção dos equipamentos" />
      <Cartao x={60} y={yM + 60} w={W - 120} h={hM} />
      {([['Manutenção programada', mt.semanal + mt.parada, '#8a96a6', `${num(mt.semanal)} ${mt.semanal === 1 ? 'dia' : 'dias'} de manutenção semanal da Schlatter`, mt.parada ? `${num(mt.parada)} ${mt.parada === 1 ? 'dia' : 'dias'} de parada programada para manutenção` : ''], ['Manutenção corretiva', mt.corretiva, VERMELHO, 'Schlatter, escovadora, rolos, pórticos, boleteira e patim', mt.corretiva ? `Em ${num(mt.corretivaNaMeta)} desses dias, a meta de produção foi atingida` : 'Nenhum registro no período']] as [string, number, string, string, string][]).map(([a, v, cor, l1, l2], k) => { const x = X0 + k * 530; return (<g key={a}><rect x={x} y={yM + 92} width={5} height={122} rx={2.5} fill={cor} /><text x={x + 22} y={yM + 110} fontSize={18} fontWeight={800} fill={TINTA}>{a}</text><text x={x + 22} y={yM + 160} fontSize={42} fontWeight={900} fill={TINTA}>{num(v)}<tspan fontSize={18} fontWeight={600} fill={APAGADO} dx={8}>dias</tspan></text><text x={x + 22} y={yM + 188} fontSize={14} fontWeight={600} fill={APAGADO}>{l1}</text><text x={x + 22} y={yM + 210} fontSize={14} fontWeight={600} fill={APAGADO}>{l2}</text></g>); })}
      {!mensal && (<>
      <line x1={X0} x2={X1} y1={yM + 240} y2={yM + 240} stroke={LINHA} strokeWidth={1.5} />
      <text x={X0} y={yM + 276} fontSize={18} fontWeight={800} fill={TINTA}>Dias com manutenção em cada mês</text>
      <rect x={W - 330} y={yM + 264} width={14} height={14} rx={3} fill="#b3bcc7" /><text x={W - 310} y={yM + 276} fontSize={14} fontWeight={600} fill={APAGADO}>Programada</text><rect x={W - 204} y={yM + 264} width={14} height={14} rx={3} fill={VERMELHO} /><text x={W - 184} y={yM + 276} fontSize={14} fontWeight={600} fill={APAGADO}>Corretiva</text>
      {r.colunas.map(({ rotulo, programada: p, corretiva: c }, i) => { const B = yM + 520, f = Math.min(17, 204 / maxManut), x = xm(i); return (<g key={i}>{p > 0 && <><rect x={x - 20} y={B - p * f} width={40} height={p * f - 1} rx={4} fill="#b3bcc7" /><text x={x} y={B - (p * f) / 2 + 4.5} textAnchor="middle" fontSize={13} fontWeight={800} fill={TINTA}>{p}</text></>}{c > 0 && <><rect x={x - 20} y={B - (p + c) * f} width={40} height={c * f - 2} rx={4} fill={VERMELHO} /><text x={x} y={B - p * f - (c * f) / 2 + 3.5} textAnchor="middle" fontSize={13} fontWeight={800} fill="#fff">{c}</text></>}<text x={x} y={B + 24} textAnchor="middle" fontSize={15} fontWeight={600} fill={APAGADO}>{rotulo}</text></g>); })}
      <line x1={gx0 - 10} x2={W - 90} y1={yM + 520} y2={yM + 520} stroke={LINHA} strokeWidth={1.5} />
      </>)}

      <Secao y={yA} titulo="Evolução acumulada × meta" />
      {([['Realizado', ROXO, undefined, W - 420], ['Meta', TINTA, '6 5', W - 290], ['Desafio', VERDE, '2 5', W - 196]] as [string, string, string | undefined, number][]).map(([a, cor, da, x]) => <g key={a}><line x1={x} x2={x + 20} y1={yA + 7} y2={yA + 7} stroke={cor} strokeWidth={3.5} strokeDasharray={da} /><text x={x + 28} y={yA + 12} fontSize={16} fontWeight={600} fill={APAGADO}>{a}</text></g>)}
      <Cartao x={60} y={yA + 50} w={W - 120} h={hA} />
      <text x={X0} y={yA + 96} fontSize={17} fontWeight={600} fill={APAGADO}>{'Volume acumulado de '}<tspan fontWeight={900} fill={TINTA}>{`${num(r.soldas)} soldas`}</tspan>{', '}<Saldo v={r.soldas - r.metaAte} nome="da meta acumulada" ate={r.metaAte} />{' e '}<Saldo v={r.soldas - r.desafioAte} nome="do desafio acumulado" ate={r.desafioAte} />.</text>
      {escala(maxA).map((k) => <g key={k}><line x1={ax0 - 20} x2={ax1 + 20} y1={ay(k)} y2={ay(k)} stroke={LINHA} strokeWidth={1.5} /><text x={ax0 - 30} y={ay(k) + 5} textAnchor="end" fontSize={13} fontWeight={600} fill={APAGADO}>{num(k)}</text></g>)}
      <path d={`${linhaA(acS)} L ${ax(acS.length)} ${ay(0)} Z`} fill="url(#es-area)" />
      <path d={linhaA(acD)} fill="none" stroke={VERDE} strokeWidth={3} strokeDasharray="2 5" /><path d={linhaA(acM)} fill="none" stroke={TINTA} strokeWidth={3} strokeDasharray="6 5" /><path d={linhaA(acS)} fill="none" stroke={ROXO} strokeWidth={4} strokeLinejoin="round" />
      {acS.map((v, i) => (
        <g key={i}>
          <circle cx={ax(i + 1)} cy={ay(v)} r={mensal ? 3 : 5} fill="#fff" stroke={ROXO} strokeWidth={mensal ? 2 : 3} />
          {(!mensal || i === acS.length - 1 || (i + 1) % 5 === 0) && <text x={ax(i + 1) - (!mensal && i > 5 ? 8 : 0)} y={ay(v) - 14} textAnchor="middle" fontSize={13.5} fontWeight={800} fill={TINTA}>{num(v)}</text>}
        </g>
      ))}
      {r.colunas.map((c, i) => <text key={i} x={ax(i + 1)} y={ab + 30} textAnchor="middle" fontSize={mensal ? 13 : 15} fontWeight={600} fill={APAGADO}>{c.rotulo}</text>)}
      {notas.map((n, i) => <text key={i} x={60} y={yN + i * 22} fontSize={14} fontWeight={500} fill={APAGADO}>{n}</text>)}
    </svg>
  );
}

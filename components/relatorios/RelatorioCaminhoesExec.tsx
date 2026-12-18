import { CSS_FONTE_INTER_RELATORIO, FAMILIA_INTER_RELATORIO } from '@/components/relatorios/fonteInterRelatorio';

/**
 * Relatório gerencial dos caminhões de solda, no mesmo visual da geração e dos trilheiros
 * (cabeçalho grafite, cartões, seções em cartões brancos). Um SVG só, igual na tela e no PNG.
 */

export interface CaminhaoExec {
  codigo: string;
  nome: string;
  cor: string;
  aprovadas: number;
  reprovadas: number;
  diasComSolda: number;
  mediaDia: number;
  aprovacao: number | null;
  porMes: number[];
  melhorMes: string | null;
  diasOperacionais: number;
  diasInterna: number;
  disponibilidade: number | null;
  diasFora: number;
  semRegistro: number;
}

export interface LinhaMotivoCaminhao {
  codigo: string;
  rotulo: string;
  grupo?: string;
  dias: number;
  porCaminhao: number[];
  fracao: number;
}

export interface RelatorioCaminhoesExec {
  periodo: { inicio: string; fim: string; rotulo: string };
  meta: { total: number; ate: number; meses: number[] };
  totais: { aprovadas: number; reprovadas: number; diasComSolda: number; mediaDia: number; aprovacao: number; doAno: number; doAte: number; melhorMes: string; melhorMesSoldas: number };
  caminhoes: CaminhaoExec[];
  fora: CaminhaoExec[];
  meses: { rotulo: string; meta: number; metaCheia: number; porCaminhao: { codigo: string; soldas: number; cor: string }[]; total: number }[];
  disp: {
    producao: number;
    programadas: number;
    perdas: number;
    diasTotal: number;
    semRegistro: number;
    fmt: number;
    interna: number;
    externa: number;
    disponibilidade: number;
    linhasPerda: LinhaMotivoCaminhao[];
    linhasAtividade: LinhaMotivoCaminhao[];
  };
  /** Trecho fora da meta desenhado no gráfico mensal (ex.: CW02 em FMT). Mês com fração (3.8 = fim de março). */
  faixaFora?: { de: number; ate: number; rotulo: string };
  notas: string[];
}

const W = 1240;
const FONTE = `${FAMILIA_INTER_RELATORIO}, Inter, 'Segoe UI', Arial, Helvetica, sans-serif`;
const AZUL = '#2d74c7';
const LARANJA_CLARO = '#f39a5b';
const TINTA = '#0f1720';
const APAGADO = '#5f6b7a';
const LINHA = '#e3e8ef';
const FUNDO = '#f3f5f8';
const ESCURO = '#0d1014';
const VERDE = '#2e9e5b';
const VERMELHO = '#d9644a';

export const GRUPOS_PERDA_CAMINHAO = [
  { codigo: 'CIRCULACAO', rotulo: 'Liberação da via', cor: '#e0a32e', interna: false },
  { codigo: 'EQUIPAMENTO', rotulo: 'Equipamento', cor: '#d9644a', interna: true },
  { codigo: 'CLIMA', rotulo: 'Condições climáticas', cor: '#5b6ee1', interna: false },
  { codigo: 'TERCEIROS', rotulo: 'Terceiros', cor: '#22a38a', interna: false },
];
const grupo = (c?: string) => GRUPOS_PERDA_CAMINHAO.find((g) => g.codigo === c) ?? GRUPOS_PERDA_CAMINHAO[0];

const pct = (f: number, casas = 0) => (f > 0 && f < 0.005 ? '<1%' : `${(f * 100).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`);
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
  return <rect x={x} y={y} width={w} height={h} rx={16} fill={escuro ? '#141a21' : '#ffffff'} filter="url(#cw-sombra)" />;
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

export function RelatorioCaminhoesExecSvg({ r, id, geradoEm, resumo }: { r: RelatorioCaminhoesExec; id: string; geradoEm: string; resumo: string }) {
  const t = r.totais;
  const cartoes = [
    { rotulo: 'SOLDAS APROVADAS', valor: num(t.aprovadas), unidade: 'und', apoio: `${pct(t.doAno)} da meta anual de ${num(r.meta.total)}`, cor: TINTA },
    { rotulo: 'ATENDIMENTO À META', valor: pct(t.doAte), unidade: '', apoio: `meta acumulada de ${num(r.meta.ate)} soldas`, cor: t.doAte >= 1 ? VERDE : t.doAte < 0.8 ? VERMELHO : TINTA },
    { rotulo: 'PRODUTIVIDADE MÉDIA', valor: num(t.mediaDia, 1), unidade: 'und/dia', apoio: `em ${num(t.diasComSolda)} dias trabalhados`, cor: TINTA },
    { rotulo: 'ÍNDICE DE APROVAÇÃO', valor: pct(t.aprovacao, 1), unidade: '', apoio: `${num(t.reprovadas)} soldas reprovadas (cortes)`, cor: t.aprovacao >= 0.95 ? VERDE : TINTA },
  ];
  const cw = (W - 120 - 3 * 20) / 4;

  // Frase de resumo.
  const linhasResumo = quebrar(resumo, 118);
  const yRes = 452;
  const hRes = 66 + linhasResumo.length * 26;

  // Mês a mês: barras empilhadas por caminhão e a meta do mês como traço.
  const y0 = yRes + hRes + 60;
  const gx0 = 150;
  const gx1 = W - 100;
  const gyBase = y0 + 420;
  const gyTopo = y0 + 150;
  const maxMes = Math.max(1, ...r.meses.map((m) => Math.max(m.total, m.metaCheia)));
  const escala = (v: number) => ((gyBase - gyTopo) * v) / maxMes;
  const passo = (gx1 - gx0) / 12;
  const larg = Math.min(56, passo * 0.56);
  const passoGrade = [10, 20, 25, 50, 100].find((s) => maxMes / s <= 5) ?? 200;
  const grade = Array.from({ length: Math.floor(maxMes / passoGrade) + 1 }, (_, k) => k * passoGrade);
  const xMes = (m: number) => gx0 + passo * m; // m em meses corridos a partir de jan (0 = começo de jan)

  // Por caminhão.
  const y1 = y0 + 540;
  const todos = [...r.caminhoes, ...r.fora];
  const ew = (W - 120 - (todos.length - 1) * 20) / todos.length;
  const eh = 300;
  const y2 = y1 + 60 + eh + 50;

  // Disponibilidade.
  const yP = y2;
  const d = r.disp;
  const linhasP = d.linhasPerda;
  const ativ = d.linhasAtividade;
  const yOrig = yP + 60 + 236;
  const yRank = yOrig + 250;
  const altLinha = 44;
  const yAtivTit = yRank + linhasP.length * altLinha + 44;
  const hP = yAtivTit + 30 + Math.ceil(ativ.length / 3) * 150 + 10 - (yP + 60);
  const maxP = Math.max(1, ...linhasP.map((l) => l.dias));
  const COLS = r.caminhoes.map((_, k) => 800 + k * 100);

  // Acumulado no ano.
  const yA = yP + 60 + hP + 50;
  const hA = 480;
  const acReal = r.meses.reduce<number[]>((a, m) => [...a, (a.at(-1) ?? 0) + m.total], []);
  const acMeta = r.meses.reduce<number[]>((a, m) => [...a, (a.at(-1) ?? 0) + m.meta], []);
  const maxA = Math.max(1, r.meta.total, ...acReal);
  const passoA = [50, 100, 200].find((s) => maxA / s <= 6) ?? 500;
  const gradeA = Array.from({ length: Math.floor(maxA / passoA) + 1 }, (_, k) => k * passoA);
  const ax0 = 150;
  const ax1 = W - 110;
  const ayBase = yA + 50 + hA - 70;
  const ayTopo = yA + 50 + 130;
  const ay = (v: number) => ayBase - ((ayBase - ayTopo) * v) / maxA;
  const axp = (i: number) => ax0 + ((ax1 - ax0) * i) / 12;
  const maxBarraMes = Math.max(1, ...r.meses.map((m) => m.total));
  const ayMes = (v: number) => ayBase - ((ayBase - ayTopo) * 0.4 * v) / maxBarraMes;
  const largBarra = Math.min(44, ((ax1 - ax0) / 12) * 0.5);

  const yN = yA + 50 + hA + 40;
  const notas = [...r.notas, `Emitido em ${geradoEm}.`].join(' ').split('\n').flatMap((n) => quebrar(n, 150));
  const H = yN + notas.length * 22 + 60;

  const legenda = [...r.caminhoes.map((c) => ({ rotulo: c.nome, cor: c.cor, traco: false })), { rotulo: 'Meta', cor: TINTA, traco: true }];
  let lx = W - 60;
  const posLegenda = [...legenda].reverse().map((l) => {
    lx -= 24 + l.rotulo.length * 9.2 + 22;
    return { ...l, x: lx };
  });

  return (
    <svg id={id} xmlns="http://www.w3.org/2000/svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} fontFamily={FONTE} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <defs>
        <style dangerouslySetInnerHTML={{ __html: CSS_FONTE_INTER_RELATORIO }} />
        <linearGradient id="cw-cabeca" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={ESCURO} />
          <stop offset="1" stopColor="#1c2732" />
        </linearGradient>
        <linearGradient id="cw-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={AZUL} stopOpacity={0.26} />
          <stop offset="1" stopColor={AZUL} stopOpacity={0.02} />
        </linearGradient>
        <pattern id="cw-hachura" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="10" height="10" fill="#eef1f5" />
          <line x1="0" y1="0" x2="0" y2="10" stroke="#d9dee6" strokeWidth="4" />
        </pattern>
        <filter id="cw-sombra" x="-10%" y="-10%" width="120%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="6" floodColor={ESCURO} floodOpacity={0.08} />
        </filter>
      </defs>

      <rect width={W} height={H} fill={FUNDO} />

      {/* Cabeçalho */}
      <rect width={W} height={250} fill="url(#cw-cabeca)" />
      {Array.from({ length: 26 }, (_, i) => (
        <rect key={i} x={690 + i * 22} y={150} width={9} height={66} rx={2} fill="#ffffff" opacity={0.05} />
      ))}
      <rect x={680} y={166} width={560} height={7} fill="#ffffff" opacity={0.09} />
      <rect x={680} y={193} width={560} height={7} fill="#ffffff" opacity={0.09} />
      <rect x={60} y={62} width={6} height={26} rx={3} fill={LARANJA_CLARO} />
      <text x={78} y={82} fontSize={17} fontWeight={700} letterSpacing={3} fill="#f5b98d">USINA DE TRILHOS ZTP · CONTROLE DE TRILHOS</text>
      <text x={58} y={160} fontSize={64} fontWeight={900} fill="#ffffff">
        Caminhões de Solda <tspan fill={LARANJA_CLARO}>2026</tspan>
      </text>
      <text x={60} y={205} fontSize={22} fontWeight={500} fill="#9aa6b4">{r.periodo.rotulo}</text>

      {/* Cartões */}
      {cartoes.map((c, i) => {
        const x = 60 + i * (cw + 20);
        return (
          <g key={c.rotulo}>
            <Cartao x={x} y={280} w={cw} h={150} />
            <rect x={x} y={302} width={4} height={22} rx={2} fill={LARANJA_CLARO} />
            <text x={x + 22} y={320} fontSize={14} fontWeight={700} letterSpacing={1.4} fill={APAGADO}>{c.rotulo}</text>
            <text x={x + 22} y={380} fontSize={54} fontWeight={900} fill={c.cor}>
              {c.valor}
              {c.unidade && <tspan fontSize={22} fontWeight={600} fill={APAGADO} dx={8}>{c.unidade}</tspan>}
            </text>
            <text x={x + 22} y={412} fontSize={16} fontWeight={500} fill={APAGADO}>{c.apoio}</text>
          </g>
        );
      })}

      {/* Resumo */}
      <Cartao x={60} y={yRes} w={W - 120} h={hRes} escuro />
      <rect x={60} y={yRes} width={6} height={hRes} rx={3} fill={LARANJA_CLARO} />
      <text x={92} y={yRes + 36} fontSize={14} fontWeight={800} letterSpacing={2} fill={LARANJA_CLARO}>SÍNTESE DO PERÍODO</text>
      {linhasResumo.map((l, i) => (
        <text key={i} x={92} y={yRes + 72 + i * 26} fontSize={18} fontWeight={500} fill="#dbe2ea">{l}</text>
      ))}

      {/* Mês a mês */}
      <Secao y={y0} titulo="Soldas aprovadas por mês e caminhão" />
      <text x={60} y={y0 + 44} fontSize={14} fontWeight={500} fill={APAGADO}>Considera apenas os caminhões que compõem a meta. Dezembro apurado até a data de corte do relatório.</text>
      {posLegenda.map((l) => (
        <g key={l.rotulo}>
          {l.traco ? (
            <line x1={l.x} x2={l.x + 18} y1={y0 + 7} y2={y0 + 7} stroke={l.cor} strokeWidth={3} strokeDasharray="4 3" />
          ) : (
            <rect x={l.x} y={y0 - 1} width={16} height={16} rx={4} fill={l.cor} />
          )}
          <text x={l.x + 24} y={y0 + 12} fontSize={16} fontWeight={600} fill={APAGADO}>{l.rotulo}</text>
        </g>
      ))}
      <Cartao x={60} y={y0 + 64} w={W - 120} h={420} />
      {r.faixaFora && (
        <g>
          <rect x={xMes(r.faixaFora.de)} y={gyTopo - 40} width={xMes(r.faixaFora.ate) - xMes(r.faixaFora.de)} height={gyBase - gyTopo + 40} rx={6} fill="url(#cw-hachura)" opacity={0.7} />
          <text x={(xMes(r.faixaFora.de) + xMes(r.faixaFora.ate)) / 2} y={gyTopo - 16} textAnchor="middle" fontSize={14} fontWeight={800} fill={APAGADO}>{r.faixaFora.rotulo}</text>
        </g>
      )}
      {grade.map((v) => (
        <g key={v}>
          <line x1={gx0 - 20} x2={gx1 + 20} y1={gyBase - escala(v)} y2={gyBase - escala(v)} stroke={LINHA} strokeWidth={1.5} />
          <text x={gx0 - 30} y={gyBase - escala(v) + 5} textAnchor="end" fontSize={13} fontWeight={600} fill={APAGADO}>{num(v)}</text>
        </g>
      ))}
      {r.meses.map((m, i) => {
        const cx = gx0 + passo * i + passo / 2;
        let topo = gyBase;
        const pedacos = m.porCaminhao.filter((p) => p.soldas > 0).map((p) => {
          const h = escala(p.soldas);
          topo -= h;
          return <rect key={p.codigo} x={cx - larg / 2} y={topo} width={larg} height={Math.max(0, h - 2)} rx={3} fill={p.cor} />;
        });
        const acima = m.total >= m.meta && m.meta > 0;
        return (
          <g key={m.rotulo}>
            {pedacos}
            <line x1={cx - larg / 2 - 8} x2={cx + larg / 2 + 8} y1={gyBase - escala(m.meta)} y2={gyBase - escala(m.meta)} stroke={TINTA} strokeWidth={3} strokeDasharray="5 4" />
            <text x={cx} y={Math.min(topo, gyBase - escala(m.meta)) - 12} textAnchor="middle" fontSize={15} fontWeight={800} fill={acima ? VERDE : TINTA}>{num(m.total)}</text>
            <text x={cx} y={gyBase + 34} textAnchor="middle" fontSize={15} fontWeight={600} fill={APAGADO}>{m.rotulo}</text>
          </g>
        );
      })}

      {/* Por caminhão */}
      <Secao y={y1} titulo="Desempenho por caminhão" />
      {todos.map((c, i) => {
        const x = 60 + i * (ew + 20);
        const y = y1 + 60;
        const naMeta = i < r.caminhoes.length;
        const maxE = Math.max(1, ...c.porMes);
        const bw = (ew - 48) / 12;
        const fr = c.disponibilidade ?? 0;
        const linhas = [
          `Aprovação de ${pct(c.aprovacao ?? 0, 1)} · ${num(c.reprovadas)} soldas reprovadas`,
          `${num(c.diasComSolda)} dias trabalhados · média de ${num(c.mediaDia, 1)} soldas/dia`,
        ];
        return (
          <g key={c.codigo}>
            <Cartao x={x} y={y} w={ew} h={eh} />
            <rect x={x} y={y + 22} width={4} height={24} rx={2} fill={c.cor} />
            <text x={x + 22} y={y + 42} fontSize={22} fontWeight={800} fill={TINTA}>{c.nome}</text>
            <text x={x + ew - 22} y={y + 42} textAnchor="end" fontSize={13} fontWeight={700} fill={naMeta ? APAGADO : '#b07a1f'}>{naMeta ? `${pct(c.aprovadas / Math.max(1, t.aprovadas))} do total` : 'não integra a meta'}</text>
            <text x={x + 22} y={y + 94} fontSize={40} fontWeight={900} fill={TINTA}>
              {num(c.aprovadas)}
              <tspan fontSize={18} fontWeight={600} fill={APAGADO} dx={6}>soldas aprovadas</tspan>
            </text>
            {linhas.map((l, k) => (
              <text key={k} x={x + 22} y={y + 124 + k * 22} fontSize={14} fontWeight={600} fill={APAGADO}>{l}</text>
            ))}
            <text x={x + 22} y={y + 182} fontSize={13} fontWeight={700} fill={APAGADO}>Disponibilidade do equipamento</text>
            <text x={x + ew - 22} y={y + 182} textAnchor="end" fontSize={15} fontWeight={900} fill={fr >= 0.9 ? VERDE : fr < 0.75 ? VERMELHO : TINTA}>{c.disponibilidade === null ? '—' : pct(fr, 1)}</text>
            <rect x={x + 22} y={y + 192} width={ew - 44} height={8} rx={4} fill="#eef1f5" />
            <rect x={x + 22} y={y + 192} width={Math.max(0, (ew - 44) * fr)} height={8} rx={4} fill={fr >= 0.9 ? VERDE : fr < 0.75 ? VERMELHO : c.cor} />
            {c.porMes.map((v, k) => {
              const h = (v / maxE) * 40;
              return <rect key={k} x={x + 24 + k * bw + bw * 0.15} y={y + 258 - h} width={bw * 0.7} height={Math.max(v > 0 ? 2 : 0, h)} rx={2} fill={c.cor} opacity={0.85} />;
            })}
            <line x1={x + 22} x2={x + ew - 22} y1={y + 259} y2={y + 259} stroke={LINHA} strokeWidth={1.5} />
            <text x={x + 22} y={y + 282} fontSize={13} fontWeight={600} fill={APAGADO}>
              {!naMeta ? 'Em operação desde 16/11 em Ponta Grossa (PR)' : c.diasFora ? `${num(c.diasFora)} dias em FMT, fora da apuração` : c.melhorMes ? `Maior produção mensal: ${c.melhorMes}` : ''}
            </text>
          </g>
        );
      })}

      {/* Disponibilidade */}
      {(() => {
        const partes = [
          { rotulo: 'com produção de soldas', dias: d.producao, cor: AZUL },
          { rotulo: 'em atividades programadas', dias: d.programadas, cor: '#b3bcc7' },
          { rotulo: 'indisponível', dias: d.perdas, cor: VERMELHO },
        ];
        let bx = 100;
        const bw = W - 200;
        const tot = Math.max(1, d.perdas);
        const grupos = GRUPOS_PERDA_CAMINHAO.map((g) => ({ ...g, dias: linhasP.filter((l) => grupo(l.grupo).codigo === g.codigo).reduce((a, l) => a + l.dias, 0) }))
          .filter((g) => g.dias > 0)
          .sort((a, b) => b.dias - a.dias);
        return (
          <g>
            <Secao y={yP} titulo="Disponibilidade operacional" />
            <Cartao x={60} y={yP + 60} w={W - 120} h={hP} />
            <text x={100} y={yP + 104} fontSize={18} fontWeight={800} fill={TINTA}>Distribuição dos dias no período</text>
            <text x={W - 100} y={yP + 104} textAnchor="end" fontSize={14} fontWeight={600} fill={APAGADO}>{`Total consolidado CW01 e CW02 · fora da apuração: ${num(d.fmt)} dias em FMT e ${num(d.semRegistro)} sem registro`}</text>
            {partes.map((p) => {
              const w = (bw * p.dias) / d.diasTotal;
              const el = <rect key={p.rotulo} x={bx} y={yP + 122} width={Math.max(0, w - 4)} height={16} rx={8} fill={p.cor} />;
              bx += w;
              return el;
            })}
            {partes.map((p, k) => {
              const x = 100 + k * ((W - 200) / 3);
              return (
                <g key={p.rotulo}>
                  <rect x={x} y={yP + 160} width={4} height={62} rx={2} fill={p.cor} />
                  <text x={x + 18} y={yP + 194} fontSize={34} fontWeight={900} fill={TINTA}>{pct(p.dias / d.diasTotal)}</text>
                  <text x={x + 18} y={yP + 218} fontSize={15} fontWeight={700} fill={TINTA}>{p.rotulo}</text>
                  <text x={x + 18} y={yP + 238} fontSize={13} fontWeight={500} fill={APAGADO}>{`${num(p.dias)} dias-caminhão`}</text>
                </g>
              );
            })}
            <line x1={100} x2={W - 100} y1={yP + 266} y2={yP + 266} stroke={LINHA} strokeWidth={1.5} />
            <line x1={100} x2={W - 100} y1={yOrig + 150} y2={yOrig + 150} stroke={LINHA} strokeWidth={1.5} />

            {/* Origem: interna x externa */}
            <text x={100} y={yOrig + 22} fontSize={18} fontWeight={800} fill={TINTA}>Origem da indisponibilidade</text>
            <text x={W - 100} y={yOrig + 22} textAnchor="end" fontSize={14} fontWeight={700} fill={APAGADO}>{`Índice consolidado ${pct(d.disponibilidade, 1)}`}</text>
            {(() => {
              const fi = d.interna / tot;
              const wi = (W - 200) * fi;
              return (
                <>
                  <rect x={100} y={yOrig + 40} width={Math.max(0, wi - 4)} height={16} rx={8} fill={VERMELHO} />
                  <rect x={100 + wi} y={yOrig + 40} width={W - 200 - wi} height={16} rx={8} fill="#b3bcc7" />
                  <text x={100} y={yOrig + 80} fontSize={15} fontWeight={800} fill={VERMELHO}>{`Interna · ${num(d.interna)} dias (${pct(fi)})`}</text>
                  <text x={W - 100} y={yOrig + 80} textAnchor="end" fontSize={15} fontWeight={800} fill={APAGADO}>{`Externa · ${num(d.externa)} dias (${pct(1 - fi)})`}</text>
                  <text x={100} y={yOrig + 104} fontSize={13} fontWeight={500} fill={APAGADO}>Interna: avaria e manutenção corretiva do caminhão (kit rodoferroviário, gerador). Externa: liberação da via pelo CCO, condições climáticas e terceiros.</text>
                  <text x={100} y={yOrig + 124} fontSize={13} fontWeight={500} fontStyle="italic" fill={APAGADO}>Índice = 1 − dias de indisponibilidade interna ÷ dias operacionais (exclui folgas, deslocamentos e manutenções programadas).</text>
                </>
              );
            })()}

            <text x={100} y={yRank - 102 + 14} fontSize={18} fontWeight={800} fill={TINTA}>Principais causas de indisponibilidade</text>
            {(() => {
              let gx = 100;
              return grupos.map((g, k) => {
                const texto = `${g.rotulo} ${pct(g.dias / tot)}`;
                const principal = k === 0;
                const largG = 20 + texto.length * (principal ? 8.6 : 7.8) + (principal ? 28 : 0);
                const el = (
                  <g key={g.codigo}>
                    {principal && <rect x={gx - 2} y={yRank - 76} width={largG} height={30} rx={15} fill={g.cor} opacity={0.14} />}
                    <rect x={gx + (principal ? 12 : 0)} y={yRank - 67} width={12} height={12} rx={3} fill={g.cor} />
                    <text x={gx + (principal ? 32 : 20)} y={yRank - 56} fontSize={principal ? 15 : 14} fontWeight={principal ? 900 : 700} fill={principal ? '#a8741a' : TINTA}>{texto}</text>
                  </g>
                );
                gx += largG + 24;
                return el;
              });
            })()}
            <rect x={COLS[0] - 44} y={yRank - 34} width={COLS[COLS.length - 1] - COLS[0] + 88} height={24} rx={8} fill="#f3f5f8" />
            {r.caminhoes.map((c, k) => (
              <text key={c.codigo} x={COLS[k]} y={yRank - 17} textAnchor="middle" fontSize={12} fontWeight={800} fill={APAGADO}>{c.codigo}</text>
            ))}
            <text x={W - 100} y={yRank - 17} textAnchor="end" fontSize={13} fontWeight={800} fill={APAGADO}>Participação</text>
            {linhasP.map((l, i) => {
              const y = yRank + i * altLinha;
              const w = Math.max(6, (l.dias / maxP) * 260);
              const cor = grupo(l.grupo).cor;
              const mx = Math.max(...l.porCaminhao);
              return (
                <g key={l.codigo}>
                  <line x1={100} x2={W - 100} y1={y} y2={y} stroke={LINHA} strokeWidth={1.5} />
                  <text x={100} y={y + 28} fontSize={16} fontWeight={700} fill={TINTA}>{l.rotulo}</text>
                  <rect x={410} y={y + 12} width={260} height={20} rx={6} fill="#f1f4f7" />
                  <rect x={410} y={y + 12} width={w} height={20} rx={6} fill={cor} opacity={i === 0 ? 1 : 0.6} />
                  <text x={686} y={y + 28} fontSize={16} fontWeight={800} fill={TINTA}>{`${num(l.dias)} dias`}</text>
                  {l.porCaminhao.map((v, k) => (
                    <text key={k} x={COLS[k]} y={y + 28} textAnchor="middle" fontSize={16} fontWeight={v > 0 && v === mx ? 900 : 600} fill={v === 0 ? '#b5bdc8' : v === mx ? cor : APAGADO}>{v === 0 ? '—' : num(v)}</text>
                  ))}
                  <text x={W - 100} y={y + 29} textAnchor="end" fontSize={18} fontWeight={900} fill={TINTA}>{pct(l.fracao)}</text>
                </g>
              );
            })}
            <line x1={100} x2={W - 100} y1={yRank + linhasP.length * altLinha} y2={yRank + linhasP.length * altLinha} stroke={LINHA} strokeWidth={1.5} />
            <text x={100} y={yAtivTit} fontSize={16} fontWeight={800} fill={TINTA}>Atividades programadas</text>
            <text x={W - 100} y={yAtivTit} textAnchor="end" fontSize={13} fontWeight={600} fill={APAGADO}>Dias de cada caminhão no período</text>
            {ativ.map((l, i) => {
              const nc = Math.min(3, ativ.length);
              const wq = (W - 200 - (nc - 1) * 14) / nc;
              const x = 100 + (i % nc) * (wq + 14);
              const y = yAtivTit + 16 + Math.floor(i / nc) * 150;
              // Mesma escala em todos os cartões, para comparar caminhão com caminhão.
              const maxCam = Math.max(1, ...ativ.flatMap((a) => a.porCaminhao));
              const wBarra = wq - 32 - 52 - 74;
              return (
                <g key={l.codigo}>
                  <rect x={x} y={y} width={wq} height={136} rx={12} fill="#f6f8fa" stroke={LINHA} strokeWidth={1.5} />
                  <text x={x + 16} y={y + 30} fontSize={16} fontWeight={800} fill={TINTA}>{l.rotulo}</text>
                  {(['CW01', 'CW02'] as const).map((cw, k) => {
                    const v = l.porCaminhao[k] ?? 0;
                    const yl = y + 52 + k * 32;
                    return (
                      <g key={cw}>
                        <text x={x + 16} y={yl + 14} fontSize={14} fontWeight={800} fill={APAGADO}>{cw}</text>
                        <rect x={x + 68} y={yl + 2} width={wBarra} height={14} rx={4} fill="#e3e8ef" />
                        <rect x={x + 68} y={yl + 2} width={(wBarra * v) / maxCam} height={14} rx={4} fill="#8a96a6" />
                        <text x={x + wq - 16} y={yl + 15} textAnchor="end" fontSize={16} fontWeight={900} fill={TINTA}>{v === 0 ? '—' : `${num(v)} dias`}</text>
                      </g>
                    );
                  })}
                  <text x={x + 16} y={y + 124} fontSize={12.5} fontWeight={600} fill={APAGADO}>{`Somando os dois caminhões: ${num(l.dias)} dias`}</text>
                </g>
              );
            })}
          </g>
        );
      })()}

      {/* Acumulado no ano */}
      <Secao y={yA} titulo="Evolução acumulada × meta" />
      <g>
        <rect x={W - 640} y={yA - 1} width={16} height={16} rx={3} fill="#c9d9f3" />
        <text x={W - 616} y={yA + 12} fontSize={16} fontWeight={600} fill={APAGADO}>Soldas no mês</text>
        <line x1={W - 470} x2={W - 452} y1={yA + 7} y2={yA + 7} stroke={AZUL} strokeWidth={4} />
        <text x={W - 444} y={yA + 12} fontSize={16} fontWeight={600} fill={APAGADO}>Realizado</text>
        <line x1={W - 330} x2={W - 312} y1={yA + 7} y2={yA + 7} stroke={TINTA} strokeWidth={3} strokeDasharray="5 4" />
        <text x={W - 304} y={yA + 12} fontSize={16} fontWeight={600} fill={APAGADO}>Meta</text>
      </g>
      <Cartao x={60} y={yA + 50} w={W - 120} h={hA} />
      {gradeA.map((v) => (
        <g key={v}>
          <line x1={ax0 - 20} x2={ax1 + 20} y1={ay(v)} y2={ay(v)} stroke={LINHA} strokeWidth={1.5} />
          <text x={ax0 - 30} y={ay(v) + 5} textAnchor="end" fontSize={13} fontWeight={600} fill={APAGADO}>{num(v)}</text>
        </g>
      ))}
      {/* Meta do ano */}
      <line x1={ax0} x2={ax1 + 10} y1={ay(r.meta.total)} y2={ay(r.meta.total)} stroke={VERDE} strokeWidth={2} strokeDasharray="2 5" />
      <text x={ax1 + 10} y={ay(r.meta.total) - 10} textAnchor="end" fontSize={13} fontWeight={800} fill={VERDE}>{`Meta anual: ${num(r.meta.total)}`}</text>
      <path d={`M ${axp(0)} ${ay(0)} ${acReal.map((v, i) => `L ${axp(i + 1)} ${ay(v)}`).join(' ')} L ${axp(acReal.length)} ${ay(0)} Z`} fill="url(#cw-area)" />
      {r.meses.map((m, i) => {
        const h = Math.max(3, ayBase - ayMes(m.total));
        const dentro = h >= 30;
        return (
          <g key={`b${i}`}>
            <rect x={axp(i + 1) - largBarra / 2} y={ayBase - h} width={largBarra} height={h} rx={5} fill="#c9d9f3" />
            <text x={axp(i + 1)} y={dentro ? ayBase - 10 : ayBase - h - 6} textAnchor="middle" fontSize={12} fontWeight={800} fill="#2b5aa6">{num(m.total)}</text>
          </g>
        );
      })}
      <path d={`M ${axp(0)} ${ay(0)} ${acMeta.map((v, i) => `L ${axp(i + 1)} ${ay(v)}`).join(' ')}`} fill="none" stroke={TINTA} strokeWidth={3} strokeDasharray="6 5" />
      <path d={`M ${axp(0)} ${ay(0)} ${acReal.map((v, i) => `L ${axp(i + 1)} ${ay(v)}`).join(' ')}`} fill="none" stroke={AZUL} strokeWidth={4} strokeLinejoin="round" />
      {acReal.map((v, i) => (
        <g key={i}>
          <circle cx={axp(i + 1)} cy={ay(v)} r={5} fill="#ffffff" stroke={AZUL} strokeWidth={3} />
          <text x={axp(i + 1)} y={ay(v) - 14} textAnchor="middle" fontSize={13} fontWeight={800} fill={v >= acMeta[i] ? VERDE : TINTA}>{num(v)}</text>
          <text x={axp(i + 1)} y={ay(0) + 30} textAnchor="middle" fontSize={15} fontWeight={600} fill={APAGADO}>{r.meses[i].rotulo}</text>
        </g>
      ))}
      {(() => {
        const real = acReal[acReal.length - 1] ?? 0;
        const meta = acMeta[acMeta.length - 1] ?? 0;
        const dif = real - meta;
        const falta = Math.max(0, r.meta.total - real);
        return (
          <text x={100} y={yA + 96} fontSize={17} fontWeight={600} fill={APAGADO}>
            {'Volume acumulado de '}
            <tspan fontWeight={900} fill={TINTA}>{`${num(real)} soldas`}</tspan>
            {' no período, '}
            <tspan fontWeight={900} fill={dif >= 0 ? VERDE : VERMELHO}>{num(Math.abs(Math.round(dif)))}</tspan>
            {` ${dif >= 0 ? 'acima' : 'abaixo'} da meta acumulada (${num(meta)}). Restam `}
            <tspan fontWeight={900} fill={TINTA}>{num(falta)}</tspan>
            {` soldas para a meta anual (${num(r.meta.total)}).`}
          </text>
        );
      })()}

      {/* Notas */}
      {notas.map((n, i) => (
        <text key={i} x={60} y={yN + i * 22} fontSize={14} fontWeight={500} fill={APAGADO}>{n}</text>
      ))}
    </svg>
  );
}

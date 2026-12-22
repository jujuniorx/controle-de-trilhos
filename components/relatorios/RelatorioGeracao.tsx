import type { PerdasGeracao, RelatorioGeracao } from '@/lib/domain/relatorioGeracao';
import { GRUPOS_PERDA_GERACAO, grupoDaPerdaGeracao } from '@/lib/domain/relatorioGeracao';
import { CSS_FONTE_INTER_RELATORIO, FAMILIA_INTER_RELATORIO } from '@/components/relatorios/fonteInterRelatorio';

/**
 * Relatório da geração de trilho no mesmo visual dos trilheiros (cabeçalho grafite, cartões, seções em cartões brancos).
 * É um SVG só, igual na tela e no PNG, com a Inter embutida.
 */
const W = 1240;
const FONTE = `${FAMILIA_INTER_RELATORIO}, Inter, 'Segoe UI', Arial, Helvetica, sans-serif`;
const AZUL = '#2d74c7';
const AZUL_CLARO = '#5b9be6';
const TINTA = '#0f1720';
const APAGADO = '#5f6b7a';
const LINHA = '#e3e8ef';
const FUNDO = '#f3f5f8';
const ESCURO = '#0d1014';
const VERDE = '#2e9e5b';
const VERMELHO = '#d9644a';

const pct = (f: number) => (f > 0 && f < 0.005 ? '<1%' : `${Math.round(f * 100)}%`);
const num = (n: number, casas = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
/** 7.326 → "7,3 mil"; abaixo de mil, o número inteiro. */
const curto = (n: number) => (n >= 1000 ? `${num(n / 1000, 1)} mil` : num(n));

function Secao({ y, titulo, sub }: { y: number; titulo: string; sub?: string }) {
  return (
    <>
      <text x={60} y={sub ? y : y + 20} fontSize={30} fontWeight={800} fill={TINTA}>{titulo}</text>
      {sub && <text x={60} y={y + 28} fontSize={17} fontWeight={500} fill={APAGADO}>{sub}</text>}
    </>
  );
}

function Cartao({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return <rect x={x} y={y} width={w} height={h} rx={16} fill="#ffffff" filter="url(#ge-sombra)" />;
}

export function RelatorioGeracaoSvg({ r, id, geradoEm, perdas }: { r: RelatorioGeracao; id: string; geradoEm: string; perdas?: PerdasGeracao | null }) {
  const cartoes = [
    { rotulo: 'VOLUME RECEBIDO', valor: num(r.real), unidade: 'm', apoio: r.cargas > 0 ? `${num(r.cargas)} cargas · ${num(r.barras)} barras` : `cerca de ${num(r.km, 1)} km de trilho`, cor: TINTA },
    {
      rotulo: 'ATENDIMENTO À META',
      valor: r.doPlano === null ? '—' : pct(r.doPlano),
      unidade: '',
      apoio: r.plano > 0 ? `meta de ${num(r.plano)} m` : 'sem meta no período',
      cor: r.doPlano !== null && r.doPlano >= 1 ? VERDE : r.doPlano !== null && r.doPlano < 0.8 ? VERMELHO : TINTA,
    },
    { rotulo: r.porSemana ? 'MÉDIA SEMANAL' : 'MÉDIA MENSAL', valor: r.mediaMes === null ? '—' : num(r.mediaMes), unidade: 'm', apoio: r.porSemana ? 'por semana com carga' : 'nos meses com recolhimento', cor: TINTA },
    { rotulo: r.porSemana ? 'MAIOR VOLUME SEMANAL' : 'MAIOR VOLUME MENSAL', valor: r.melhorMes ? num(r.melhorMes.metros) : '—', unidade: 'm', apoio: r.melhorMes ? r.porSemana ? `do dia ${r.melhorMes.mes}` : `registrado em ${r.melhorMes.mes}` : 'sem recolhimento no período', cor: TINTA },
  ];
  const cw = (W - 120 - 3 * 20) / 4;

  // Mês a mês: barras empilhadas por equipe e o plano do mês como traço.
  const y0 = 500;
  const gx0 = 150;
  const gx1 = W - 100;
  const gyBase = y0 + 420;
  const gyTopo = y0 + 140;
  const maxMes = Math.max(1, ...r.meses.map((m) => Math.max(m.real, m.plano)));
  const escala = (v: number) => ((gyBase - gyTopo) * v) / maxMes;
  const passo = (gx1 - gx0) / Math.max(1, r.meses.length);
  const larg = Math.min(56, passo * 0.56);
  // Linhas de grade em passos redondos (1, 2, 5, 10 mil...).
  const passoGrade = [1000, 2000, 5000, 10000, 20000, 50000].find((s) => maxMes / s <= 5) ?? 100000;
  const grade = Array.from({ length: Math.floor(maxMes / passoGrade) + 1 }, (_, k) => k * passoGrade);

  // Por equipe.
  const y1 = y0 + 540;
  const nEq = r.equipes.length;
  const porLinha = Math.min(4, Math.max(1, nEq));
  const ew = (W - 120 - (porLinha - 1) * 20) / porLinha;
  const eh = 250;
  const linhasEq = Math.ceil(nEq / porLinha);
  const y2 = y1 + 60 + linhasEq * (eh + 20) + 40;

  // Disponibilidade operacional: divisão dos dias, ranking das causas por equipe e atividades da rotina.
  const yP = y2;
  const pd = perdas && perdas.diasTotal > 0 ? perdas : null;
  const linhasP = pd ? pd.linhasPerda : [];
  // Trilhos puxados e cortados conta nas atividades programadas, mas não ganha quadro próprio.
  const ativ = pd ? pd.linhasAtividade.filter((l) => l.codigo !== 'PUXADOS') : [];
  const linhasAtiv = Math.ceil(ativ.length / 3);
  const yRank = yP + 60 + 320;
  const altLinha = 44;
  const yAtivTit = yRank + linhasP.length * altLinha + 40;
  const hP = pd ? yAtivTit + 30 + linhasAtiv * 98 + 10 - (yP + 60) : 0;
  const maxP = Math.max(1, ...linhasP.map((l) => l.dias));
  const COLS = r.equipes.map((_, k) => 760 + k * 78);

  // Total acumulado: recebido x plano, mês a mês.
  const yA = pd ? yP + 60 + hP + 40 : y2;
  const hA = 460;
  const acReal = r.meses.reduce<number[]>((a, m) => [...a, (a.at(-1) ?? 0) + m.real], []);
  const acPlano = r.meses.reduce<number[]>((a, m) => [...a, (a.at(-1) ?? 0) + m.plano], []);
  const maxA = Math.max(1, ...acReal, ...acPlano);
  const passoA = [5000, 10000, 20000, 25000, 50000, 100000].find((s) => maxA / s <= 6) ?? 200000;
  const gradeA = Array.from({ length: Math.floor(maxA / passoA) + 1 }, (_, k) => k * passoA);
  const ax0 = 150;
  const ax1 = W - 110;
  const ayBase = yA + 50 + hA - 70;
  const ayTopo = yA + 50 + 120;
  const ay = (v: number) => ayBase - ((ayBase - ayTopo) * v) / maxA;
  const axp = (i: number) => ax0 + ((ax1 - ax0) * i) / Math.max(1, r.meses.length);
  // Barras do volume de cada mês, atrás da linha, com escala própria (eixo à direita) na parte de baixo do gráfico.
  const maxBarraMes = Math.max(1, ...r.meses.map((m) => m.real));
  // Barras do volume de cada mês: dentro do gráfico, atrás das linhas, ocupando até 45% da altura.
  const ayMes = (v: number) => ayBase - ((ayBase - ayTopo) * 0.45 * v) / maxBarraMes;
  const largBarra = Math.min(44, ((ax1 - ax0) / Math.max(1, r.meses.length)) * 0.5);
  const H = yA + 50 + hA + 80;

  const legenda = [...r.equipes.map((e) => ({ rotulo: e.nome, cor: e.cor, traco: false })), { rotulo: 'Meta', cor: TINTA, traco: true }];
  let lx = W - 60;
  const posLegenda = [...legenda].reverse().map((l) => {
    lx -= 24 + l.rotulo.length * 9.5 + 22;
    return { ...l, x: lx };
  });

  return (
    <svg id={id} xmlns="http://www.w3.org/2000/svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} fontFamily={FONTE} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <defs>
        <style dangerouslySetInnerHTML={{ __html: CSS_FONTE_INTER_RELATORIO }} />
        <linearGradient id="ge-cabeca" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={ESCURO} />
          <stop offset="1" stopColor="#1c2732" />
        </linearGradient>
        <linearGradient id="ge-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={AZUL} stopOpacity={0.28} />
          <stop offset="1" stopColor={AZUL} stopOpacity={0.02} />
        </linearGradient>
        <filter id="ge-sombra" x="-10%" y="-10%" width="120%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="6" floodColor={ESCURO} floodOpacity={0.08} />
        </filter>
      </defs>

      <rect width={W} height={H} fill={FUNDO} />

      {/* Cabeçalho */}
      <rect width={W} height={250} fill="url(#ge-cabeca)" />
      {Array.from({ length: 26 }, (_, i) => (
        <rect key={i} x={690 + i * 22} y={150} width={9} height={66} rx={2} fill="#ffffff" opacity={0.05} />
      ))}
      <rect x={680} y={166} width={560} height={7} fill="#ffffff" opacity={0.09} />
      <rect x={680} y={193} width={560} height={7} fill="#ffffff" opacity={0.09} />
      <rect x={60} y={62} width={6} height={26} rx={3} fill={AZUL} />
      <text x={78} y={82} fontSize={17} fontWeight={700} letterSpacing={3} fill="#8fb6e6">USINA DE TRILHOS ZTP · CONTROLE DE TRILHOS</text>
      <text x={58} y={160} fontSize={r.titulo.length + r.destaqueTitulo.length > 20 ? 60 : r.destaqueTitulo.length > 4 ? 66 : 78} fontWeight={900} fill="#ffffff">
        {r.titulo} <tspan fill={AZUL_CLARO}>{r.destaqueTitulo}</tspan>
      </text>
      <text x={60} y={205} fontSize={22} fontWeight={500} fill="#9aa6b4">{r.subtitulo}</text>

      {/* Cartões */}
      {cartoes.map((c, i) => {
        const x = 60 + i * (cw + 20);
        return (
          <g key={c.rotulo}>
            <Cartao x={x} y={280} w={cw} h={150} />
            <rect x={x} y={302} width={4} height={22} rx={2} fill={AZUL} />
            <text x={x + 22} y={320} fontSize={15} fontWeight={700} letterSpacing={1.5} fill={APAGADO}>{c.rotulo}</text>
            <text x={x + 22} y={380} fontSize={54} fontWeight={900} fill={c.cor}>
              {c.valor}
              {c.unidade && <tspan fontSize={22} fontWeight={600} fill={APAGADO} dx={8}>{c.unidade}</tspan>}
            </text>
            <text x={x + 22} y={412} fontSize={16} fontWeight={500} fill={APAGADO}>{c.apoio}</text>
          </g>
        );
      })}

      {/* Mês a mês */}
      <Secao y={y0} titulo={r.porSemana ? 'Volume recolhido por semana e equipe' : 'Volume recolhido por mês e equipe'} />
      {r.notaFonte && <text x={60} y={y0 + 44} fontSize={14} fontWeight={500} fill={APAGADO}>{r.notaFonte}</text>}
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
      {grade.map((v) => (
        <g key={v}>
          <line x1={gx0 - 20} x2={gx1 + 20} y1={gyBase - escala(v)} y2={gyBase - escala(v)} stroke={LINHA} strokeWidth={1.5} />
          <text x={gx0 - 30} y={gyBase - escala(v) + 5} textAnchor="end" fontSize={13} fontWeight={600} fill={APAGADO}>{v === 0 ? '0' : curto(v)}</text>
        </g>
      ))}
      {r.meses.map((m, i) => {
        const cx = gx0 + passo * i + passo / 2;
        let topo = gyBase;
        const pedacos = m.porEquipe.filter((p) => p.metros > 0).map((p) => {
          const h = escala(p.metros);
          topo -= h;
          return <rect key={p.codigo} x={cx - larg / 2} y={topo} width={larg} height={Math.max(0, h - 2)} rx={3} fill={p.cor} />;
        });
        const acima = m.real >= m.plano && m.plano > 0;
        return (
          <g key={m.rotulo}>
            {pedacos}
            {m.plano > 0 && (
              <line x1={cx - larg / 2 - 8} x2={cx + larg / 2 + 8} y1={gyBase - escala(m.plano)} y2={gyBase - escala(m.plano)} stroke={TINTA} strokeWidth={3} strokeDasharray="5 4" />
            )}
            {m.real > 0 && (
              <text x={cx} y={Math.min(topo, gyBase - escala(m.plano)) - 12} textAnchor="middle" fontSize={15} fontWeight={800} fill={m.plano > 0 ? (acima ? VERDE : TINTA) : TINTA}>{curto(m.real)}</text>
            )}
            <text x={cx} y={gyBase + 34} textAnchor="middle" fontSize={15} fontWeight={600} fill={APAGADO}>{m.rotulo}</text>
          </g>
        );
      })}

      {/* Por equipe */}
      <Secao y={y1} titulo="Desempenho por equipe" />
      {r.equipes.map((e0, i) => {
        const e = e0.desativada ? { ...e0, cor: '#a7b0bb' } : e0;
        const x = 60 + (i % porLinha) * (ew + 20);
        const y = y1 + 60 + Math.floor(i / porLinha) * (eh + 20);
        const maxE = Math.max(1, ...e.porMes);
        const bw = (ew - 48) / Math.max(1, e.porMes.length);
        const fr = e.doPlano === null ? 0 : Math.min(1, e.doPlano);
        return (
          <g key={e.codigo}>
            <Cartao x={x} y={y} w={ew} h={eh} />
            <rect x={x} y={y + 22} width={4} height={24} rx={2} fill={e.cor} />
            <text x={x + 22} y={y + 42} fontSize={22} fontWeight={800} fill={TINTA}>{e.nome}</text>
            <text x={x + ew - 22} y={y + 42} textAnchor="end" fontSize={13} fontWeight={700} fill={APAGADO}>{e.desativada ? 'desativada' : pct(e.fracao)}</text>
            <text x={x + 22} y={y + 94} fontSize={40} fontWeight={900} fill={TINTA}>
              {num(e.real)}
              <tspan fontSize={18} fontWeight={600} fill={APAGADO} dx={6}>m</tspan>
            </text>
            <rect x={x + 22} y={y + 110} width={ew - 44} height={10} rx={5} fill="#eef1f5" />
            <rect x={x + 22} y={y + 110} width={Math.max(0, (ew - 44) * fr)} height={10} rx={5} fill={e.doPlano !== null && e.doPlano >= 1 ? VERDE : e.cor} />
            <text x={x + 22} y={y + 142} fontSize={14} fontWeight={600} fill={APAGADO}>
              {e.doPlano === null ? 'sem meta' : <><tspan fontWeight={800} fill={e.doPlano >= 1 ? VERDE : TINTA}>{pct(e.doPlano)}</tspan>{` da meta de ${num(e.plano)} m`}</>}
            </text>
            {e.porMes.map((v, k) => {
              const h = (v / maxE) * 52;
              return <rect key={k} x={x + 24 + k * bw + bw * 0.15} y={y + 208 - h} width={bw * 0.7} height={Math.max(v > 0 ? 2 : 0, h)} rx={2} fill={e.cor} opacity={0.85} />;
            })}
            <line x1={x + 22} x2={x + ew - 22} y1={y + 209} y2={y + 209} stroke={LINHA} strokeWidth={1.5} />
            <text x={x + 22} y={y + 232} fontSize={13} fontWeight={600} fill={APAGADO}>{e.observacao ?? (e.melhorMes ? `${num(e.cargas)} cargas · ${r.porSemana ? 'melhor semana: dia' : 'melhor mês:'} ${e.melhorMes.mes}` : 'Sem recolhimento no período')}</text>
          </g>
        );
      })}

      {/* Disponibilidade operacional */}
      {pd && (() => {
        const partes = [
          { rotulo: 'com recolhimento de trilhos', dias: pd.producao, cor: AZUL },
          { rotulo: 'em atividades programadas', dias: pd.atividades, cor: '#b3bcc7' },
          { rotulo: 'indisponível', dias: pd.perdas, cor: VERMELHO },
        ];
        let bx = 100;
        const bw = W - 200;
        return (
          <g>
            <Secao y={yP} titulo="Disponibilidade operacional" />
            <Cartao x={60} y={yP + 60} w={W - 120} h={hP} />
            <text x={100} y={yP + 104} fontSize={18} fontWeight={800} fill={TINTA}>Distribuição dos dias no período</text>
            <text x={W - 100} y={yP + 104} textAnchor="end" fontSize={14} fontWeight={600} fill={APAGADO}>{pd.semRegistro ? `${num(pd.semRegistro)} dias-equipe sem registro fora da conta` : 'Total consolidado das equipes'}</text>
            {partes.map((p) => {
              const w = (bw * p.dias) / pd.diasTotal;
              const el = <rect key={p.rotulo} x={bx} y={yP + 122} width={Math.max(0, w - 4)} height={16} rx={8} fill={p.cor} />;
              bx += w;
              return el;
            })}
            {partes.map((p, k) => {
              const x = 100 + k * ((W - 200) / 3);
              return (
                <g key={p.rotulo}>
                  <rect x={x} y={yP + 160} width={4} height={62} rx={2} fill={p.cor} />
                  <text x={x + 18} y={yP + 194} fontSize={34} fontWeight={900} fill={TINTA}>{pct(p.dias / pd.diasTotal)}</text>
                  <text x={x + 18} y={yP + 218} fontSize={15} fontWeight={700} fill={TINTA}>{p.rotulo}</text>
                  <text x={x + 18} y={yP + 238} fontSize={13} fontWeight={500} fill={APAGADO}>{`${num(p.dias)} dias-equipe`}</text>
                </g>
              );
            })}
            <text x={100} y={yRank - 102} fontSize={18} fontWeight={800} fill={TINTA}>Principais causas de indisponibilidade</text>
            {(() => {
              // Grupos em ordem de peso, como no relatório dos trilheiros: o principal ganha destaque.
              const tot = Math.max(1, pd.perdas);
              const grupos = GRUPOS_PERDA_GERACAO.map((g) => ({ ...g, dias: linhasP.filter((l) => grupoDaPerdaGeracao(l.codigo).codigo === g.codigo).reduce((a, l) => a + l.dias, 0) }))
                .filter((g) => g.dias > 0)
                .sort((a, b) => b.dias - a.dias);
              let gx = 100;
              return grupos.map((g, k) => {
                const texto = `${g.rotulo} ${pct(g.dias / tot)}`;
                const principal = k === 0;
                const larg = 20 + texto.length * (principal ? 8.6 : 7.8) + (principal ? 28 : 0);
                const el = (
                  <g key={g.codigo}>
                    {principal && <rect x={gx - 2} y={yRank - 90} width={larg} height={30} rx={15} fill={g.cor} opacity={0.12} />}
                    <rect x={gx + (principal ? 12 : 0)} y={yRank - 81} width={12} height={12} rx={3} fill={g.cor} />
                    <text x={gx + (principal ? 32 : 20)} y={yRank - 70} fontSize={principal ? 15 : 14} fontWeight={principal ? 900 : 700} fill={principal ? g.cor : TINTA}>{texto}</text>
                  </g>
                );
                gx += larg + 24;
                return el;
              });
            })()}
            <rect x={COLS[0] - 40} y={yRank - 40} width={COLS[COLS.length - 1] - COLS[0] + 80} height={24} rx={8} fill="#f3f5f8" />
            {r.equipes.map((e, k) => (
              <text key={e.codigo} x={COLS[k]} y={yRank - 23} textAnchor="middle" fontSize={12} fontWeight={800} fill={APAGADO}>{e.nome.replace('Equipe ', 'Eq. ')}</text>
            ))}
            <text x={W - 100} y={yRank - 23} textAnchor="end" fontSize={13} fontWeight={800} fill={APAGADO}>Participação</text>
            {linhasP.map((l, i) => {
              const y = yRank + i * altLinha;
              const w = Math.max(6, (l.dias / maxP) * 260);
              return (
                <g key={l.codigo}>
                  <line x1={100} x2={W - 100} y1={y} y2={y} stroke={LINHA} strokeWidth={1.5} />
                  <text x={100} y={y + 28} fontSize={16} fontWeight={700} fill={TINTA}>{l.rotulo}</text>
                  <rect x={350} y={y + 12} width={260} height={20} rx={6} fill="#f1f4f7" />
                  <rect x={350} y={y + 12} width={w} height={20} rx={6} fill={grupoDaPerdaGeracao(l.codigo).cor} opacity={i === 0 ? 1 : 0.55} />
                  <text x={626} y={y + 28} fontSize={16} fontWeight={800} fill={TINTA}>{`${num(l.dias)} dias`}</text>
                  {l.porEquipe.map((v, k) => (
                    <text key={k} x={COLS[k]} y={y + 28} textAnchor="middle" fontSize={16} fontWeight={v > 0 && v === Math.max(...l.porEquipe) ? 900 : 600} fill={v === 0 ? '#b5bdc8' : v === Math.max(...l.porEquipe) ? grupoDaPerdaGeracao(l.codigo).cor : APAGADO}>{v === 0 ? '—' : num(v)}</text>
                  ))}
                  <text x={W - 100} y={y + 29} textAnchor="end" fontSize={18} fontWeight={900} fill={TINTA}>{pct(l.fracao)}</text>
                </g>
              );
            })}
            <line x1={100} x2={W - 100} y1={yRank + linhasP.length * altLinha} y2={yRank + linhasP.length * altLinha} stroke={LINHA} strokeWidth={1.5} />
            <text x={100} y={yAtivTit} fontSize={16} fontWeight={800} fill={TINTA}>Atividades programadas</text>
            {ativ.map((l, i) => {
              // Até 3 por linha; com menos quadros, eles ocupam a largura toda.
              const nc = Math.min(3, ativ.length);
              const wq = (W - 200 - (nc - 1) * 14) / nc;
              const x = 100 + (i % nc) * (wq + 14);
              const y = yAtivTit + 16 + Math.floor(i / nc) * 98;
              const maxA = Math.max(1, ...ativ.map((a) => a.dias));
              return (
                <g key={l.codigo}>
                  <rect x={x} y={y} width={wq} height={84} rx={12} fill="#f6f8fa" stroke={LINHA} strokeWidth={1.5} />
                  <text x={x + 16} y={y + 34} fontSize={26} fontWeight={900} fill={TINTA}>{num(l.dias)}<tspan fontSize={14} fontWeight={600} fill={APAGADO} dx={6}>dias</tspan></text>
                  <text x={x + wq - 16} y={y + 30} textAnchor="end" fontSize={13} fontWeight={700} fill={APAGADO}>{pct(l.fracao)}</text>
                  <text x={x + 16} y={y + 56} fontSize={14} fontWeight={700} fill={TINTA}>{l.rotulo}</text>
                  <rect x={x + 16} y={y + 66} width={wq - 32} height={5} rx={3} fill="#e3e8ef" />
                  <rect x={x + 16} y={y + 66} width={((wq - 32) * l.dias) / maxA} height={5} rx={3} fill="#8a96a6" />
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
        <text x={W - 616} y={yA + 12} fontSize={16} fontWeight={600} fill={APAGADO}>{r.porSemana ? 'Volume da semana (mil m)' : 'Volume do mês (mil m)'}</text>
        <line x1={W - 380} x2={W - 362} y1={yA + 7} y2={yA + 7} stroke={AZUL} strokeWidth={4} />
        <text x={W - 354} y={yA + 12} fontSize={16} fontWeight={600} fill={APAGADO}>Realizado</text>
        <line x1={W - 240} x2={W - 222} y1={yA + 7} y2={yA + 7} stroke={TINTA} strokeWidth={3} strokeDasharray="5 4" />
        <text x={W - 214} y={yA + 12} fontSize={16} fontWeight={600} fill={APAGADO}>Meta</text>
      </g>
      <Cartao x={60} y={yA + 50} w={W - 120} h={hA} />
      {gradeA.map((v) => (
        <g key={v}>
          <line x1={ax0 - 20} x2={ax1 + 20} y1={ay(v)} y2={ay(v)} stroke={LINHA} strokeWidth={1.5} />
          <text x={ax0 - 30} y={ay(v) + 5} textAnchor="end" fontSize={13} fontWeight={600} fill={APAGADO}>{v === 0 ? '0' : curto(v)}</text>
        </g>
      ))}
      <path d={`M ${axp(0)} ${ay(0)} ${acReal.map((v, i) => `L ${axp(i + 1)} ${ay(v)}`).join(' ')} L ${axp(acReal.length)} ${ay(0)} Z`} fill="url(#ge-area)" />
      {r.meses.map((m, i) => {
        const h = Math.max(3, ayBase - ayMes(m.real));
        const dentro = h >= 30;
        return (
          <g key={`b${i}`}>
            <rect x={axp(i + 1) - largBarra / 2} y={ayBase - h} width={largBarra} height={h} rx={5} fill="#c9d9f3" />
            <text x={axp(i + 1)} y={dentro ? ayBase - 10 : ayBase - h - 6} textAnchor="middle" fontSize={12} fontWeight={800} fill="#2b5aa6">{(m.real / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</text>
          </g>
        );
      })}
      <path d={`M ${axp(0)} ${ay(0)} ${acPlano.map((v, i) => `L ${axp(i + 1)} ${ay(v)}`).join(' ')}`} fill="none" stroke={TINTA} strokeWidth={3} strokeDasharray="6 5" />
      <path d={`M ${axp(0)} ${ay(0)} ${acReal.map((v, i) => `L ${axp(i + 1)} ${ay(v)}`).join(' ')}`} fill="none" stroke={AZUL} strokeWidth={4} strokeLinejoin="round" />
      {acReal.map((v, i) => (
        <g key={i}>
          <circle cx={axp(i + 1)} cy={ay(v)} r={5} fill="#ffffff" stroke={AZUL} strokeWidth={3} />
          <text x={axp(i + 1)} y={ay(v) - 14} textAnchor="middle" fontSize={13} fontWeight={800} fill={v >= acPlano[i] ? VERDE : TINTA}>{curto(v)}</text>
          <text x={axp(i + 1)} y={ay(0) + 30} textAnchor="middle" fontSize={15} fontWeight={600} fill={APAGADO}>{r.meses[i].rotulo}</text>
        </g>
      ))}
      {acReal.length > 0 && (() => {
        const real = acReal[acReal.length - 1];
        const plano = acPlano[acPlano.length - 1];
        const dif = real - plano;
        return (
          <text x={100} y={yA + 96} fontSize={17} fontWeight={600} fill={APAGADO}>
            {'Volume acumulado de '}
            <tspan fontWeight={900} fill={TINTA}>{`${num(real)} m`}</tspan>
            {plano > 0 && <>{' no período, '}<tspan fontWeight={900} fill={dif >= 0 ? VERDE : VERMELHO}>{`${num(Math.abs(dif))} m`}</tspan>{` ${dif >= 0 ? 'acima' : 'abaixo'} da meta acumulada (${num(plano)} m).`}</>}
          </text>
        );
      })()}

      <text x={W - 60} y={H - 24} textAnchor="end" fontSize={14} fontWeight={500} fill={APAGADO}>{`Gerado em ${geradoEm}`}</text>
    </svg>
  );
}

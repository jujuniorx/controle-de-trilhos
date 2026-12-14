import type { RelatorioTrilheiros } from '@/lib/domain/relatorioTrilheiros';
import { CSS_FONTE_INTER_RELATORIO, FAMILIA_INTER_RELATORIO } from '@/components/relatorios/fonteInterRelatorio';

/**
 * Relatório dos trilheiros com visual próprio (cabeçalho grafite e azul aço, linha do tempo dos giros,
 * o que foi levado, curva do ano e resumo por trilheiro). É um SVG só, igual na tela e no PNG.
 */
const W = 1240;
const H = 1860;
// A Inter vai embutida no SVG (fonteInterRelatorio), então a imagem sai igual em qualquer aparelho.
const FONTE = `${FAMILIA_INTER_RELATORIO}, Inter, 'Segoe UI', Arial, Helvetica, sans-serif`;
const AZUL = '#2d74c7';
const AZUL_CLARO = '#5b9be6';
const TINTA = '#0f1720';
const APAGADO = '#5f6b7a';
const LINHA = '#e3e8ef';
const FUNDO = '#f3f5f8';
const ESCURO = '#0d1014';

const num = (n: number, casas = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

function Secao({ y, titulo, sub }: { y: number; titulo: string; sub?: string }) {
  return (
    <>
      <text x={60} y={y} fontSize={30} fontWeight={800} fill={TINTA}>{titulo}</text>
      {sub && <text x={60} y={y + 28} fontSize={17} fontWeight={500} fill={APAGADO}>{sub}</text>}
    </>
  );
}

function Cartao({ x, y, w, h, escuro = false }: { x: number; y: number; w: number; h: number; escuro?: boolean }) {
  return <rect x={x} y={y} width={w} height={h} rx={16} fill={escuro ? ESCURO : '#ffffff'} filter="url(#tr-sombra)" />;
}

export function RelatorioTrilheirosSvg({ m, id, geradoEm }: { m: RelatorioTrilheiros; id: string; geradoEm: string }) {
  const tx0 = 230;
  const tx1 = 1150;
  const X = (p: number) => tx0 + p * (tx1 - tx0);

  // Cartões do topo.
  const cartoes = [
    { rotulo: 'BARRAS ENVIADAS', valor: num(m.barras), unidade: 'TLS', apoio: m.barras === 0 ? 'nenhum giro no período' : `${Math.round((m.descarregadas / m.barras) * 100)}% descarregadas` },
    { rotulo: 'TONELADAS', valor: m.toneladas === null ? '—' : num(m.toneladas), unidade: 't', apoio: `≈ ${num(m.km)} km de trilho` },
    { rotulo: 'GIROS REALIZADOS', valor: num(m.giros), unidade: m.giros === 1 ? 'giro' : 'giros', apoio: m.girosPorTrilheiro },
    { rotulo: 'INTERVALO MÉDIO ENTRE GIROS', valor: m.intervaloMedio === null ? '—' : num(m.intervaloMedio), unidade: 'dias', apoio: 'por trilheiro' },
  ];
  const cw = (W - 120 - 3 * 20) / 4;

  // Linha do tempo.
  const y0 = 500;
  const topo = y0 + 80;
  const alt = 105;

  // O que foi levado.
  const y1 = 1010;
  const bx = 100;
  const bw = W - 200;
  const by = y1 + 90;
  let acumulado = 0;

  // Curva.
  const y2 = 1310;
  const cy0 = y2 + 300;
  const cy1 = y2 + 90;
  // Eixo em 3 passos redondos (ex.: 507 barras → 0, 200, 400, 600).
  const passoCurva = [10, 20, 25, 50, 100, 200, 250, 500, 1000].find((s) => s * 3 >= m.barras * 1.15) ?? Math.ceil((m.barras * 1.15) / 3000) * 1000;
  const topoCurva = passoCurva * 3;
  const CY = (v: number) => cy0 - (v / topoCurva) * (cy0 - cy1);
  const passos = [0, 1, 2, 3].map((k) => passoCurva * k);
  const pontos = [...m.curva, { posicao: m.fimCurva, acumulado: m.barras }];
  const caminho = pontos.map((p, i) => `${i ? 'L' : 'M'}${X(p.posicao).toFixed(1)},${CY(p.acumulado).toFixed(1)}`).join(' ');
  const marcadores = m.curva.filter((_, i) => i > 0 && i % 2 === 0);

  // Resumo por trilheiro.
  const y3 = 1700;
  const rw = (W - 120 - 2 * 20) / 3;

  return (
    <svg id={id} xmlns="http://www.w3.org/2000/svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} fontFamily={FONTE} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <defs>
        <style dangerouslySetInnerHTML={{ __html: CSS_FONTE_INTER_RELATORIO }} />
        <linearGradient id="tr-cabeca" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={ESCURO} />
          <stop offset="1" stopColor="#1c2732" />
        </linearGradient>
        <linearGradient id="tr-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={AZUL} stopOpacity={0.28} />
          <stop offset="1" stopColor={AZUL} stopOpacity={0.02} />
        </linearGradient>
        <filter id="tr-sombra" x="-10%" y="-10%" width="120%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="6" floodColor={ESCURO} floodOpacity={0.08} />
        </filter>
        <filter id="tr-sombra2" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor={ESCURO} floodOpacity={0.18} />
        </filter>
        <clipPath id="tr-barra">
          <rect x={bx} y={by} width={bw} height={44} rx={14} />
        </clipPath>
      </defs>

      <rect width={W} height={H} fill={FUNDO} />

      {/* Cabeçalho */}
      <rect width={W} height={250} fill="url(#tr-cabeca)" />
      {Array.from({ length: 26 }, (_, i) => (
        <rect key={i} x={690 + i * 22} y={150} width={9} height={66} rx={2} fill="#ffffff" opacity={0.05} />
      ))}
      <rect x={680} y={166} width={560} height={7} fill="#ffffff" opacity={0.09} />
      <rect x={680} y={193} width={560} height={7} fill="#ffffff" opacity={0.09} />
      <rect x={60} y={62} width={6} height={26} rx={3} fill={AZUL} />
      <text x={78} y={82} fontSize={17} fontWeight={700} letterSpacing={3} fill="#8fb6e6">USINA DE TRILHOS ZTP · CONTROLE DE TRILHOS</text>
      <text x={58} y={160} fontSize={m.destaqueTitulo.length > 4 ? 66 : 78} fontWeight={900} fill="#ffffff">
        {m.titulo} <tspan fill={AZUL_CLARO}>{m.destaqueTitulo}</tspan>
      </text>
      <text x={60} y={205} fontSize={22} fontWeight={500} fill="#9aa6b4">{m.subtitulo}</text>

      {/* Cartões */}
      {cartoes.map((c, i) => {
        const x = 60 + i * (cw + 20);
        return (
          <g key={c.rotulo}>
            <Cartao x={x} y={280} w={cw} h={150} />
            <rect x={x} y={302} width={4} height={22} rx={2} fill={AZUL} />
            <text x={x + 22} y={320} fontSize={c.rotulo.length > 20 ? 13 : 15} fontWeight={700} letterSpacing={c.rotulo.length > 20 ? 0.6 : 1.5} fill={APAGADO}>{c.rotulo}</text>
            <text x={x + 22} y={380} fontSize={54} fontWeight={900} fill={TINTA}>
              {c.valor}
              <tspan fontSize={22} fontWeight={600} fill={APAGADO} dx={8}>{c.unidade}</tspan>
            </text>
            <text x={x + 22} y={412} fontSize={16} fontWeight={500} fill={APAGADO}>{c.apoio}</text>
          </g>
        );
      })}

      {/* Linha do tempo */}
      <Secao y={y0} titulo="Cronograma de giros" />
      {m.composicao.slice(0, 4).map((c, i, todos) => {
        const larg = todos.slice(0, i).reduce((a, t) => a + 40 + t.rotulo.length * 9, 0);
        const x = W - 60 - todos.reduce((a, t) => a + 40 + t.rotulo.length * 9, 0) + larg;
        return (
          <g key={c.rotulo}>
            <rect x={x} y={y0 - 21} width={16} height={16} rx={4} fill={c.cor} />
            <text x={x + 24} y={y0 - 8} fontSize={16} fontWeight={600} fill={APAGADO}>{c.rotulo}</text>
          </g>
        );
      })}
      <Cartao x={60} y={y0 + 50} w={W - 120} h={400} />
      {m.marcas.map((mc) => (
        <g key={mc.rotulo + mc.posicao}>
          <line x1={X(mc.posicao)} x2={X(mc.posicao)} y1={topo} y2={topo + 3 * alt + 10} stroke={LINHA} strokeWidth={1.5} />
          <text x={X(mc.meio)} y={topo + 3 * alt + 40} textAnchor="middle" fontSize={15} fontWeight={600} fill={APAGADO}>{mc.rotulo}</text>
        </g>
      ))}
      {m.linhas.map((l, r) => {
        const cy = topo + r * alt + alt / 2;
        return (
          <g key={l.trilheiro}>
            {r % 2 === 0 && <rect x={76} y={cy - alt / 2 + 4} width={W - 152} height={alt - 8} rx={12} fill="#f7f9fc" />}
            <rect x={92} y={cy - 22} width={70} height={44} rx={10} fill={ESCURO} />
            <text x={127} y={cy + 8} textAnchor="middle" fontSize={22} fontWeight={900} fill="#ffffff">{l.trilheiro}</text>
            <text x={172} y={cy - 4} fontSize={17} fontWeight={800} fill={TINTA}>{num(l.barras)}</text>
            <text x={172} y={cy + 16} fontSize={13} fontWeight={500} fill={APAGADO}>barras</text>
            <line x1={tx0} x2={tx1} y1={cy} y2={cy} stroke="#c9d3df" strokeWidth={3} strokeDasharray="2 8" strokeLinecap="round" />
            {l.itens.map((it, k) => {
              const x = X(it.posicao);
              const bxi = x - 30;
              const byi = cy - 36;
              let sx = bxi + 8;
              return (
                <g key={k}>
                  <rect x={bxi} y={byi} width={60} height={72} rx={12} fill="#ffffff" filter="url(#tr-sombra2)" />
                  {it.partes.map((pt, j) => {
                    const w = 44 * pt.fracao;
                    const el = <rect key={j} x={sx} y={byi + 8} width={w} height={8} fill={pt.cor} />;
                    sx += w;
                    return el;
                  })}
                  <text x={x} y={byi + 46} textAnchor="middle" fontSize={26} fontWeight={900} fill={TINTA}>{it.barras}</text>
                  <text x={x} y={byi + 64} textAnchor="middle" fontSize={12} fontWeight={600} fill={APAGADO}>{it.data}</text>
                </g>
              );
            })}
          </g>
        );
      })}

      {/* O que foi levado */}
      <Secao y={y1} titulo="Enviado" sub="Composição por perfil (barras e toneladas)" />
      <Cartao x={60} y={y1 + 50} w={W - 120} h={200} />
      {m.composicao.length === 0 ? (
        <rect x={bx} y={by} width={bw} height={44} rx={14} fill={LINHA} />
      ) : (
        <g clipPath="url(#tr-barra)">
          {m.composicao.map((c) => {
            const x = bx + bw * acumulado;
            const w = bw * c.fracao;
            acumulado += c.fracao;
            return (
              <g key={c.rotulo}>
                <rect x={x} y={by} width={w} height={44} fill={c.cor} />
                {w > 52 && <text x={x + w / 2} y={by + 28} textAnchor="middle" fontSize={w > 90 ? 18 : 15} fontWeight={800} fill="#ffffff">{Math.round(c.fracao * 100)}%</text>}
              </g>
            );
          })}
        </g>
      )}
      {m.composicao.slice(0, 3).map((c, i) => {
        const x = bx + i * 360;
        return (
          <g key={c.rotulo}>
            <rect x={x} y={by + 76} width={14} height={14} rx={4} fill={c.cor} />
            <text x={x + 24} y={by + 89} fontSize={17} fontWeight={700} fill={TINTA}>
              {c.rotulo}
              <tspan fontWeight={800} fill={c.cor} dx={8}>{`${Math.round(c.fracao * 100)}%`}</tspan>
            </text>
            <text x={x} y={by + 128} fontSize={32} fontWeight={900} fill={TINTA}>
              {num(c.barras)}
              <tspan fontSize={16} fontWeight={600} fill={APAGADO} dx={6}>{`barras${c.toneladas === null ? '' : ` · ${num(c.toneladas)} t`}`}</tspan>
            </text>
          </g>
        );
      })}

      {/* Curva */}
      <Secao y={y2} titulo={m.marcas.length === 12 ? 'Curva do ano' : 'Curva do mês'} sub="Barras levadas, somadas giro a giro" />
      <Cartao x={60} y={y2 + 50} w={W - 120} h={300} />
      {passos.map((v) => (
        <g key={v}>
          <line x1={tx0} x2={tx1} y1={CY(v)} y2={CY(v)} stroke={LINHA} strokeWidth={1.5} />
          <text x={tx0 - 14} y={CY(v) + 5} textAnchor="end" fontSize={14} fontWeight={600} fill={APAGADO}>{num(v)}</text>
        </g>
      ))}
      {m.marcas.map((mc) => (
        <text key={mc.rotulo + mc.posicao} x={X(mc.meio)} y={cy0 + 28} textAnchor="middle" fontSize={14} fontWeight={600} fill={APAGADO}>{mc.rotulo}</text>
      ))}
      {m.barras > 0 && (
        <>
          <path d={`${caminho} L${X(m.fimCurva).toFixed(1)},${cy0} L${tx0},${cy0} Z`} fill="url(#tr-area)" />
          <path d={caminho} fill="none" stroke={AZUL} strokeWidth={4} strokeLinejoin="round" />
          {marcadores.map((p, i) => (
            <circle key={i} cx={X(p.posicao)} cy={CY(p.acumulado)} r={6} fill="#ffffff" stroke={AZUL} strokeWidth={3.5} />
          ))}
          <rect x={X(m.fimCurva) - 34} y={CY(m.barras) - 54} width={68} height={34} rx={10} fill={ESCURO} />
          <text x={X(m.fimCurva)} y={CY(m.barras) - 31} textAnchor="middle" fontSize={19} fontWeight={900} fill="#ffffff">{num(m.barras)}</text>
        </>
      )}

      {/* Por trilheiro */}
      {m.porTrilheiro.map((t, i) => {
        const x = 60 + i * (rw + 20);
        return (
          <g key={t.trilheiro}>
            <Cartao x={x} y={y3} w={rw} h={96} escuro />
            <text x={x + 24} y={y3 + 42} fontSize={28} fontWeight={900} fill="#ffffff">{t.trilheiro}</text>
            <text x={x + 24} y={y3 + 74} fontSize={14} fontWeight={500} fill="#9aa6b4">
              {`${t.giros} ${t.giros === 1 ? 'giro' : 'giros'}${t.intervalo === null ? '' : ` · intervalo médio de ${t.intervalo} dias`}`}
            </text>
            <text x={x + rw - 24} y={y3 + 44} textAnchor="end" fontSize={30} fontWeight={900} fill={AZUL_CLARO}>
              {num(t.barras)}
              <tspan fontSize={15} fontWeight={600} fill="#9aa6b4" dx={6}>barras</tspan>
            </text>
            <text x={x + rw - 24} y={y3 + 74} textAnchor="end" fontSize={14} fontWeight={700} fill="#9aa6b4">
              {t.toneladas === null ? '' : `${num(t.toneladas)} t`}
            </text>
          </g>
        );
      })}

      <text x={60} y={H - 24} fontSize={14} fontWeight={500} fill={APAGADO}>
        {`Fonte: Controle de Trilhos · Usina de Trilhos ZTP. Dados por data do B.O. Emitido em ${geradoEm}.`}
      </text>
    </svg>
  );
}

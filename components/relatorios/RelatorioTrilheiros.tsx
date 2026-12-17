import type { RelatorioTrilheiros } from '@/lib/domain/relatorioTrilheiros';
import { GRUPOS_MOTIVO, type Justificativas } from '@/lib/domain/motivosTrilheiro';
import { CSS_FONTE_INTER_RELATORIO, FAMILIA_INTER_RELATORIO } from '@/components/relatorios/fonteInterRelatorio';

/**
 * Relatório dos trilheiros com visual próprio (cabeçalho grafite e azul aço, linha do tempo dos giros,
 * o que foi levado, curva do ano e resumo por trilheiro). É um SVG só, igual na tela e no PNG.
 */
const W = 1240;
// A Inter vai embutida no SVG (fonteInterRelatorio), então a imagem sai igual em qualquer aparelho.
const FONTE = `${FAMILIA_INTER_RELATORIO}, Inter, 'Segoe UI', Arial, Helvetica, sans-serif`;
const AZUL = '#1f8f5f'; // cor do trilheiro (verde), como no Mapa da Rumo
const AZUL_CLARO = '#4cc48a';
const TINTA = '#0f1720';
const APAGADO = '#5f6b7a';
const LINHA = '#e3e8ef';
const FUNDO = '#f3f5f8';
const ESCURO = '#0d1014';

const pct = (f: number) => (f > 0 && f < 0.005 ? '<1%' : `${Math.round(f * 100)}%`);
const num = (n: number, casas = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

function Secao({ y, titulo, sub }: { y: number; titulo: string; sub?: string }) {
  return (
    <>
      {/* Sem subtítulo, o título desce para ficar perto do cartão. */}
      <text x={60} y={sub ? y : y + 20} fontSize={30} fontWeight={800} fill={TINTA}>{titulo}</text>
      {sub && <text x={60} y={y + 28} fontSize={17} fontWeight={500} fill={APAGADO}>{sub}</text>}
    </>
  );
}

function Cartao({ x, y, w, h, escuro = false }: { x: number; y: number; w: number; h: number; escuro?: boolean }) {
  return <rect x={x} y={y} width={w} height={h} rx={16} fill={escuro ? ESCURO : '#ffffff'} filter="url(#tr-sombra)" />;
}

export interface VarianteRelatorio {
  /** Onde aparece a divisão das causas por trilheiro. */
  porTrilheiro: 'colunas' | 'cartoes';
  /** Como aparecem as atividades programadas do giro. */
  atividades: 'barra' | 'quadros';
}

export function RelatorioTrilheirosSvg({ m, id, geradoEm, justificativas, variante = { porTrilheiro: 'colunas', atividades: 'quadros' } }: { m: RelatorioTrilheiros; id: string; geradoEm: string; justificativas?: Justificativas | null; variante?: VarianteRelatorio }) {
  const tx0 = 230;
  const tx1 = 1150;
  const X = (p: number) => tx0 + p * (tx1 - tx0);

  // Cartões do topo.
  const cartoes = [
    { rotulo: 'BARRAS ENVIADAS', valor: num(m.barras), unidade: 'TLS', apoio: m.barras === 0 ? 'nenhum giro no período' : `${Math.round((m.descarregadas / m.barras) * 100)}% descarregadas` },
    { rotulo: 'TONELADAS', valor: m.toneladas === null ? '—' : num(m.toneladas), unidade: 't', apoio: `equivalente a ${num(m.km)} km de trilho` },
    { rotulo: 'GIROS REALIZADOS', valor: num(m.giros), unidade: m.giros === 1 ? 'giro' : 'giros', apoio: m.girosPorTrilheiro },
    { rotulo: 'CICLO MÉDIO POR TRILHEIRO', valor: m.intervaloMedio === null ? '—' : num(m.intervaloMedio), unidade: 'dias', apoio: 'entre B.O.s consecutivos' },
  ];
  const cw = (W - 120 - 3 * 20) / 4;

  // Deslocamento vertical das seções (o resumo do período em frases saiu do relatório).
  const DY = 0;

  // Linha do tempo.
  const y0 = 500 + DY;
  const topo = y0 + 80;
  const alt = 105;

  // O que foi levado.
  const y1 = 1010 + DY;
  const bx = 100;
  const bw = W - 200;
  const by = y1 + 90;
  let acumulado = 0;

  // Por que não houve descarga: como os dias foram usados (A), principais problemas por trilheiro (C) e rotina (B).
  const y2 = 1310 + DY;
  const js = justificativas;
  const linhasJ = js?.linhas ?? [];
  const problemas = linhasJ.filter((l) => l.grupo !== 'GIRO' && l.grupo !== 'LIBERADO');
  // Atividades programadas + trilheiro liberado aguardando retirada (nenhum dos dois é indisponibilidade).
  const rotina = linhasJ.filter((l) => l.grupo === 'GIRO' || l.grupo === 'LIBERADO').sort((a, b) => b.dias - a.dias);
  const TOPO = 6;
  const principais = problemas.slice(0, TOPO);
  const resto = problemas.slice(TOPO);
  const linhasRanking = [
    ...principais.map((l) => ({ rotulo: l.rotulo, cor: l.cor, valores: l.porTrilheiro.map((t) => t.dias), total: l.dias })),
    ...(resto.length
      ? [{
          rotulo: `Demais causas (${resto.length})`,
          cor: '#aeb7c3',
          valores: [0, 1, 2].map((k) => resto.reduce((a, l) => a + (l.porTrilheiro[k]?.dias ?? 0), 0)),
          total: resto.reduce((a, l) => a + l.dias, 0),
        }]
      : []),
  ];
  const maxRanking = Math.max(1, ...linhasRanking.map((l) => l.total));
  const diasDescarga = js?.diasComDescarga ?? 0;
  const diasRotina = rotina.reduce((a, l) => a + l.dias, 0);
  // Cartões da rotina: folga da equipe não aparece; manutenção e carregamento viram um só (os dois acontecem na usina).
  const NA_USINA = ['MANUTENCAO_TRILHEIRO', 'CARREGAMENTO_USINA'];
  const rotinaVis = (() => {
    const base = rotina.filter((l) => l.codigo !== 'FOLGA_EQUIPE' && !NA_USINA.includes(l.codigo));
    const usina = rotina.filter((l) => NA_USINA.includes(l.codigo));
    if (usina.length) base.push({ ...usina[0], rotulo: 'Trilheiro na usina', dias: usina.reduce((a, l) => a + l.dias, 0), porTrilheiro: usina[0].porTrilheiro.map((t, k) => ({ ...t, dias: usina.reduce((a, l) => a + (l.porTrilheiro[k]?.dias ?? 0), 0) })) });
    return base.sort((a, b) => b.dias - a.dias);
  })();
  const diasRotinaVis = rotinaVis.reduce((a, l) => a + l.dias, 0);
  const diasProblema = problemas.reduce((a, l) => a + l.dias, 0);
  const diasTotal = diasDescarga + diasRotina + diasProblema;
  // Grupos de causa (só os que tiram dia de descarga), do maior para o menor.
  const gruposProblema = GRUPOS_MOTIVO
    .filter((g) => g.codigo !== 'GIRO' && g.codigo !== 'LIBERADO')
    .map((g) => ({ ...g, dias: problemas.filter((l) => l.grupo === g.codigo).reduce((a, l) => a + l.dias, 0) }))
    .filter((g) => g.dias > 0)
    .sort((a, b) => b.dias - a.dias);
  const grupoPrincipal = gruposProblema[0];
  // Atividades programadas: uma barra só, em tons de cinza, com legenda que quebra linha.
  const CINZAS = ['#7d8896', '#98a2ae', '#b2bac4', '#c8ced6', '#dce1e7', '#e8ecf0'];
  const legendaRotina: { texto: string; cor: string; x: number; linha: number }[] = [];
  {
    let px = 100;
    let linha = 0;
    rotinaVis.forEach((l, i) => {
      const texto = `${l.rotulo} · ${num(l.dias)} dias`;
      const w = 26 + texto.length * 7.6;
      if (px + w > W - 100) { px = 100; linha += 1; }
      legendaRotina.push({ texto, cor: CINZAS[Math.min(i, CINZAS.length - 1)], x: px, linha });
      px += w + 22;
    });
  }
  const linhasLegenda = legendaRotina.length ? legendaRotina[legendaRotina.length - 1].linha + 1 : 0;
  const emColunas = variante.porTrilheiro === 'colunas';
  const emQuadros = variante.atividades === 'quadros';
  // Faixa da disponibilidade (entre a distribuição dos dias e o ranking).
  const temDisp = !!js && js.disponibilidade.diasOperacao > 0;
  const yDisp = y2 + 50 + 196;
  const yTabela = y2 + 50 + 208 + (temDisp ? 325 : 0);
  const yRanking = yTabela + (emColunas ? 104 : 86);
  const alturaLinhaR = 44;
  // Detalhe de "Demais causas": nomes e dias numa linha pequena embaixo, quebrando se não couber.
  const detalheResto: string[] = [];
  {
    let atual = 'Inclui:';
    for (const l of resto) {
      const item = `${l.rotulo} ${num(l.dias)}`;
      const tentativa = atual === 'Inclui:' ? `${atual} ${item}` : atual ? `${atual}  ·  ${item}` : item;
      if (atual && tentativa.length * 6.3 > W - 200) { detalheResto.push(atual); atual = item; } else atual = tentativa;
    }
    if (atual && atual !== 'Inclui:') detalheResto.push(atual);
  }
  // Fatores que pesaram em dias com outro motivo principal (ex.: chuva num dia de descarga atrasada).
  const notasAgravante = (js?.agravantes ?? []).slice(0, 2).map((a) =>
    `${a.rotulo} também pesou em outros ${num(a.dias)} ${a.dias === 1 ? 'dia' : 'dias'}, nos quais o motivo principal foi outro.`);
  const linhasNota = [...detalheResto, ...notasAgravante];
  const extraResto = linhasNota.length ? linhasNota.length * 20 + 12 : 0;
  const yFimRanking = yRanking + linhasRanking.length * alturaLinhaR + extraResto;
  const yRotina = yFimRanking + 34;
  const colsRotina = Math.min(3, Math.max(1, rotinaVis.length));
  const linhasRotina = Math.ceil(rotinaVis.length / colsRotina);
  const alturaRotina = emQuadros ? 16 + linhasRotina * 84 + (linhasRotina - 1) * 14 + 18 : 70 + linhasLegenda * 26 + 12;
  const alturaJ = !js || diasTotal === 0 ? 120 : yRotina + alturaRotina - (y2 + 50);
  // Ranking: rótulo | barra | dias | (E40 E42 E46) | %
  const XB = 360;
  const WB = emColunas ? 330 : 540;
  const COLS = [820, 895, 970];
  // Principal causa de cada trilheiro (para os cartões, na variante 'cartoes').
  const causaPrincipal = [0, 1, 2].map((k) => {
    const top = [...problemas].sort((a, b) => (b.porTrilheiro[k]?.dias ?? 0) - (a.porTrilheiro[k]?.dias ?? 0))[0];
    return top && (top.porTrilheiro[k]?.dias ?? 0) > 0 ? { rotulo: top.rotulo, cor: top.cor, dias: top.porTrilheiro[k].dias } : null;
  });
  const comCausaNoCartao = !emColunas && !!js && diasTotal > 0;
  const hCartaoT = comCausaNoCartao ? 156 : 96;

  // Resumo por trilheiro.
  // Sem motivos lançados no período, a seção de indisponibilidade não aparece (e os cartões sobem).
  const semJustificativas = !js || diasTotal === 0;
  const y3 = semJustificativas ? y2 : y2 + 50 + alturaJ + 40;
  const H = y3 + hCartaoT + 70;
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
          <rect x={bx} y={by + 14} width={bw} height={16} rx={6} />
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
      <text x={78} y={82} fontSize={17} fontWeight={700} letterSpacing={3} fill="#9fdcbc">USINA DE TRILHOS ZTP · CONTROLE DE TRILHOS</text>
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
            <rect x={x} y={y0 - 1} width={16} height={16} rx={4} fill={c.cor} />
            <text x={x + 24} y={y0 + 12} fontSize={16} fontWeight={600} fill={APAGADO}>{c.rotulo}</text>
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
              const bxi = x - 33;
              const temSaida = it.partida !== null;
              const byi = temSaida ? cy - 44 : cy - 36;
              let sx = bxi + 8;
              return (
                <g key={k}>
                  <rect x={bxi} y={byi} width={66} height={temSaida ? 88 : 72} rx={12} fill="#ffffff" filter="url(#tr-sombra2)" />
                  {it.partes.map((pt, j) => {
                    const w = 50 * pt.fracao;
                    const el = <rect key={j} x={sx} y={byi + 8} width={w} height={8} fill={pt.cor} />;
                    sx += w;
                    return el;
                  })}
                  <text x={x} y={byi + 46} textAnchor="middle" fontSize={26} fontWeight={900} fill={TINTA}>{it.barras}</text>
                  <text x={x} y={byi + 64} textAnchor="middle" fontSize={10.5} fontWeight={600} fill={APAGADO}>{`B.O. ${it.data}`}</text>
                  {temSaida && (
                    <text x={x} y={byi + 80} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#2e9e5b">{`Saída ${it.partida}`}</text>
                  )}
                </g>
              );
            })}
          </g>
        );
      })}

      {/* O que foi levado */}
      <Secao y={y1} titulo="Material enviado por perfil" />
      <Cartao x={60} y={y1 + 50} w={W - 120} h={200} />
      {m.composicao.length === 0 ? (
        <rect x={bx} y={by + 14} width={bw} height={16} rx={6} fill={LINHA} />
      ) : (
        <g>
          {m.composicao.map((c) => {
            const x = bx + bw * acumulado;
            const w = bw * c.fracao;
            acumulado += c.fracao;
            return (
              <g key={c.rotulo}>
                {/* Barra fina só com a proporção; a % fica na legenda embaixo. */}
                <rect x={x} y={by + 14} width={Math.max(0, w - 4)} height={16} rx={6} fill={c.cor} />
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

      {/* Por que não houve descarga */}
      {!semJustificativas && (
        <>
          <Secao y={y2} titulo="Disponibilidade para descarga" />
          <Cartao x={60} y={y2 + 50} w={W - 120} h={alturaJ} />
          {/* A: como os dias foram usados */}
          <text x={100} y={y2 + 94} fontSize={18} fontWeight={800} fill={TINTA}>Distribuição dos dias no período</text>
          <text x={W - 100} y={y2 + 94} textAnchor="end" fontSize={14} fontWeight={600} fill={APAGADO}>Total consolidado E40, E42 e E46</text>
          {(() => {
            const partes = [
              { rotulo: 'Descarga', dias: diasDescarga, cor: AZUL, apoio: 'com descarga' },
              { rotulo: 'Atividades programadas', dias: diasRotina, cor: '#aeb7c3', apoio: 'em atividades programadas' },
              { rotulo: 'Indisponibilidade', dias: diasProblema, cor: '#d9644a', apoio: 'indisponível' },
            ];
            const bw = W - 200;
            let x = 100;
            return partes.map((p, i) => {
              const w = (bw * p.dias) / diasTotal;
              const el = (
                <g key={p.rotulo}>
                  {/* Barra fina só para dar a proporção; os números ficam embaixo, sem repetir dentro da barra. */}
                  <rect x={x} y={y2 + 110} width={Math.max(0, w - 4)} height={16} rx={6} fill={p.cor} />
                  {/* O número principal é a porcentagem; os dias vêm como média por trilheiro (a soma dos 3 assusta). */}
                  <rect x={100 + i * 350} y={y2 + 146} width={4} height={68} rx={2} fill={p.cor} />
                  <text x={116 + i * 350} y={y2 + 172} fontSize={30} fontWeight={900} fill={TINTA}>{pct(p.dias / diasTotal)}</text>
                  <text x={116 + i * 350} y={y2 + 193} fontSize={15} fontWeight={700} fill={TINTA}>{p.apoio}</text>
                  <text x={116 + i * 350} y={y2 + 212} fontSize={13} fontWeight={500} fill={APAGADO}>{`média de ${num(Math.round(p.dias / 3))} dias por trilheiro`}</text>
                </g>
              );
              x += w;
              return el;
            });
          })()}

          {/* Disponibilidade operacional: índice por trilheiro e origem da indisponibilidade */}
          {temDisp && js && (() => {
            const d = js.disponibilidade;
            const perdas = d.propria + d.externa;
            const fI = perdas ? d.propria / perdas : 0;
            const wb = W - 200;
            const wq = (W - 200 - 40) / 3;
            const yO = yDisp + 222;
            return (
              <g>
                <line x1={100} x2={W - 100} y1={yDisp} y2={yDisp} stroke={LINHA} strokeWidth={1.5} />
                <text x={100} y={yDisp + 44} fontSize={16} fontWeight={800} fill={TINTA}>Disponibilidade operacional da equipe</text>
                <text x={W - 100} y={yDisp + 44} textAnchor="end" fontSize={13} fontWeight={600} fill={APAGADO}>{`Índice consolidado ${num(d.fracao * 100, 1)}%`}</text>
                {d.porTrilheiro.map((t, k) => {
                  const x = 100 + k * (wq + 20);
                  return (
                    <g key={t.trilheiro}>
                      <rect x={x} y={yDisp + 60} width={wq} height={120} rx={14} fill="#f4f6f9" stroke={LINHA} />
                      <text x={x + 20} y={yDisp + 88} fontSize={13} fontWeight={700} fill={APAGADO}>{`TRILHEIRO ${t.trilheiro}`}</text>
                      <text x={x + 20} y={yDisp + 126} fontSize={32} fontWeight={900} fill={TINTA}>{`${num(t.fracao * 100, 1)}%`}</text>
                      <rect x={x + 20} y={yDisp + 138} width={wq - 40} height={6} rx={3} fill="#e1e6ec" />
                      <rect x={x + 20} y={yDisp + 138} width={(wq - 40) * t.fracao} height={6} rx={3} fill="#2e9e5b" />
                      <text x={x + 20} y={yDisp + 164} fontSize={12} fontWeight={600} fill={APAGADO}>{`${num(t.diasOperacao)} dias operacionais`}</text>
                      <text x={x + wq - 20} y={yDisp + 164} textAnchor="end" fontSize={12} fontWeight={700} fill={t.propria ? '#d9644a' : APAGADO}>{`${num(t.propria)} ${t.propria === 1 ? 'dia' : 'dias'} de parada interna`}</text>
                    </g>
                  );
                })}
                <text x={100} y={yO} fontSize={16} fontWeight={800} fill={TINTA}>Origem da indisponibilidade</text>
                <rect x={100} y={yO + 14} width={Math.max(4, wb * fI)} height={14} rx={5} fill="#d9644a" />
                <rect x={100 + wb * fI + 4} y={yO + 14} width={Math.max(0, wb * (1 - fI) - 4)} height={14} rx={5} fill="#aeb7c3" />
                <text x={100} y={yO + 50} fontSize={14} fontWeight={700} fill="#d9644a">{`Interna · ${num(d.propria)} dias (${pct(fI)})`}</text>
                <text x={W - 100} y={yO + 50} textAnchor="end" fontSize={14} fontWeight={700} fill={APAGADO}>{`Externa · ${num(d.externa)} dias (${pct(1 - fI)})`}</text>
                <text x={100} y={yO + 72} fontSize={12} fontWeight={500} fill={APAGADO}>Interna: avaria do trilheiro, treinamento da equipe e equipe alocada em outro trilheiro. Externa: circulação, programação, locomotiva, maquinista e clima.</text>
                <text x={100} y={yO + 90} fontSize={12} fontStyle="italic" fill={APAGADO}>Índice = 1 − dias de indisponibilidade interna ÷ dias operacionais (exclui folgas e fins de semana sem intervalo).</text>
              </g>
            );
          })()}

          {/* C: causas em ranking, com a conclusão em cima */}
          <text x={100} y={yTabela + 22} fontSize={18} fontWeight={800} fill={TINTA}>Principais causas de indisponibilidade</text>
          {(() => {
            let gx = 100;
            // Só grupos que aparecem em alguma linha do ranking (os que caem só em "Demais causas" ficam de fora).
            const visiveis = new Set(principais.map((l) => l.grupo));
            return gruposProblema.filter((g) => visiveis.has(g.codigo)).map((g, k) => {
              const texto = `${g.rotulo} ${pct(g.dias / Math.max(1, diasProblema))}`;
              const principal = k === 0;
              const larg = 20 + texto.length * (principal ? 8.6 : 7.8) + (principal ? 28 : 0);
              const el = (
                <g key={g.codigo}>
                  {principal && <rect x={gx - 2} y={yTabela + 38} width={larg} height={30} rx={15} fill={g.cor} opacity={0.12} />}
                  <rect x={gx + (principal ? 12 : 0)} y={yTabela + 47} width={12} height={12} rx={3} fill={g.cor} />
                  <text x={gx + (principal ? 32 : 20)} y={yTabela + 58} fontSize={principal ? 15 : 14} fontWeight={principal ? 900 : 700} fill={principal ? g.cor : TINTA}>{texto}</text>
                </g>
              );
              gx += larg + 24;
              return el;
            });
          })()}
          {emColunas && (
            <>
              <rect x={COLS[0] - 40} y={yRanking - 30} width={COLS[2] - COLS[0] + 80} height={24} rx={8} fill="#f3f5f8" />
              {['E40', 'E42', 'E46'].map((t, k) => (
                <text key={t} x={COLS[k]} y={yRanking - 13} textAnchor="middle" fontSize={13} fontWeight={800} fill={APAGADO}>{t}</text>
              ))}
              <text x={W - 100} y={yRanking - 13} textAnchor="end" fontSize={13} fontWeight={800} fill={APAGADO}>Participação</text>
            </>
          )}
          {linhasRanking.map((l, i) => {
            const y = yRanking + i * alturaLinhaR;
            const w = Math.max(6, (l.total / maxRanking) * WB);
            const outros = l.rotulo.startsWith('Demais causas');
            return (
              <g key={l.rotulo}>
                <line x1={100} x2={W - 100} y1={y} y2={y} stroke={LINHA} strokeWidth={1.5} />
                <text x={100} y={y + 28} fontSize={16} fontWeight={700} fill={outros ? APAGADO : TINTA}>{l.rotulo}</text>
                <rect x={XB} y={y + 12} width={WB} height={20} rx={6} fill="#f1f4f7" />
                <rect x={XB} y={y + 12} width={w} height={20} rx={6} fill={l.cor} opacity={i === 0 ? 1 : 0.55} />
                <text x={XB + WB + 16} y={y + 28} fontSize={16} fontWeight={800} fill={TINTA}>{`${num(l.total)} dias`}</text>
                {emColunas && l.valores.map((v, k) => {
                  const maior = v > 0 && v === Math.max(...l.valores);
                  return (
                    <text key={k} x={COLS[k]} y={y + 28} textAnchor="middle" fontSize={16} fontWeight={maior ? 900 : 600} fill={v === 0 ? '#b5bdc8' : maior ? (outros ? APAGADO : l.cor) : APAGADO}>
                      {v === 0 ? '—' : num(v)}
                    </text>
                  );
                })}
                <text x={W - 100} y={y + 29} textAnchor="end" fontSize={18} fontWeight={900} fill={TINTA}>{pct(l.total / Math.max(1, diasProblema))}</text>
              </g>
            );
          })}
          {linhasNota.map((t, k) => (
            <text key={k} x={100} y={yRanking + linhasRanking.length * alturaLinhaR + 10 + k * 20} fontSize={13} fontWeight={500} fill={APAGADO} fontStyle={k >= detalheResto.length ? 'italic' : undefined}>{t}</text>
          ))}
          <line x1={100} x2={W - 100} y1={yFimRanking} y2={yFimRanking} stroke={LINHA} strokeWidth={1.5} />

          {/* B: rotina do giro, uma barra só, como contexto */}
          <text x={100} y={yRotina} fontSize={16} fontWeight={800} fill={TINTA}>Atividades programadas do giro</text>
          {!emQuadros && (
            <>
          {(() => {
            let bx = 100;
            const larg = W - 200;
            return rotinaVis.map((l, i) => {
              const w = (l.dias / Math.max(1, diasRotinaVis)) * larg;
              const el = (
                <g key={l.codigo}>
                  <rect x={bx} y={yRotina + 16} width={Math.max(0, w - 3)} height={26} rx={6} fill={CINZAS[Math.min(i, CINZAS.length - 1)]} />
                  {w > 44 && (
                    <text x={bx + (w - 3) / 2} y={yRotina + 34} textAnchor="middle" fontSize={13} fontWeight={800} fill={i < 2 ? '#ffffff' : TINTA}>{pct(l.dias / Math.max(1, diasRotinaVis))}</text>
                  )}
                </g>
              );
              bx += w;
              return el;
            });
          })()}
          {legendaRotina.map((g) => (
            <g key={g.texto}>
              <rect x={g.x} y={yRotina + 58 + g.linha * 26} width={12} height={12} rx={3} fill={g.cor} />
              <text x={g.x + 20} y={yRotina + 69 + g.linha * 26} fontSize={14} fontWeight={600} fill={APAGADO}>{g.texto}</text>
            </g>
          ))}
            </>
          )}
          {emQuadros && (() => {
            const n = colsRotina;
            const gap = 14;
            const wq = (W - 200 - gap * (n - 1)) / n;
            const maxR = Math.max(1, ...rotinaVis.map((l) => l.dias));
            return rotinaVis.map((l, i) => {
              const x = 100 + (i % n) * (wq + gap);
              const y = yRotina + 16 + Math.floor(i / n) * (84 + 14);
              return (
                <g key={l.codigo}>
                  <rect x={x} y={y} width={wq} height={84} rx={12} fill="#f6f8fa" stroke={LINHA} strokeWidth={1.2} />
                  <text x={x + 16} y={y + 34} fontSize={26} fontWeight={900} fill={TINTA}>
                    {num(l.dias)}
                    <tspan fontSize={14} fontWeight={600} fill={APAGADO} dx={5}>dias</tspan>
                  </text>
                  <text x={x + wq - 16} y={y + 32} textAnchor="end" fontSize={13} fontWeight={800} fill={APAGADO}>{pct(l.dias / Math.max(1, diasRotinaVis))}</text>
                  <text x={x + 16} y={y + 56} fontSize={n <= 3 ? 14 : l.rotulo.length > 24 ? 12 : 13} fontWeight={700} fill={TINTA}>{l.rotulo}</text>
                  <rect x={x + 16} y={y + 66} width={wq - 32} height={6} rx={3} fill="#e3e8ef" />
                  <rect x={x + 16} y={y + 66} width={Math.max(6, ((wq - 32) * l.dias) / maxR)} height={6} rx={3} fill="#8a96a6" />
                </g>
              );
            });
          })()}
        </>
      )}

      {/* Por trilheiro */}
      {m.porTrilheiro.map((t, i) => {
        const x = 60 + i * (rw + 20);
        return (
          <g key={t.trilheiro}>
            <Cartao x={x} y={y3} w={rw} h={hCartaoT} escuro />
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
            {comCausaNoCartao && causaPrincipal[i] && (
              <>
                <line x1={x + 24} x2={x + rw - 24} y1={y3 + 94} y2={y3 + 94} stroke="#2a3441" strokeWidth={1.2} />
                <text x={x + 24} y={y3 + 116} fontSize={12} fontWeight={700} fill="#9aa6b4" letterSpacing={1}>PRINCIPAL CAUSA</text>
                <rect x={x + 24} y={y3 + 127} width={10} height={10} rx={2} fill={causaPrincipal[i]!.cor} />
                <text x={x + 42} y={y3 + 137} fontSize={15} fontWeight={800} fill="#ffffff">{causaPrincipal[i]!.rotulo}</text>
                <text x={x + rw - 24} y={y3 + 137} textAnchor="end" fontSize={14} fontWeight={700} fill="#9aa6b4">{`${num(causaPrincipal[i]!.dias)} dias`}</text>
              </>
            )}
          </g>
        );
      })}

      <text x={60} y={H - 24} fontSize={14} fontWeight={500} fill={APAGADO}>
        {`Fonte: Controle de Trilhos – Usina de Trilhos ZTP. Dados apurados pela data do B.O. Emitido em ${geradoEm}.`}
      </text>
    </svg>
  );
}

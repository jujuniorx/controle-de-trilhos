import { afastarRotulos } from '@/lib/domain/curvaAno';
import {
  calcularLayout,
  corDaEscala,
  diaDoAno,
  diasDoAno,
  formatarBarra,
  formatarNumero,
  type Calor,
  type Curva,
  type Destaque,
  type ModeloRelatorio,
  type Parada,
  type SecaoUnidades,
} from '@/lib/domain/modeloRelatorio';
import {
  ALT,
  AREA,
  COR_BARRA,
  COR_BOM,
  COR_CARTAO,
  COR_CELULA_VAZIA,
  COR_FUNDO,
  COR_GRADE,
  COR_META,
  COR_META_TEXTO,
  COR_PARADA,
  COR_PERDA,
  COR_REAL,
  COR_SUAVE,
  COR_TEXTO,
  ESPACO_CARTOES,
  FONTE,
  LARGURA,
  MARGEM,
  MESES_CURTOS_CAP,
  TAM,
} from '@/lib/domain/tokensRelatorio';

/**
 * Desenha qualquer relatório em imagem a partir de um ModeloRelatorio. Um SVG só, o mesmo na tela e no PNG.
 * Todas as medidas, cores e fontes vêm de lib/domain/tokensRelatorio.ts.
 */
export function ModeloRelatorioSvg({ m }: { m: ModeloRelatorio }) {
  const L = calcularLayout(m);
  return (
    <svg
      id={m.id}
      xmlns="http://www.w3.org/2000/svg"
      width={LARGURA}
      height={L.altura}
      viewBox={`0 0 ${LARGURA} ${L.altura}`}
      role="img"
      aria-label={`Relatório ${m.titulo}, ${m.subtitulo}`}
      fontFamily={FONTE}
      style={{ display: 'block', width: '100%', height: 'auto' }}
    >
      <rect x={0} y={0} width={LARGURA} height={L.altura} fill={COR_FUNDO} />

      <Cabecalho titulo={m.titulo} subtitulo={m.subtitulo} />
      <CartoesDestaque y={L.yDestaques} destaques={m.destaques} />
      {m.notaDestaques && L.yNotaDestaques !== null && (
        <text x={MARGEM} y={L.yNotaDestaques} fontSize={TAM.notaCartoes} fill={COR_SUAVE}>{m.notaDestaques}</text>
      )}

      {m.secao && L.secao && <SecaoPorUnidade secao={m.secao} layout={L.secao} porMes={m.porMes} />}
      {L.obs && L.obs.linhas.length > 0 && <CaixaObservacao y={L.obs.y} altura={L.obs.altura} linhas={L.obs.linhas} />}
      {m.calor && L.calor && <MapaCalor calor={m.calor} layout={L.calor} />}
      {m.curva && L.curva && <CurvaDoAno curva={m.curva} layout={L.curva} />}

      <Rodape y={L.altura - 26} fonte={m.fonte} geradoEm={m.geradoEm} />
    </svg>
  );
}

function Cabecalho({ titulo, subtitulo }: { titulo: string; subtitulo: string }) {
  return (
    <>
      <text x={MARGEM} y={70} fontSize={TAM.titulo} fontWeight={700} fill={COR_TEXTO}>{titulo}</text>
      <text x={MARGEM} y={112} fontSize={TAM.subtitulo} fill={COR_SUAVE}>{subtitulo}</text>
    </>
  );
}

const COR_DETALHE = { neutro: COR_SUAVE, bom: COR_BOM, ruim: COR_PERDA } as const;

function CartoesDestaque({ y, destaques }: { y: number; destaques: Destaque[] }) {
  const n = Math.max(1, destaques.length);
  const largura = (AREA - (n - 1) * ESPACO_CARTOES) / n;
  return (
    <>
      {destaques.map((d, i) => {
        const x = MARGEM + i * (largura + ESPACO_CARTOES);
        // Valor e unidade grandes demais para o cartão: o valor encolhe até caber.
        const estimado = d.valor.length * TAM.destaqueValor * 0.58 + (d.unidade ? 10 + d.unidade.length * TAM.destaqueUnidade * 0.55 : 0);
        const folga = largura - 44;
        const tamanho = estimado > folga ? Math.max(30, Math.floor(TAM.destaqueValor * (folga / estimado))) : TAM.destaqueValor;
        return (
          <g key={d.rotulo + i}>
            <rect x={x} y={y} width={largura} height={ALT.destaques} rx={14} fill={COR_CARTAO} />
            <text x={x + 22} y={y + 38} fontSize={TAM.destaqueRotulo} fontWeight={700} fill={COR_SUAVE}>{d.rotulo.toUpperCase()}</text>
            <text x={x + 22} y={y + 96} fontSize={tamanho} fontWeight={700} fill={COR_TEXTO}>
              {d.valor}
              {d.unidade && <tspan dx={10} fontSize={TAM.destaqueUnidade} fontWeight={400} fill={COR_SUAVE}>{d.unidade}</tspan>}
            </text>
            <text x={x + 22} y={y + 124} fontSize={TAM.destaqueDetalhe} fontWeight={d.negrito ? 700 : 400} fill={COR_DETALHE[d.tom ?? 'neutro']}>{d.detalhe}</text>
          </g>
        );
      })}
    </>
  );
}

function SecaoPorUnidade({ secao, layout, porMes }: { secao: SecaoUnidades; layout: NonNullable<ReturnType<typeof calcularLayout>['secao']>; porMes: boolean }) {
  const { yTitulo, yCartoes, colunas, yNotaEscala } = layout;
  const larguraCartao = (AREA - (colunas - 1) * ESPACO_CARTOES) / colunas;
  const xLegenda0 = MARGEM + Math.max(560, Math.round(secao.titulo.length * 15.5 + 60));
  let xLeg = xLegenda0;
  return (
    <>
      <text x={MARGEM} y={yTitulo} fontSize={TAM.secao} fontWeight={700} fill={COR_TEXTO}>{secao.titulo}</text>
      {secao.legenda.map((item) => {
        const x = xLeg;
        xLeg += Math.round(56 + item.rotulo.length * 10.7);
        return (
          <g key={item.rotulo}>
            <rect x={x} y={yTitulo - 19} width={18} height={18} rx={4} fill={item.cor} />
            <text x={x + 28} y={yTitulo - 3} fontSize={19} fill={COR_SUAVE}>{item.rotulo}</text>
          </g>
        );
      })}

      {secao.unidades.map((u, k) => {
        const col = k % colunas;
        const linha = Math.floor(k / colunas);
        const x = MARGEM + col * (larguraCartao + ESPACO_CARTOES);
        const y = yCartoes + linha * (ALT.cartaoUnidade + ESPACO_CARTOES);
        const yBase = y + 300;
        const alturaMax = 160;
        const meses = u.barras.length;
        // Escala própria de cada unidade: a barra mais alta ocupa a altura máxima.
        const maior = Math.max(1, ...u.barras.map((b) => b.bom + b.ruim));
        const slot = (larguraCartao - 32) / Math.max(1, meses);
        const largBarra = Math.max(10, Math.min(34, slot * 0.6));
        const xDe = (i: number) => x + 16 + i * slot + slot / 2;
        const textoBarra = (v: number) => formatarBarra(v, secao.casas);
        const maiorTexto = Math.max(1, ...u.barras.flatMap((b) => [b.bom, b.ruim]).filter((v) => v > 0).map((v) => textoBarra(v).length));
        // Números maiores encolhem para caber na barra; sem espaço nenhum, só as barras mais altas levam número.
        const tamanho = Math.max(12, Math.min(18, Math.floor((slot * 1.05) / (maiorTexto * 0.58))));
        const cabeTudo = slot >= maiorTexto * tamanho * 0.58 * 0.9;
        const comNumero = (b: { bom: number; ruim: number }) => cabeTudo || b.bom + b.ruim >= maior * 0.7;
        return (
          <g key={u.nome}>
            <rect x={x} y={y} width={larguraCartao} height={ALT.cartaoUnidade} rx={14} fill={COR_CARTAO} />
            <text x={x + 20} y={y + 46} fontSize={TAM.unidadeNome} fontWeight={700} fill={COR_TEXTO}>{u.nome}</text>
            <text x={x + 20} y={y + 76} fontSize={TAM.unidadeResumo} fill={COR_SUAVE}>{u.resumo}</text>
            {u.parada && porMes && <FaixaParadaBarras parada={u.parada} xInicio={x + 16} slot={slot} yBase={yBase} alturaMax={alturaMax} />}
            <line x1={x + 16} x2={x + larguraCartao - 16} y1={yBase} y2={yBase} stroke={COR_GRADE} strokeWidth={2} />
            {u.barras.map((b, i) => {
              const hs = (b.bom / maior) * alturaMax;
              const hp = (b.ruim / maior) * alturaMax;
              const topoBom = yBase - hs;
              const topoPilha = topoBom - hp;
              const cx = xDe(i);
              return (
                <g key={b.rotulo + i}>
                  <rect x={cx - largBarra / 2} y={topoBom} width={largBarra} height={Math.max(0, hs)} rx={3} fill={COR_BARRA} />
                  <rect x={cx - largBarra / 2} y={topoPilha} width={largBarra} height={Math.max(0, hp)} rx={3} fill={COR_PERDA} />
                  {(porMes || i % 5 === 0) && (
                    <text x={cx} y={yBase + 28} fontSize={TAM.rotuloEixo} textAnchor="middle" fill={COR_SUAVE}>
                      {/* Cartão estreito: só a inicial do mês, senão os nomes grudam. */}
                      {porMes && slot < 36 ? b.curto.charAt(0) : b.curto}
                    </text>
                  )}
                </g>
              );
            })}
            {/* Números das barras: quando o de uma barra encosta no da vizinha, ele se afasta. */}
            {afastarRotulos(
              // Primeiro os números da parte boa (ficam no lugar), depois os da ruim (se afastam se preciso).
              u.barras
                .flatMap((b, i) => {
                  if (!comNumero(b)) return [];
                  const topoPilha = yBase - ((b.bom + b.ruim) / maior) * alturaMax;
                  const cx = xDe(i);
                  const lista: { chave: string; cor: string; x: number; y: number; ancora: 'middle'; texto: string; tamanho: number }[] = [];
                  if (b.bom > 0) lista.push({ chave: `${i}-s`, cor: COR_TEXTO, x: cx, y: topoPilha - 6, ancora: 'middle', texto: textoBarra(b.bom), tamanho });
                  if (b.ruim > 0) lista.push({ chave: `${i}-p`, cor: COR_PERDA, x: cx, y: topoPilha - (b.bom > 0 ? 28 : 6), ancora: 'middle', texto: textoBarra(b.ruim), tamanho });
                  return lista;
                })
                .sort((a, b) => Number(a.cor === COR_PERDA) - Number(b.cor === COR_PERDA)),
              { yMin: y + 88, yMax: yBase - 4 },
              // Números de cores diferentes lado a lado parecem um só ("199 6"): pedem mais distância.
              (novo, posto) => (novo.cor === posto.cor ? 3 : 10),
            ).map((rt) => (
              <text key={rt.chave} x={rt.x} y={rt.y} fontSize={rt.tamanho} fontWeight={700} textAnchor="middle" fill={rt.cor} stroke={COR_CARTAO} strokeWidth={4} paintOrder="stroke">
                {rt.texto}
              </text>
            ))}
          </g>
        );
      })}
      <text x={MARGEM} y={yNotaEscala} fontSize={TAM.nota} fill={COR_SUAVE}>{secao.notaEscala}</text>
    </>
  );
}

function FaixaParadaBarras({ parada, xInicio, slot, yBase, alturaMax }: { parada: Parada; xInicio: number; slot: number; yBase: number; alturaMax: number }) {
  const xMes = (mes: number, dia: number) => {
    const dias = new Date(Date.UTC(parada.ano, mes, 0)).getUTCDate();
    return xInicio + (mes - 1 + (dia - 1) / dias) * slot;
  };
  const x0 = xMes(parada.deMes, parada.deDia);
  const x1 = xMes(parada.ateMes, parada.ateDia);
  return (
    <g>
      <rect x={x0} y={yBase - alturaMax - 40} width={x1 - x0} height={alturaMax + 40} fill={COR_PARADA} />
      <text x={(x0 + x1) / 2} y={yBase - 14} fontSize={16} fontWeight={700} textAnchor="middle" fill={COR_SUAVE}>{parada.rotulo}</text>
    </g>
  );
}

function CaixaObservacao({ y, altura, linhas }: { y: number; altura: number; linhas: string[] }) {
  return (
    <g>
      <rect x={MARGEM} y={y} width={AREA} height={altura} rx={14} fill={COR_CARTAO} />
      <text x={MARGEM + 22} y={y + 32} fontSize={17} fontWeight={700} fill={COR_SUAVE}>OBSERVAÇÃO</text>
      {linhas.map((texto, i) => (
        <text key={i} x={MARGEM + 22} y={y + 62 + i * 26} fontSize={18} fill={COR_TEXTO}>{texto}</text>
      ))}
    </g>
  );
}

function MapaCalor({ calor, layout }: { calor: Calor; layout: NonNullable<ReturnType<typeof calcularLayout>['calor']> }) {
  const { yTitulo, yMeses, y: yMapa, yLegenda } = layout;
  const colunaRotulo = 110;
  const n = Math.max(1, calor.colunas.length);
  const larguraCelula = (AREA - colunaRotulo) / n;
  // Dias do mês (31 colunas): célula estreita, número menor.
  const tamanhoCelula = larguraCelula < 44 ? 13 : 18;
  const { intensidades, rotulos, texto } = calor.legenda;
  return (
    <>
      <text x={MARGEM} y={yTitulo} fontSize={TAM.secao} fontWeight={700} fill={COR_TEXTO}>{calor.titulo}</text>
      {calor.colunas.map((c, i) => (
        <text key={c + i} x={MARGEM + colunaRotulo + i * larguraCelula + larguraCelula / 2} y={yMeses} fontSize={larguraCelula < 44 ? 13 : 17} fontWeight={600} textAnchor="middle" fill={COR_SUAVE}>
          {c}
        </text>
      ))}
      {calor.linhas.map((linha, k) => (
        <g key={linha.nome}>
          <text x={MARGEM} y={yMapa + k * ALT.celulaCalor + ALT.celulaCalor / 2 + 7} fontSize={Math.min(21, Math.floor(100 / (linha.nome.length * 0.62)))} fontWeight={700} fill={COR_TEXTO}>{linha.nome}</text>
          {linha.celulas.map((c, i) => {
            const x = MARGEM + colunaRotulo + i * larguraCelula;
            const y = yMapa + k * ALT.celulaCalor;
            const cor = c === null ? COR_CELULA_VAZIA : corDaEscala(calor.escala, c.intensidade);
            return (
              <g key={i}>
                <rect x={x + 2} y={y + 3} width={larguraCelula - 4} height={ALT.celulaCalor - 6} rx={7} fill={cor} />
                <text x={x + larguraCelula / 2} y={y + ALT.celulaCalor / 2 + 6} fontSize={tamanhoCelula} fontWeight={700} textAnchor="middle" fill={c?.escuro ? '#ffffff' : COR_TEXTO}>
                  {c === null ? '—' : c.texto}
                </text>
              </g>
            );
          })}
        </g>
      ))}

      {/* Legenda de cor do mapa */}
      <text x={MARGEM} y={yLegenda + 18} fontSize={TAM.nota} fill={COR_SUAVE}>Cor:</text>
      {intensidades.map((t, i) => (
        <g key={i}>
          <rect x={MARGEM + 70 + i * 62} y={yLegenda} width={60} height={22} rx={4} fill={corDaEscala(calor.escala, t)} />
          <text x={MARGEM + 70 + i * 62 + 30} y={yLegenda + 40} fontSize={15} textAnchor="middle" fill={COR_SUAVE}>{rotulos[i]}</text>
        </g>
      ))}
      <text x={MARGEM + 70 + intensidades.length * 62 + 16} y={yLegenda + 17} fontSize={TAM.nota} fill={COR_SUAVE}>{texto}</text>
    </>
  );
}

function CurvaDoAno({ curva, layout }: { curva: Curva; layout: NonNullable<ReturnType<typeof calcularLayout>['curva']> }) {
  const { yTitulo, y: yCurva, yBase: yBaseCurva } = layout;
  const alturaCurva = ALT.areaCurva;
  const xCurva0 = MARGEM + 90;
  const xCurva1 = LARGURA - MARGEM - 30;
  const larguraCurva = xCurva1 - xCurva0;
  const { ano, topo, passo, casas } = curva;
  const dias = diasDoAno(ano);
  const xDia = (dia: number) => xCurva0 + (dia / dias) * larguraCurva;
  const yValor = (v: number) => yBaseCurva - (v / topo) * alturaCurva;
  const marcas = Array.from({ length: Math.round(topo / passo) + 1 }, (_, k) => k * passo);
  const pontos = (serie: { dia: number; valor: number }[]) => serie.map((p) => ({ x: xDia(p.dia), y: yValor(p.valor), valor: p.valor }));
  const caminho = (pts: { x: number; y: number }[]) => pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const pReal = pontos(curva.real);
  const pMeta = curva.meta ? pontos(curva.meta) : [];
  const ultimoReal = pReal.length > 1 ? pReal[pReal.length - 1] : null;
  const ultimaMeta = pMeta.length > 1 ? pMeta[pMeta.length - 1] : null;
  // Rótulos das pontas: o da meta fica no fim do ano; o do real, junto do ponto. Se os dois se
  // encostarem, o do real desce para não ficar por cima.
  const rotulos = afastarRotulos(
    [
      ...(ultimaMeta && curva.rotuloMeta ? [{ chave: 'meta', x: ultimaMeta.x, y: ultimaMeta.y - 14, ancora: 'end' as const, texto: curva.rotuloMeta, tamanho: 17 }] : []),
      ...(ultimoReal ? [{ chave: 'real', x: ultimoReal.x - 16, y: ultimoReal.y - 12, ancora: 'end' as const, texto: formatarNumero(ultimoReal.valor, casas), tamanho: 18 }] : []),
    ],
    { yMin: yValor(topo), yMax: yBaseCurva - 4 },
  );
  const rotuloMeta = rotulos.find((x) => x.chave === 'meta');
  const rotuloReal = rotulos.find((x) => x.chave === 'real');
  const parada = curva.parada;
  const xLegendaMeta = xCurva0 + 14 + 36 + (curva.legendaReal ?? 'Real').length * 10;

  return (
    <g>
      <text x={MARGEM} y={yTitulo} fontSize={TAM.secao} fontWeight={700} fill={COR_TEXTO}>{curva.titulo}</text>
      <rect x={MARGEM} y={yCurva} width={AREA} height={alturaCurva + 130} rx={14} fill={COR_CARTAO} />

      {marcas.map((v) => (
        <g key={v}>
          <line x1={xCurva0} x2={xCurva1} y1={yValor(v)} y2={yValor(v)} stroke={COR_GRADE} strokeWidth={1.5} />
          <text x={xCurva0 - 12} y={yValor(v) + 6} fontSize={TAM.rotuloEixo} textAnchor="end" fill={COR_SUAVE}>{v >= 10000 ? `${v / 1000}k` : String(v)}</text>
        </g>
      ))}
      {parada && (
        <>
          <rect
            x={xDia(diaDoAno(ano, parada.deMes, parada.deDia))}
            y={yValor(topo)}
            width={xDia(diaDoAno(ano, parada.ateMes, parada.ateDia)) - xDia(diaDoAno(ano, parada.deMes, parada.deDia))}
            height={alturaCurva}
            fill={COR_PARADA}
          />
          <text
            x={(xDia(diaDoAno(ano, parada.deMes, parada.deDia)) + xDia(diaDoAno(ano, parada.ateMes, parada.ateDia))) / 2}
            y={yValor(topo) + 26}
            fontSize={16}
            textAnchor="middle"
            fill={COR_SUAVE}
          >
            {parada.rotulo}
          </text>
        </>
      )}

      {MESES_CURTOS_CAP.map((nome, i) => (
        <text key={nome} x={xDia(diaDoAno(ano, i + 1, 1))} y={yBaseCurva + 26} fontSize={TAM.rotuloEixo} fill={COR_SUAVE}>{nome}</text>
      ))}

      {pMeta.length > 0 && <path d={caminho(pMeta)} fill="none" stroke={COR_META} strokeWidth={4} />}
      {pReal.length > 0 && <path d={caminho(pReal)} fill="none" stroke={COR_REAL} strokeWidth={4} />}

      {ultimoReal && (
        <g>
          <circle cx={ultimoReal.x} cy={ultimoReal.y} r={7} fill={COR_REAL} stroke="#ffffff" strokeWidth={2} />
          {rotuloReal && (
            <text x={rotuloReal.x} y={rotuloReal.y} fontSize={rotuloReal.tamanho} fontWeight={700} textAnchor={rotuloReal.ancora} fill={COR_REAL} stroke={COR_CARTAO} strokeWidth={4} paintOrder="stroke">
              {rotuloReal.texto}
            </text>
          )}
        </g>
      )}

      {rotuloMeta && (
        <text x={rotuloMeta.x} y={rotuloMeta.y} fontSize={rotuloMeta.tamanho} fontWeight={700} textAnchor={rotuloMeta.ancora} fill={COR_META_TEXTO} stroke={COR_CARTAO} strokeWidth={4} paintOrder="stroke">
          {rotuloMeta.texto}
        </text>
      )}

      {/* Legenda numa faixa própria, acima da área das linhas: nunca fica por cima delas. */}
      <g>
        <circle cx={xCurva0 + 14} cy={yCurva + 28} r={7} fill={COR_REAL} />
        <text x={xCurva0 + 30} y={yCurva + 34} fontSize={17} fontWeight={700} fill={COR_REAL}>{curva.legendaReal ?? 'Real'}</text>
        {curva.legendaMeta && (
          <>
            <circle cx={xLegendaMeta} cy={yCurva + 28} r={7} fill={COR_META} />
            <text x={xLegendaMeta + 16} y={yCurva + 34} fontSize={17} fontWeight={700} fill={COR_META_TEXTO}>{curva.legendaMeta}</text>
          </>
        )}
      </g>
    </g>
  );
}

function Rodape({ y, fonte, geradoEm }: { y: number; fonte: string; geradoEm: string }) {
  return (
    <text x={MARGEM} y={y} fontSize={TAM.rodape} fill={COR_SUAVE}>
      {`Fonte: ${fonte} · Gerado em ${geradoEm}`}
    </text>
  );
}


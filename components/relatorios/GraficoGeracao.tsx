import type { RelatorioSetor } from '@/lib/services/relatorioSetor';
import { TURMAS_GERACAO } from '@/lib/domain/geracaoTurmas';
import { afastarRotulos, diaDoPontoNoMes, passoRedondo } from '@/lib/domain/curvaAno';

/**
 * Relatório da geração de trilho como SVG, no mesmo desenho do relatório dos caminhões de solda:
 * - destaques grandes no topo (plano, real e melhor período);
 * - um gráfico de barras agrupadas por mês (plano claro, real em azul);
 * - um mapa de calor com o realizado (real / plano) por turma, com legenda;
 * - a curva S do ano (plano acumulado contra real acumulado).
 * Colunas (ver lib/services/relatorioSetor.ts): 0-4 plano por turma, 5-9 real por turma.
 */
const LARGURA = 1200;
const MARGEM = 48;
const AREA = LARGURA - MARGEM * 2;
const N = TURMAS_GERACAO.length;
const COR_TEXTO = '#14203a';
const COR_SUAVE = '#5b6b86';
const COR_GRADE = '#dfe6f1';
const COR_CARTAO = '#f3f6fb';
const COR_PLANO = '#b8c9e4';
const COR_REAL = '#2d74c7';
const COR_CURVA_REAL = '#17a77c';
const COR_CURVA_PLANO = '#8a97ad';
// Arial/Helvetica: a imagem não carrega a Barlow, e a fonte padrão do navegador sai serifada.
const FONTE = 'Arial, Helvetica, sans-serif';
const MESES_LONGOS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
const MESES_CURTOS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function formatarNumero(valor: number, casas: number): string {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

/** Mistura o branco com o azul conforme o realizado; 100% ou mais fica no verde cheio. */
function corRealizado(fracao: number): string {
  const t = Math.min(Math.max(fracao, 0) / 1, 1);
  const a = [243, 246, 251];
  const b = [23, 167, 124];
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** Passo "redondo" para os rótulos do eixo da curva S. */
export function GraficoGeracao({ r, id }: { r: RelatorioSetor; id: string }) {
  const linhas = r.linhas;
  const meses = linhas.length;
  const mensal = !r.periodo.mes;
  const ano = r.periodo.ano;
  const nomeCompleto = (l: (typeof linhas)[number]) => (mensal ? MESES_LONGOS[Number(l.chave) - 1] : l.rotulo);
  const nomeCurto = (l: (typeof linhas)[number]) => (mensal ? l.rotulo.slice(0, 3) : l.chave);
  const planoDe = (i: number, t: number) => linhas[i].valores[t] ?? 0;
  const realDe = (i: number, t: number) => linhas[i].valores[N + t] ?? 0;
  const planoLinha = (i: number) => TURMAS_GERACAO.reduce((s, _, t) => s + planoDe(i, t), 0);
  const realLinha = (i: number) => TURMAS_GERACAO.reduce((s, _, t) => s + realDe(i, t), 0);

  const totalPlano = TURMAS_GERACAO.reduce((s, _, t) => s + (r.totais[t] ?? 0), 0);
  const totalReal = TURMAS_GERACAO.reduce((s, _, t) => s + (r.totais[N + t] ?? 0), 0);
  const pctRealizado = totalPlano > 0 ? (totalReal / totalPlano) * 100 : 0;
  const media = meses ? totalReal / meses : 0;
  const maiorReal = Math.max(0, ...linhas.map((_, i) => realLinha(i)));
  const iMelhor = linhas.findIndex((_, i) => realLinha(i) === maiorReal);
  const nomeMelhor = iMelhor >= 0 && maiorReal > 0 ? nomeCompleto(linhas[iMelhor]) : '—';

  const destaques = [
    { rotulo: 'Plano no período', valor: formatarNumero(totalPlano, 1), unidade: 'm', detalhe: `média de ${formatarNumero(meses ? totalPlano / meses : 0, 1)} por ${mensal ? 'mês' : 'dia'}` },
    { rotulo: 'Real no período', valor: formatarNumero(totalReal, 1), unidade: 'm', detalhe: `${formatarNumero(pctRealizado, 1)}% do plano · média ${formatarNumero(media, 1)} por ${mensal ? 'mês' : 'dia'}` },
    { rotulo: 'Melhor período', valor: nomeMelhor, unidade: '', detalhe: `${formatarNumero(maiorReal, 1)} m de real` },
  ];
  const larguraCard = (AREA - 32) / 3;

  // Posições verticais
  const yTitulo = 70;
  const yPeriodo = 112;
  const yDestaques = 140;
  const alturaDestaques = 136;
  const yPaineisTitulo = yDestaques + alturaDestaques + 62;
  const yPainel = yPaineisTitulo + 22;
  const alturaPainel = 340;
  const yBase = yPainel + 300;
  const alturaMaxBarra = 200;
  const yMapaTitulo = yPainel + alturaPainel + 50;
  const yMesesMapa = yMapaTitulo + 40;
  const yMapa = yMesesMapa + 14;
  const alturaCelula = 46;
  const colunaRotulo = 110;
  const larguraCelula = (AREA - colunaRotulo) / Math.max(1, meses);
  const yLegenda = yMapa + N * alturaCelula + 26;

  // Curva S (só no relatório do ano): plano acumulado contra real acumulado.
  const yCurvaTitulo = yLegenda + 70;
  const yCurva = yCurvaTitulo + 18;
  const alturaCurva = 260;
  const yBaseCurva = yCurva + 60 + alturaCurva;
  const xCurva0 = MARGEM + 90;
  const xCurva1 = LARGURA - MARGEM - 30;
  const larguraCurva = xCurva1 - xCurva0;
  const diasAno = (Date.UTC(ano + 1, 0, 1) - Date.UTC(ano, 0, 1)) / 86400000;
  const diaDoAno = (mes: number, dia: number) => (Date.UTC(ano, mes - 1, dia) - Date.UTC(ano, 0, 1)) / 86400000 + 1;
  const fimDoMes = (mes: number) => diaDoAno(mes, new Date(Date.UTC(ano, mes, 0)).getUTCDate());
  const xDia = (dia: number) => xCurva0 + (dia / diasAno) * larguraCurva;
  const maximoCurva = Math.max(totalPlano, totalReal, 1);
  const passo = passoRedondo(maximoCurva);
  const escalaCurva = Math.ceil((maximoCurva * 1.06) / passo) * passo;
  const yValor = (v: number) => yBaseCurva - (v / escalaCurva) * alturaCurva;
  const marcasCurva = Array.from({ length: Math.round(escalaCurva / passo) + 1 }, (_, k) => k * passo);

  let acumPlano = 0;
  let acumReal = 0;
  const pontosPlano: { x: number; y: number; valor: number }[] = [];
  const pontosReal: { x: number; y: number; valor: number }[] = [];
  // As duas curvas começam no zero em 1º de janeiro. O plano vai até o fim de cada mês; o real
  // vai até o último dia com dado (no mês atual, hoje, e não o fim do mês).
  // Data de corte: o fim do período escolhido (hoje, ou o último dia do mês em "até").
  const hojeISO = r.periodo.fim;
  if (mensal) {
    pontosPlano.push({ x: xDia(0), y: yValor(0), valor: 0 });
    pontosReal.push({ x: xDia(0), y: yValor(0), valor: 0 });
    linhas.forEach((l, i) => {
      const mes = Number(l.chave);
      acumPlano += planoLinha(i);
      pontosPlano.push({ x: xDia(fimDoMes(mes)), y: yValor(acumPlano), valor: acumPlano });
      const dia = diaDoPontoNoMes(ano, mes, hojeISO);
      if (dia === null) return;
      acumReal += realLinha(i);
      pontosReal.push({ x: xDia(diaDoAno(mes, dia)), y: yValor(acumReal), valor: acumReal });
    });
  }
  const caminho = (pts: { x: number; y: number }[]) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const ultimoReal = pontosReal.length > 1 ? pontosReal[pontosReal.length - 1] : null;
  const ultimoPlano = pontosPlano.length > 1 ? pontosPlano[pontosPlano.length - 1] : null;
  // Rótulos das pontas: se o do real encostar no do plano, ele se afasta em vez de ficar por cima.
  const rotulosCurva = afastarRotulos(
    [
      ...(ultimoPlano ? [{ chave: 'plano', x: ultimoPlano.x, y: ultimoPlano.y - 14, ancora: 'end' as const, texto: `Plano ${formatarNumero(ultimoPlano.valor, 1)}`, tamanho: 17 }] : []),
      ...(ultimoReal ? [{ chave: 'real', x: ultimoReal.x - 16, y: ultimoReal.y - 12, ancora: 'end' as const, texto: formatarNumero(ultimoReal.valor, 1), tamanho: 18 }] : []),
    ],
    { yMin: yValor(escalaCurva), yMax: yBaseCurva - 4 },
  );
  const rotuloPlano = rotulosCurva.find((x) => x.chave === 'plano');
  const rotuloReal = rotulosCurva.find((x) => x.chave === 'real');

  const tonsLegenda = [0, 0.25, 0.5, 0.75, 1];
  const altura = mensal ? yCurva + alturaCurva + 120 : yLegenda + 90;

  return (
    <svg
      id={id}
      xmlns="http://www.w3.org/2000/svg"
      width={LARGURA}
      height={altura}
      viewBox={`0 0 ${LARGURA} ${altura}`}
      role="img"
      aria-label={`Relatório ${r.titulo}, ${r.periodo.rotulo}`}
      fontFamily={FONTE}
      style={{ display: 'block', width: '100%', height: 'auto' }}
    >
      <rect x={0} y={0} width={LARGURA} height={altura} fill="#ffffff" />

      <text x={MARGEM} y={yTitulo} fontSize={44} fontWeight={700} fill={COR_TEXTO}>{r.titulo}</text>
      <text x={MARGEM} y={yPeriodo} fontSize={26} fill={COR_SUAVE}>{r.periodo.ate ? r.periodo.rotulo : r.periodo.rotulo.replace(/ \(até .*\)$/, '')}</text>

      {destaques.map((d, i) => {
        const x = MARGEM + i * (larguraCard + 16);
        return (
          <g key={d.rotulo}>
            <rect x={x} y={yDestaques} width={larguraCard} height={alturaDestaques} rx={14} fill={COR_CARTAO} />
            <text x={x + 22} y={yDestaques + 38} fontSize={17} fontWeight={700} fill={COR_SUAVE}>{d.rotulo.toUpperCase()}</text>
            <text x={x + 22} y={yDestaques + 96} fontSize={48} fontWeight={700} fill={COR_TEXTO}>
              {d.valor}
              {d.unidade && <tspan fontSize={24} fontWeight={400} fill={COR_SUAVE}> {d.unidade}</tspan>}
            </text>
            <text x={x + 22} y={yDestaques + 124} fontSize={19} fill={COR_SUAVE}>{d.detalhe}</text>
          </g>
        );
      })}

      <text x={MARGEM} y={yPaineisTitulo} fontSize={28} fontWeight={700} fill={COR_TEXTO}>Plano e real por mês</text>
      <rect x={MARGEM + 460} y={yPaineisTitulo - 19} width={18} height={18} rx={4} fill={COR_PLANO} />
      <text x={MARGEM + 488} y={yPaineisTitulo - 3} fontSize={19} fill={COR_SUAVE}>Plano</text>
      <rect x={MARGEM + 580} y={yPaineisTitulo - 19} width={18} height={18} rx={4} fill={COR_REAL} />
      <text x={MARGEM + 608} y={yPaineisTitulo - 3} fontSize={19} fill={COR_SUAVE}>Real</text>

      <rect x={MARGEM} y={yPainel} width={AREA} height={alturaPainel} rx={14} fill={COR_CARTAO} />
      <line x1={MARGEM + 16} x2={MARGEM + AREA - 16} y1={yBase} y2={yBase} stroke={COR_GRADE} strokeWidth={2} />
      {(() => {
        const maiorBarra = Math.max(1, ...linhas.map((_, i) => Math.max(planoLinha(i), realLinha(i))));
        const slot = (AREA - 32) / Math.max(1, meses);
        const largBarra = Math.max(10, Math.min(34, slot * 0.36));
        return linhas.map((l, i) => {
          const cx = MARGEM + 16 + i * slot + slot / 2;
          const hp = (planoLinha(i) / maiorBarra) * alturaMaxBarra;
          const hr = (realLinha(i) / maiorBarra) * alturaMaxBarra;
          const xPlano = cx - largBarra - 2;
          const xReal = cx + 2;
          return (
            <g key={l.chave}>
              <rect x={xPlano} y={yBase - hp} width={largBarra} height={Math.max(0, hp)} rx={3} fill={COR_PLANO} />
              <rect x={xReal} y={yBase - hr} width={largBarra} height={Math.max(0, hr)} rx={3} fill={COR_REAL} />
              {realLinha(i) > 0 && (
                <text x={xReal + largBarra / 2} y={yBase - hr - 6} fontSize={15} fontWeight={700} textAnchor="middle" fill={COR_TEXTO}>
                  {formatarNumero(realLinha(i), 0)}
                </text>
              )}
              {(mensal || i % 5 === 0) && (
                <text x={cx} y={yBase + 28} fontSize={16} textAnchor="middle" fill={COR_SUAVE}>{nomeCurto(l)}</text>
              )}
            </g>
          );
        });
      })()}
      <text x={MARGEM} y={yPainel + alturaPainel + 18} fontSize={17} fill={COR_SUAVE}>
        Barras na mesma escala. Valores em metros.
      </text>

      <text x={MARGEM} y={yMapaTitulo} fontSize={28} fontWeight={700} fill={COR_TEXTO}>Realizado por turma (real ÷ plano)</text>
      {linhas.map((l, i) => (
        <text key={l.chave} x={MARGEM + colunaRotulo + i * larguraCelula + larguraCelula / 2} y={yMesesMapa} fontSize={17} fontWeight={600} textAnchor="middle" fill={COR_SUAVE}>
          {nomeCurto(l)}
        </text>
      ))}
      {TURMAS_GERACAO.map((turma, k) => (
        <g key={turma.codigo}>
          <text x={MARGEM} y={yMapa + k * alturaCelula + alturaCelula / 2 + 7} fontSize={21} fontWeight={700} fill={COR_TEXTO}>{turma.nome}</text>
          {linhas.map((l, i) => {
            const p = planoDe(i, k);
            const rl = realDe(i, k);
            const fracao = p > 0 ? rl / p : null;
            const x = MARGEM + colunaRotulo + i * larguraCelula;
            const y = yMapa + k * alturaCelula;
            const cor = fracao === null ? '#eef1f6' : corRealizado(fracao);
            const escuro = fracao !== null && fracao >= 0.6;
            return (
              <g key={l.chave}>
                <rect x={x + 2} y={y + 3} width={larguraCelula - 4} height={alturaCelula - 6} rx={7} fill={cor} />
                <text
                  x={x + larguraCelula / 2}
                  y={y + alturaCelula / 2 + 6}
                  fontSize={16}
                  fontWeight={700}
                  textAnchor="middle"
                  fill={escuro ? '#ffffff' : COR_TEXTO}
                >
                  {fracao === null ? '—' : `${formatarNumero(Math.round(fracao * 100), 0)}%`}
                </text>
              </g>
            );
          })}
        </g>
      ))}

      <text x={MARGEM} y={yLegenda + 18} fontSize={17} fill={COR_SUAVE}>Cor:</text>
      {tonsLegenda.map((t, i) => (
        <g key={t}>
          <rect x={MARGEM + 70 + i * 62} y={yLegenda} width={60} height={22} rx={4} fill={corRealizado(t)} />
          <text x={MARGEM + 70 + i * 62 + 30} y={yLegenda + 40} fontSize={15} textAnchor="middle" fill={COR_SUAVE}>
            {i === tonsLegenda.length - 1 ? '100%+' : `${Math.round(t * 100)}%`}
          </text>
        </g>
      ))}
      <text x={MARGEM + 70 + tonsLegenda.length * 62 + 16} y={yLegenda + 17} fontSize={17} fill={COR_SUAVE}>
        quanto mais azul-verde, mais perto do plano
      </text>

      {mensal && (
        <g>
          <text x={MARGEM} y={yCurvaTitulo} fontSize={28} fontWeight={700} fill={COR_TEXTO}>Curva do ano: plano x real acumulado</text>
          <rect x={MARGEM} y={yCurva} width={AREA} height={alturaCurva + 130} rx={14} fill={COR_CARTAO} />

          {marcasCurva.map((v) => (
            <g key={v}>
              <line x1={xCurva0} x2={xCurva1} y1={yValor(v)} y2={yValor(v)} stroke={COR_GRADE} strokeWidth={1.5} />
              <text x={xCurva0 - 12} y={yValor(v) + 6} fontSize={16} textAnchor="end" fill={COR_SUAVE}>
                {formatarNumero(v, 0)}
              </text>
            </g>
          ))}

          {MESES_CURTOS.map((nome, i) => (
            <text key={nome} x={xDia(diaDoAno(i + 1, 1))} y={yBaseCurva + 26} fontSize={16} fill={COR_SUAVE}>{nome}</text>
          ))}

          {pontosPlano.length > 0 && <path d={caminho(pontosPlano)} fill="none" stroke={COR_CURVA_PLANO} strokeWidth={4} />}
          {pontosReal.length > 0 && <path d={caminho(pontosReal)} fill="none" stroke={COR_CURVA_REAL} strokeWidth={4} />}

          {ultimoReal && (
            <g>
              <circle cx={ultimoReal.x} cy={ultimoReal.y} r={7} fill={COR_CURVA_REAL} stroke="#ffffff" strokeWidth={2} />
              {rotuloReal && (
                <text x={rotuloReal.x} y={rotuloReal.y} fontSize={rotuloReal.tamanho} fontWeight={700} textAnchor={rotuloReal.ancora} fill={COR_CURVA_REAL} stroke={COR_CARTAO} strokeWidth={4} paintOrder="stroke">
                  {rotuloReal.texto}
                </text>
              )}
            </g>
          )}
          {rotuloPlano && (
            <text x={rotuloPlano.x} y={rotuloPlano.y} fontSize={rotuloPlano.tamanho} fontWeight={700} textAnchor={rotuloPlano.ancora} fill={COR_CURVA_PLANO} stroke={COR_CARTAO} strokeWidth={4} paintOrder="stroke">
              {rotuloPlano.texto}
            </text>
          )}

          {/* Legenda numa faixa própria, acima da área das linhas: nunca fica por cima delas. */}
          <g>
            <circle cx={xCurva0 + 14} cy={yCurva + 28} r={7} fill={COR_CURVA_REAL} />
            <text x={xCurva0 + 30} y={yCurva + 34} fontSize={17} fontWeight={700} fill={COR_CURVA_REAL}>Real acumulado</text>
            <circle cx={xCurva0 + 190} cy={yCurva + 28} r={7} fill={COR_CURVA_PLANO} />
            <text x={xCurva0 + 206} y={yCurva + 34} fontSize={17} fontWeight={700} fill={COR_CURVA_PLANO}>Plano acumulado</text>
          </g>
        </g>
      )}
    </svg>
  );
}

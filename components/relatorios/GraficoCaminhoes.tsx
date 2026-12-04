import type { RelatorioSetor } from '@/lib/services/relatorioSetor';
import { afastarRotulos, diaDoPontoNoMes, escalaDoEixo, hojeSaoPaulo } from '@/lib/domain/curvaAno';

function formatarNumero(valor: number, casas: number): string {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

/**
 * Relatório do setor caminhões de solda, como SVG, feito para ler bem numa foto no celular:
 * - destaques grandes no topo, somando só CW01 e CW02 (o CW03 fica numa linha à parte);
 * - um gráfico mensal com as soldas (azul) e as perdas (vermelho, em cima da barra);
 * - um mapa de calor com a taxa de perda por caminhão, com legenda;
 * - a curva S do ano (produção acumulada contra meta acumulada), sem perdas;
 * - observações do período.
 * Colunas (ver lib/services/relatorioSetor.ts): 0 produção total, 1-3 produção por CW, 4-6 perdas por CW, 7 perdas total.
 */
const LARGURA = 1200;
const MARGEM = 48;
const AREA = LARGURA - MARGEM * 2;
const CAMINHOES = ['CW01', 'CW02', 'CW03'];
const COR_TEXTO = '#14203a';
const COR_SUAVE = '#5b6b86';
const COR_GRADE = '#dfe6f1';
const COR_CARTAO = '#f3f6fb';
const COR_PRODUCAO = '#2d74c7';
const COR_PERDA = '#d64541';
const COR_META = '#f5b800';
const COR_REAL = '#17a77c';
// Arial/Helvetica: a imagem não carrega a Barlow, e a fonte padrão do navegador sai serifada.
const FONTE = 'Arial, Helvetica, sans-serif';
const MESES_LONGOS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
const MESES_CURTOS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

// Meta do ano (CW01 + CW02), informada pela diretoria.
const META_FIM_ANO = 518;
// Peso de cada mês na meta, vindo da coluna Meta das planilhas (520 por caminhão no ano). Só define o formato da curva.
const META_PESO_MES = [48, 40, 42, 44, 44, 40, 44, 42, 42, 47, 42, 45];
// Período em que o CW02 ficou em FMT (sem produção), só em 2026. Fica em cinza na curva e nas barras do CW02.
const FMT_ANO = 2026;
const FMT_INICIO = [3, 26] as const;
const FMT_FIM = [8, 17] as const;
const COR_FMT = '#e3e8f1';

/** Quebra um texto em linhas de até `max` caracteres, respeitando as quebras que a pessoa fez. */
function quebrarTexto(texto: string, max: number): string[] {
  const linhas: string[] = [];
  for (const paragrafo of texto.split(/\r?\n/)) {
    let atual = '';
    for (const palavra of paragrafo.split(/\s+/).filter(Boolean)) {
      if (atual && (atual + ' ' + palavra).length > max) {
        linhas.push(atual);
        atual = palavra;
      } else atual = atual ? `${atual} ${palavra}` : palavra;
    }
    linhas.push(atual);
  }
  while (linhas.length && !linhas[linhas.length - 1]) linhas.pop();
  return linhas;
}

/** Mistura o branco com o vermelho conforme a taxa; 25% ou mais fica no vermelho cheio. */
function corTaxa(taxa: number): string {
  const t = Math.min(taxa / 0.25, 1);
  const a = [243, 246, 251];
  const b = [214, 69, 65];
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function taxa(producao: number, perda: number): number | null {
  return producao > 0 ? perda / producao : null;
}

export function GraficoCaminhoes({ r, id, observacao }: { r: RelatorioSetor; id: string; observacao?: string | null }) {
  const linhas = r.linhas;
  const meses = linhas.length;
  const mensal = !r.periodo.mes;
  const ano = r.periodo.ano;
  // Nas linhas de um mês escolhido, cada linha é um dia: o rótulo é o número do dia.
  const nomeCompleto = (l: (typeof linhas)[number]) => (mensal ? MESES_LONGOS[Number(l.chave) - 1] : l.rotulo);
  const nomeCurto = (l: (typeof linhas)[number]) => (mensal ? l.rotulo.slice(0, 3) : l.chave);
  const producaoDe = (i: number, k: number) => linhas[i].valores[1 + k] ?? 0;
  const perdaDe = (i: number, k: number) => linhas[i].valores[4 + k] ?? 0;
  // Os destaques e os gráficos somam só CW01 e CW02; o CW03 aparece à parte, embaixo.
  const producaoTotal = (i: number) => (linhas[i].valores[1] ?? 0) + (linhas[i].valores[2] ?? 0);
  const producaoCw03 = r.totais[3] ?? 0;

  // Destaques
  const totalProducao = (r.totais[1] ?? 0) + (r.totais[2] ?? 0);
  const media = meses ? totalProducao / meses : 0;
  const maiorMes = Math.max(0, ...linhas.map((_, i) => producaoTotal(i)));
  const iMelhor = linhas.findIndex((_, i) => producaoTotal(i) === maiorMes);
  const nomeMelhor = iMelhor >= 0 ? nomeCompleto(linhas[iMelhor]) : '—';
  const totalPerda = (r.totais[4] ?? 0) + (r.totais[5] ?? 0);
  const pctPerda = totalProducao > 0 ? (totalPerda / totalProducao) * 100 : 0;
  // Meta de hoje: a meta de ontem mais 2 soldas por dia (interpolada pelos dias do mês).
  // Data de São Paulo: o servidor roda em UTC e de madrugada já seria o dia seguinte.
  // A data de corte é o fim do período escolhido (hoje, ou o último dia do mês em "até").
  const hoje = hojeSaoPaulo();
  const hojeISO = r.periodo.fim;
  const [, mesHoje, diaHoje] = hojeISO.split('-').map(Number);
  const corteEHoje = hojeISO === hoje;
  const anoCorrente = true;
  const pesoAnual = META_PESO_MES.reduce((t, v) => t + v, 0);
  const metaAte = (mes: number, dia: number) => {
    const antes = META_PESO_MES.slice(0, mes - 1).reduce((t, v) => t + v, 0);
    const fracao = dia / new Date(Date.UTC(ano, mes, 0)).getUTCDate();
    return (META_FIM_ANO * (antes + META_PESO_MES[mes - 1] * fracao)) / pesoAnual;
  };
  // Hoje: meta de ontem + 2 (o dia ainda não acabou). Data de corte no passado: a meta daquele dia.
  const ontem = new Date(Date.UTC(ano, mesHoje - 1, diaHoje - 1));
  const metaHoje = corteEHoje
    ? Math.min(META_FIM_ANO, (ontem.getUTCFullYear() === ano ? metaAte(ontem.getUTCMonth() + 1, ontem.getUTCDate()) : 0) + 2)
    : metaAte(mesHoje, diaHoje);
  const nomeMeta = corteEHoje ? 'meta de hoje' : `meta até ${String(diaHoje).padStart(2, '0')}/${String(mesHoje).padStart(2, '0')}`;

  // O que importa é a distância para a meta na data de corte (verde acima, vermelho abaixo).
  const difMeta = Math.round(totalProducao - metaHoje);
  const detalheProducao =
    mensal && anoCorrente
      ? difMeta >= 0
        ? `${formatarNumero(difMeta, 0)} acima da ${nomeMeta} (${formatarNumero(metaHoje, 0)})`
        : `${formatarNumero(-difMeta, 0)} abaixo da ${nomeMeta} (${formatarNumero(metaHoje, 0)})`
      : `meta ${formatarNumero(metaHoje, 0)} · média ${formatarNumero(media, 0)} por ${mensal ? 'mês' : 'dia'}`;
  const corDetalheProducao = mensal && anoCorrente ? (difMeta >= 0 ? '#0f8a64' : COR_PERDA) : COR_SUAVE;
  const destaques = [
    { rotulo: 'Produção no período', valor: formatarNumero(totalProducao, 0), unidade: `de ${formatarNumero(META_FIM_ANO, 0)} und`, detalhe: detalheProducao, corDetalhe: corDetalheProducao, negrito: mensal && anoCorrente },
    { rotulo: 'Melhor período', valor: nomeMelhor, unidade: '', detalhe: `${formatarNumero(maiorMes, 0)} und`, corDetalhe: COR_SUAVE, negrito: false },
    { rotulo: 'Perdas no período', valor: formatarNumero(totalPerda, 0), unidade: 'und', detalhe: `${formatarNumero(pctPerda, 1)}% da produção`, corDetalhe: COR_SUAVE, negrito: false },
  ];
  const larguraCard = (AREA - 32) / 3;

  // Posições verticais
  const yTitulo = 70;
  const yPeriodo = 112;
  const yDestaques = 140;
  const alturaDestaques = 136;
  const yPaineisTitulo = yDestaques + alturaDestaques + 86;
  const yGrafico = yPaineisTitulo + 22;
  const alturaGrafico = 340;
  const yBaseGrafico = yGrafico + 300;
  const alturaMaxBarra = 160;
  // Faixa da observação, na largura toda, logo abaixo dos caminhões (só aparece se houver texto).
  const linhasObs = observacao?.trim() ? quebrarTexto(observacao.trim(), 96) : [];
  const yNotaEscala = yGrafico + alturaGrafico + 32;
  const yObs = yNotaEscala + 20;
  const alturaObs = linhasObs.length ? 58 + linhasObs.length * 26 : 0;
  const yMapaTitulo = yObs + alturaObs + (linhasObs.length ? 64 : 44);
  const yMesesMapa = yMapaTitulo + 40;
  const yMapa = yMesesMapa + 14;
  const alturaCelula = 50;
  const colunaRotulo = 110;
  const larguraCelula = (AREA - colunaRotulo) / Math.max(1, meses);
  const yLegenda = yMapa + CAMINHOES.length * alturaCelula + 26;

  // Curva S (só no relatório do ano)
  const yCurvaTitulo = yLegenda + 96;
  const yCurva = yCurvaTitulo + 20;
  const alturaCurva = 300;
  const yBaseCurva = yCurva + 60 + alturaCurva;
  const xCurva0 = MARGEM + 90;
  const xCurva1 = LARGURA - MARGEM - 30;
  const larguraCurva = xCurva1 - xCurva0;
  const diasAno = (Date.UTC(ano + 1, 0, 1) - Date.UTC(ano, 0, 1)) / 86400000;
  const diaDoAno = (mes: number, dia: number) => (Date.UTC(ano, mes - 1, dia) - Date.UTC(ano, 0, 1)) / 86400000 + 1;
  const fimDoMes = (mes: number) => diaDoAno(mes, new Date(Date.UTC(ano, mes, 0)).getUTCDate());
  const xDia = (dia: number) => xCurva0 + (dia / diasAno) * larguraCurva;
  // Eixo cabe o real e a meta, com folga: o real pode passar da meta sem sair do quadro.
  const { topo: topoCurva, passo: passoCurva } = escalaDoEixo(META_FIM_ANO, mensal ? totalProducao : 0);
  const yValor = (v: number) => yBaseCurva - (v / topoCurva) * alturaCurva;
  const marcasCurva = Array.from({ length: Math.round(topoCurva / passoCurva) + 1 }, (_, k) => k * passoCurva);

  // Pontos da curva: começam no zero em 1º de janeiro. O real vai até o último dia com dado
  // (no mês atual, hoje, não o fim do mês); a meta vai o ano todo.
  let acumReal = 0;
  const pontosReal: { x: number; y: number; valor: number }[] = [];
  if (mensal) {
    pontosReal.push({ x: xDia(0), y: yValor(0), valor: 0 });
    linhas.forEach((l, i) => {
      const mes = Number(l.chave);
      const dia = diaDoPontoNoMes(ano, mes, hojeISO);
      if (dia === null) return;
      acumReal += producaoTotal(i);
      pontosReal.push({ x: xDia(diaDoAno(mes, dia)), y: yValor(acumReal), valor: acumReal });
    });
  }
  const pesoTotal = META_PESO_MES.reduce((t, v) => t + v, 0);
  let acumPeso = 0;
  const pontosMeta = [{ x: xDia(0), y: yValor(0), valor: 0 }, ...META_PESO_MES.map((peso, i) => {
    acumPeso += peso;
    const valor = (META_FIM_ANO * acumPeso) / pesoTotal;
    return { x: xDia(fimDoMes(i + 1)), y: yValor(valor), valor };
  })];
  const caminho = (pts: { x: number; y: number }[]) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const ultimoReal = pontosReal.length > 1 ? pontosReal[pontosReal.length - 1] : null;
  const ultimaMeta = pontosMeta[pontosMeta.length - 1];
  // Rótulos das pontas: o da meta fica no fim do ano; o do real, junto do ponto. Se os dois se
  // encostarem (real perto da meta no fim do ano), o do real desce para não ficar por cima.
  const rotulosCurva = afastarRotulos(
    [
      { chave: 'meta', x: ultimaMeta.x, y: ultimaMeta.y - 14, ancora: 'end' as const, texto: `Meta ${formatarNumero(META_FIM_ANO, 0)}`, tamanho: 17 },
      ...(ultimoReal
        ? [{ chave: 'real', x: ultimoReal.x - 16, y: ultimoReal.y - 12, ancora: 'end' as const, texto: formatarNumero(ultimoReal.valor, 0), tamanho: 18 }]
        : []),
    ],
    { yMin: yValor(topoCurva), yMax: yBaseCurva - 4 },
  );
  const rotuloMeta = rotulosCurva.find((x) => x.chave === 'meta');
  const rotuloReal = rotulosCurva.find((x) => x.chave === 'real');
  const textoMetaHoje = anoCorrente
    ? `Meta até ${String(diaHoje).padStart(2, '0')}/${String(mesHoje).padStart(2, '0')}: ${formatarNumero(metaHoje, 0)}`
    : `Meta do ano: ${formatarNumero(META_FIM_ANO, 0)}`;



  // Legenda do mapa de calor: 0% até 25% ou mais
  const tonsLegenda = [0, 0.05, 0.1, 0.15, 0.2, 0.25];

  const altura = mensal ? yCurva + alturaCurva + 190 : yLegenda + 90;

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
              {d.unidade && <tspan dx={10} fontSize={24} fontWeight={400} fill={COR_SUAVE}>{d.unidade}</tspan>}
            </text>
            <text x={x + 22} y={yDestaques + 124} fontSize={19} fontWeight={d.negrito ? 700 : 400} fill={d.corDetalhe}>{d.detalhe}</text>
          </g>
        );
      })}

      <text x={MARGEM} y={yDestaques + alturaDestaques + 30} fontSize={19} fill={COR_SUAVE}>
        (CW03 fora do total acima: {formatarNumero(producaoCw03, 0)} und no período)
      </text>

      <text x={MARGEM} y={yPaineisTitulo} fontSize={28} fontWeight={700} fill={COR_TEXTO}>Soldas e perdas por caminhão</text>
      <rect x={MARGEM + 560} y={yPaineisTitulo - 19} width={18} height={18} rx={4} fill={COR_PRODUCAO} />
      <text x={MARGEM + 588} y={yPaineisTitulo - 3} fontSize={19} fill={COR_SUAVE}>Soldas</text>
      <rect x={MARGEM + 680} y={yPaineisTitulo - 19} width={18} height={18} rx={4} fill={COR_PERDA} />
      <text x={MARGEM + 708} y={yPaineisTitulo - 3} fontSize={19} fill={COR_SUAVE}>Perdas</text>

      {CAMINHOES.map((cw, k) => {
        const x = MARGEM + k * (larguraCard + 16);
        const producaoCw = r.totais[1 + k] ?? 0;
        const perdaCw = r.totais[4 + k] ?? 0;
        // Escala própria de cada caminhão: a barra mais alta ocupa a altura máxima.
        const maiorCw = Math.max(1, ...linhas.map((_, i) => producaoDe(i, k) + perdaDe(i, k)));
        const largSlotCw = (larguraCard - 32) / Math.max(1, meses);
        const largBarraCw = Math.max(10, Math.min(34, largSlotCw * 0.6));
        return (
          <g key={cw}>
            <rect x={x} y={yGrafico} width={larguraCard} height={alturaGrafico} rx={14} fill={COR_CARTAO} />
            <text x={x + 20} y={yGrafico + 46} fontSize={34} fontWeight={700} fill={COR_TEXTO}>{cw}</text>
            <text x={x + 20} y={yGrafico + 76} fontSize={19} fill={COR_SUAVE}>
              {formatarNumero(producaoCw, 0)} und · perdas {formatarNumero(perdaCw, 0)}
            </text>
            {/* CW02 parado em FMT: o trecho fica em cinza nas barras também, para o buraco ter motivo. */}
            {k === 1 && mensal && ano === FMT_ANO && (() => {
              const xMes = (mes: number, dia: number) => {
                const dias = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
                return x + 16 + (mes - 1 + (dia - 1) / dias) * largSlotCw;
              };
              const x0 = xMes(FMT_INICIO[0], FMT_INICIO[1]);
              const x1 = xMes(FMT_FIM[0], FMT_FIM[1]);
              return (
                <g>
                  <rect x={x0} y={yBaseGrafico - alturaMaxBarra - 40} width={x1 - x0} height={alturaMaxBarra + 40} fill={COR_FMT} />
                  <text x={(x0 + x1) / 2} y={yBaseGrafico - 14} fontSize={16} fontWeight={700} textAnchor="middle" fill={COR_SUAVE}>FMT</text>
                </g>
              );
            })()}
            <line x1={x + 16} x2={x + larguraCard - 16} y1={yBaseGrafico} y2={yBaseGrafico} stroke={COR_GRADE} strokeWidth={2} />
            {linhas.map((l, i) => {
              const s = producaoDe(i, k);
              const p = perdaDe(i, k);
              const cx = x + 16 + i * largSlotCw + largSlotCw / 2;
              const hs = (s / maiorCw) * alturaMaxBarra;
              const hp = (p / maiorCw) * alturaMaxBarra;
              const topoSoldas = yBaseGrafico - hs;
              const topoPilha = topoSoldas - hp;
              return (
                <g key={l.chave}>
                  <rect x={cx - largBarraCw / 2} y={topoSoldas} width={largBarraCw} height={Math.max(0, hs)} rx={3} fill={COR_PRODUCAO} />
                  <rect x={cx - largBarraCw / 2} y={topoPilha} width={largBarraCw} height={Math.max(0, hp)} rx={3} fill={COR_PERDA} />
                  {(mensal || i % 5 === 0) && (
                    <text x={cx} y={yBaseGrafico + 28} fontSize={16} textAnchor="middle" fill={COR_SUAVE}>
                      {/* Cartão estreito: só a inicial do mês, senão os nomes grudam. */}
                      {mensal && largSlotCw < 36 ? nomeCurto(l).charAt(0) : nomeCurto(l)}
                    </text>
                  )}
                </g>
              );
            })}
            {/* Números das barras: quando o de uma barra encosta no da vizinha, ele se afasta. */}
            {afastarRotulos(
              // Primeiro os números das soldas (ficam no lugar), depois os das perdas (se afastam se preciso).
              linhas.flatMap((l, i) => {
                const s = producaoDe(i, k);
                const p = perdaDe(i, k);
                const cx = x + 16 + i * largSlotCw + largSlotCw / 2;
                const topoPilha = yBaseGrafico - ((s + p) / maiorCw) * alturaMaxBarra;
                const lista: { chave: string; cor: string; x: number; y: number; ancora: 'middle'; texto: string; tamanho: number }[] = [];
                if (s > 0) lista.push({ chave: `${l.chave}-s`, cor: COR_TEXTO, x: cx, y: topoPilha - 6, ancora: 'middle', texto: formatarNumero(s, 0), tamanho: 18 });
                if (p > 0) lista.push({ chave: `${l.chave}-p`, cor: COR_PERDA, x: cx, y: topoPilha - (s > 0 ? 28 : 6), ancora: 'middle', texto: formatarNumero(p, 0), tamanho: 18 });
                return lista;
              }).sort((a, b) => Number(a.cor === COR_PERDA) - Number(b.cor === COR_PERDA)),
              { yMin: yGrafico + 88, yMax: yBaseGrafico - 4 },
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
      <text x={MARGEM} y={yNotaEscala} fontSize={17} fill={COR_SUAVE}>Cada caminhão tem sua escala.</text>
      {linhasObs.length > 0 && (
        <g>
          <rect x={MARGEM} y={yObs} width={AREA} height={alturaObs} rx={14} fill={COR_CARTAO} />
          <text x={MARGEM + 22} y={yObs + 32} fontSize={17} fontWeight={700} fill={COR_SUAVE}>OBSERVAÇÃO</text>
          {linhasObs.map((texto, i) => (
            <text key={i} x={MARGEM + 22} y={yObs + 62 + i * 26} fontSize={18} fill={COR_TEXTO}>{texto}</text>
          ))}
        </g>
      )}

      <text x={MARGEM} y={yMapaTitulo} fontSize={28} fontWeight={700} fill={COR_TEXTO}>Taxa de perda por mês</text>
      {linhas.map((l, i) => (
        <text key={l.chave} x={MARGEM + colunaRotulo + i * larguraCelula + larguraCelula / 2} y={yMesesMapa} fontSize={17} fontWeight={600} textAnchor="middle" fill={COR_SUAVE}>
          {nomeCurto(l)}
        </text>
      ))}
      {CAMINHOES.map((cw, k) => (
        <g key={cw}>
          <text x={MARGEM} y={yMapa + k * alturaCelula + alturaCelula / 2 + 7} fontSize={21} fontWeight={700} fill={COR_TEXTO}>{cw}</text>
          {linhas.map((l, i) => {
            const t = taxa(producaoDe(i, k), perdaDe(i, k));
            const x = MARGEM + colunaRotulo + i * larguraCelula;
            const y = yMapa + k * alturaCelula;
            const cor = t === null ? '#eef1f6' : corTaxa(t);
            const escuro = t !== null && t >= 0.14;
            return (
              <g key={l.chave}>
                <rect x={x + 2} y={y + 3} width={larguraCelula - 4} height={alturaCelula - 6} rx={7} fill={cor} />
                <text
                  x={x + larguraCelula / 2}
                  y={y + alturaCelula / 2 + 6}
                  fontSize={18}
                  fontWeight={700}
                  textAnchor="middle"
                  fill={escuro ? '#ffffff' : COR_TEXTO}
                >
                  {t === null ? '—' : `${formatarNumero(Math.round(t * 100), 0)}%`}
                </text>
              </g>
            );
          })}
        </g>
      ))}

      {/* Legenda de cor do mapa */}
      <text x={MARGEM} y={yLegenda + 18} fontSize={17} fill={COR_SUAVE}>Cor:</text>
      {tonsLegenda.map((t, i) => (
        <g key={t}>
          <rect x={MARGEM + 70 + i * 62} y={yLegenda} width={60} height={22} rx={4} fill={corTaxa(t)} />
          <text x={MARGEM + 70 + i * 62 + 30} y={yLegenda + 40} fontSize={15} textAnchor="middle" fill={COR_SUAVE}>
            {i === tonsLegenda.length - 1 ? '25%+' : `${Math.round(t * 100)}%`}
          </text>
        </g>
      ))}
      <text x={MARGEM + 70 + tonsLegenda.length * 62 + 16} y={yLegenda + 17} fontSize={17} fill={COR_SUAVE}>
        quanto mais vermelho, pior a taxa
      </text>

      {mensal && (
        <g>
          <text x={MARGEM} y={yCurvaTitulo} fontSize={28} fontWeight={700} fill={COR_TEXTO}>Curva do ano: real x meta acumulada</text>
          <rect x={MARGEM} y={yCurva} width={AREA} height={alturaCurva + 130} rx={14} fill={COR_CARTAO} />

          {marcasCurva.map((v) => (
            <g key={v}>
              <line x1={xCurva0} x2={xCurva1} y1={yValor(v)} y2={yValor(v)} stroke={COR_GRADE} strokeWidth={1.5} />
              <text x={xCurva0 - 12} y={yValor(v) + 6} fontSize={16} textAnchor="end" fill={COR_SUAVE}>{v}</text>
            </g>
          ))}
          {ano === FMT_ANO && (<>
          <rect
            x={xDia(diaDoAno(FMT_INICIO[0], FMT_INICIO[1]))}
            y={yValor(topoCurva)}
            width={xDia(diaDoAno(FMT_FIM[0], FMT_FIM[1])) - xDia(diaDoAno(FMT_INICIO[0], FMT_INICIO[1]))}
            height={alturaCurva}
            fill={COR_FMT}
          />
          <text
            x={(xDia(diaDoAno(FMT_INICIO[0], FMT_INICIO[1])) + xDia(diaDoAno(FMT_FIM[0], FMT_FIM[1]))) / 2}
            y={yValor(topoCurva) + 26}
            fontSize={16}
            textAnchor="middle"
            fill={COR_SUAVE}
          >
            CW02 em FMT
          </text>
          </>)}

          {MESES_CURTOS.map((nome, i) => (
            <text key={nome} x={xDia(diaDoAno(i + 1, 1))} y={yBaseCurva + 26} fontSize={16} fill={COR_SUAVE}>{nome}</text>
          ))}

          <path d={caminho(pontosMeta)} fill="none" stroke={COR_META} strokeWidth={4} />
          {pontosReal.length > 0 && <path d={caminho(pontosReal)} fill="none" stroke={COR_REAL} strokeWidth={4} />}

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
            <text x={rotuloMeta.x} y={rotuloMeta.y} fontSize={rotuloMeta.tamanho} fontWeight={700} textAnchor={rotuloMeta.ancora} fill="#b38600" stroke={COR_CARTAO} strokeWidth={4} paintOrder="stroke">
              {rotuloMeta.texto}
            </text>
          )}

          {/* Legenda numa faixa própria, acima da área das linhas: nunca fica por cima delas. */}
          <g>
            <circle cx={xCurva0 + 14} cy={yCurva + 28} r={7} fill={COR_REAL} />
            <text x={xCurva0 + 30} y={yCurva + 34} fontSize={17} fontWeight={700} fill={COR_REAL}>Real</text>
            <circle cx={xCurva0 + 90} cy={yCurva + 28} r={7} fill={COR_META} />
            <text x={xCurva0 + 106} y={yCurva + 34} fontSize={17} fontWeight={700} fill="#b38600">{textoMetaHoje}</text>
          </g>
        </g>
      )}
    </svg>
  );
}

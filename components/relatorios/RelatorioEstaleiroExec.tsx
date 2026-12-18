import { CSS_FONTE_INTER_RELATORIO, FAMILIA_INTER_RELATORIO } from '@/components/relatorios/fonteInterRelatorio';

/**
 * Relatório gerencial do estaleiro de soldas (Schlatter), no mesmo visual dos outros relatórios executivos
 * (cabeçalho grafite, cartões, seções em cartões brancos). A cor do estaleiro é o roxo. Um SVG só, igual na tela e no PNG.
 */

export interface CausaEstaleiro {
  codigo: string;
  rotulo: string;
  cor: string;
  tipo: 'interna' | 'externa' | 'operacao' | 'programada' | 'sem';
  dias: number;
  fracao: number;
}

export interface RelatorioEstaleiroExec {
  periodo: string;
  totais: {
    soldas: number;
    cortes: number;
    diasTrabalho: number;
    diasComSolda: number;
    mediaDiaTrab: number;
    mediaDiaComSolda: number;
    retrabalho: number;
    doAno: number;
    doAte: number;
    doDesafio: number;
    melhorMes: string;
    melhorMesSoldas: number;
  };
  meta: { anual: number; ate: number; desafioAnual: number; desafioAte: number; meses: number[]; desafios: number[] };
  meses: { rotulo: string; soldas: number; cortes: number; meta: number; metaCheia: number; desafio: number }[];
  acum: number[];
  dias: { META?: number; ABAIXO?: number; SEM?: number };
  causas: CausaEstaleiro[];
  perdas: number;
  disp: {
    diasEscala: number;
    naMeta: number;
    programadas: number;
    perdas: number;
    interna: number;
    logistica: number;
    externa: number;
    semRegistro: number;
    disponibilidade: number;
    operacionais: number;
    linhasPerda: (CausaEstaleiro & { grupo: string })[];
    linhasAtividade: CausaEstaleiro[];
  };
  manutencao: { dias: number; programada: number; corretiva: number; naMeta: number; semProducao: number; porMes: [number, number][] };
  produtividade: { mediaComSolda: number; diasComSolda: number; acimaDesafio: number; melhorDia: string; melhorDiaSoldas: number; diasAcimaMeta: number; mesesNaMeta: number };
  notas: string[];
}

/** Grupos de perda do estaleiro: equipamento é interno; estoque do TLS e trilheiro são da logística da usina. */
export const GRUPOS_PERDA_ESTALEIRO = [
  { codigo: 'LOGISTICA', rotulo: 'Logística da usina', cor: '#e0a32e', chave: 'logistica' as const },
  { codigo: 'EQUIPAMENTO', rotulo: 'Equipamento', cor: '#d9644a', chave: 'interna' as const },
  { codigo: 'SEMREG', rotulo: 'Sem justificativa', cor: '#b5bdc8', chave: 'semRegistro' as const },
  { codigo: 'EXTERNO', rotulo: 'Fatores externos', cor: '#22a38a', chave: 'externa' as const },
];
const DESCRICAO_ATIVIDADE: Record<string, string> = {
  PROGRAMADA: 'Paradas planejadas da Schlatter (dia inteiro ou parte)',
  RECUPERACAO: 'Solda de reemprego, retrabalho de TLS e testes',
  TREINO: 'NR, brigada, SEST SENAT, auditorias e eventos',
  ESPECIAL: 'Soldagem de reemprego e testes de trilho',
};

const W = 1240;
const FONTE = `${FAMILIA_INTER_RELATORIO}, Inter, 'Segoe UI', Arial, Helvetica, sans-serif`;
export const ROXO = '#6d4fd1';
export const ROXO_CLARO = '#a68cf2';
const ROXO_BARRA = '#d9cffa';
const TINTA = '#0f1720';
const APAGADO = '#5f6b7a';
const LINHA = '#e3e8ef';
const FUNDO = '#f3f5f8';
const ESCURO = '#0d1014';
const VERDE = '#2e9e5b';
const VERMELHO = '#d9644a';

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

export function RelatorioEstaleiroExecSvg({ r, id, geradoEm, resumo }: { r: RelatorioEstaleiroExec; id: string; geradoEm: string; resumo: string }) {
  const t = r.totais;
  const cartoes = [
    { rotulo: 'SOLDAS NO PERÍODO', valor: num(t.soldas), unidade: 'und', apoio: `${pct(t.doAno)} da meta anual de ${num(r.meta.anual)}`, cor: TINTA },
    { rotulo: 'ATENDIMENTO À META', valor: pct(t.doAte), unidade: '', apoio: `meta acumulada de ${num(Math.round(r.meta.ate))} soldas`, cor: t.doAte >= 1 ? VERDE : t.doAte < 0.8 ? VERMELHO : TINTA },
    { rotulo: 'MÉDIA POR DIA DE ESCALA', valor: num(t.mediaDiaTrab, 1), unidade: 'und/dia', apoio: `${num(t.diasTrabalho)} dias de escala de trabalho`, cor: TINTA },
    { rotulo: 'ÍNDICE DE RETRABALHO', valor: pct(t.retrabalho, 1), unidade: '', apoio: `${num(t.cortes)} cortes sobre as soldas`, cor: t.retrabalho <= 0.03 ? VERDE : TINTA },
  ];
  const cw = (W - 120 - 3 * 20) / 4;

  const linhasResumo = quebrar(resumo, 118);
  const yRes = 452;
  const hRes = 66 + linhasResumo.length * 26;

  // Mês a mês: barra de soldas, meta (traço) e desafio (pontilhado).
  const y0 = yRes + hRes + 60;
  const gx0 = 150;
  const gx1 = W - 100;
  const gyBase = y0 + 420;
  const gyTopo = y0 + 130;
  const maxMes = Math.max(1, ...r.meses.map((m) => Math.max(m.soldas, m.desafio)));
  const altura = (v: number) => ((gyBase - gyTopo) * v) / maxMes;
  const passo = (gx1 - gx0) / 12;
  const larg = Math.min(54, passo * 0.56);
  const passoGrade = [100, 200, 250].find((s) => maxMes / s <= 5) ?? 500;
  const grade = Array.from({ length: Math.floor(maxMes / passoGrade) + 1 }, (_, k) => k * passoGrade);
  const xMes = (m: number) => gx0 + passo * m + passo / 2;

  // Indicadores de produtividade.
  const yI = y0 + 540;
  const pr = r.produtividade;
  const indicadores = [
    { rotulo: 'Média nos dias com produção', valor: num(pr.mediaComSolda, 1), unidade: 'soldas/dia', apoio: `${num(pr.diasComSolda)} dias com solda no período` },
    { rotulo: 'Dias acima do desafio', valor: num(pr.acimaDesafio), unidade: `de ${num(r.disp.diasEscala)}`, apoio: `${pct(pr.acimaDesafio / Math.max(1, r.disp.diasEscala))} dos dias de escala` },
    { rotulo: 'Maior produção diária', valor: num(pr.melhorDiaSoldas), unidade: 'soldas', apoio: `em ${pr.melhorDia.slice(8, 10)}/${pr.melhorDia.slice(5, 7)}/${pr.melhorDia.slice(0, 4)}` },
    { rotulo: 'Meses com meta atingida', valor: num(pr.mesesNaMeta), unidade: 'de 12', apoio: `melhor mês: ${t.melhorMes} (${num(t.melhorMesSoldas)} soldas)` },
  ];
  const iw = (W - 120 - 3 * 20) / 4;

  // Disponibilidade operacional.
  const y1 = yI + 60 + 150 + 50;
  const d = r.disp;
  const bx0 = 100;
  const bx1 = W - 100;
  const yOrig = y1 + 60 + 236;
  const yRank = yOrig + 326;
  const altLinha = 46;
  const linhasP = d.linhasPerda;
  const ativ = d.linhasAtividade;
  const maxCausa = Math.max(1, ...linhasP.map((c) => c.dias));
  const yAtivTit = yRank + linhasP.length * altLinha + 44;
  const hD = yAtivTit + 30 + Math.ceil(ativ.length / 3) * 116 + 10 - (y1 + 60);

  // Manutenção do equipamento.
  const yM = y1 + 60 + hD + 50;
  const hM = 350;

  // Acumulado no ano.
  const yA = yM + 60 + hM + 50;
  const hA = 470;
  const acMeta = r.meses.reduce<number[]>((a, m) => [...a, (a.at(-1) ?? 0) + m.meta], []);
  const acDesafio = r.meses.reduce<number[]>((a, m, i) => [...a, (a.at(-1) ?? 0) + (i === 11 ? (m.desafio * m.meta) / Math.max(1, m.metaCheia) : m.desafio)], []);
  const maxA = Math.max(1, r.meta.desafioAnual, ...r.acum);
  const passoA = [500, 1000, 2000].find((s) => maxA / s <= 8) ?? 2500;
  const gradeA = Array.from({ length: Math.floor(maxA / passoA) + 1 }, (_, k) => k * passoA);
  const ax0 = 150;
  const ax1 = W - 110;
  const ayBase = yA + 50 + hA - 70;
  const ayTopo = yA + 50 + 120;
  const ay = (v: number) => ayBase - ((ayBase - ayTopo) * v) / maxA;
  const axp = (i: number) => ax0 + ((ax1 - ax0) * i) / 12;

  const yN = yA + 50 + hA + 40;
  const notas = [...r.notas, `Emitido em ${geradoEm}.`].join(' ').split('\n').flatMap((n) => quebrar(n, 150));
  const H = yN + notas.length * 22 + 60;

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
      <text x={58} y={160} fontSize={64} fontWeight={900} fill="#ffffff">
        Estaleiro de Soldas <tspan fill={ROXO_CLARO}>2026</tspan>
      </text>
      <text x={60} y={205} fontSize={22} fontWeight={500} fill="#9aa6b4">{`Soldas da Schlatter · ${r.periodo}`}</text>

      {/* Cartões */}
      {cartoes.map((c, i) => {
        const x = 60 + i * (cw + 20);
        return (
          <g key={c.rotulo}>
            <Cartao x={x} y={280} w={cw} h={150} />
            <rect x={x} y={302} width={4} height={22} rx={2} fill={ROXO_CLARO} />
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
      <rect x={60} y={yRes} width={6} height={hRes} rx={3} fill={ROXO_CLARO} />
      <text x={92} y={yRes + 36} fontSize={14} fontWeight={800} letterSpacing={2} fill={ROXO_CLARO}>SÍNTESE DO PERÍODO</text>
      {linhasResumo.map((l, i) => (
        <text key={i} x={92} y={yRes + 72 + i * 26} fontSize={18} fontWeight={500} fill="#dbe2ea">{l}</text>
      ))}

      {/* Mês a mês */}
      <Secao y={y0} titulo="Soldas realizadas por mês × meta" />
      <text x={60} y={y0 + 44} fontSize={14} fontWeight={500} fill={APAGADO}>Meta e desafio mensais do Dashboard da usina. Dezembro apurado até a data de corte, com a meta proporcional aos dias de escala.</text>
      <g>
        <rect x={W - 470} y={y0 - 1} width={16} height={16} rx={4} fill={ROXO} />
        <text x={W - 446} y={y0 + 12} fontSize={16} fontWeight={600} fill={APAGADO}>Soldas</text>
        <line x1={W - 360} x2={W - 340} y1={y0 + 7} y2={y0 + 7} stroke={TINTA} strokeWidth={3} />
        <text x={W - 332} y={y0 + 12} fontSize={16} fontWeight={600} fill={APAGADO}>Meta</text>
        <line x1={W - 250} x2={W - 230} y1={y0 + 7} y2={y0 + 7} stroke={VERDE} strokeWidth={3} strokeDasharray="3 3" />
        <text x={W - 222} y={y0 + 12} fontSize={16} fontWeight={600} fill={APAGADO}>Desafio</text>
      </g>
      <Cartao x={60} y={y0 + 70} w={W - 120} h={420} />
      {grade.map((v) => (
        <g key={v}>
          <line x1={gx0 - 20} x2={gx1 + 20} y1={gyBase - altura(v)} y2={gyBase - altura(v)} stroke={LINHA} strokeWidth={1.5} />
          <text x={gx0 - 30} y={gyBase - altura(v) + 5} textAnchor="end" fontSize={13} fontWeight={600} fill={APAGADO}>{num(v)}</text>
        </g>
      ))}
      {r.meses.map((m, i) => {
        const x = xMes(i);
        const h = Math.max(3, altura(m.soldas));
        const atingiu = m.soldas >= m.meta;
        const f = m.meta ? m.soldas / m.meta : 0;
        return (
          <g key={m.rotulo}>
            <rect x={x - larg / 2} y={gyBase - h} width={larg} height={h} rx={6} fill={atingiu ? ROXO : ROXO_CLARO} />
            <line x1={x - larg / 2 - 8} x2={x + larg / 2 + 8} y1={gyBase - altura(m.meta)} y2={gyBase - altura(m.meta)} stroke={TINTA} strokeWidth={3} />
            <line x1={x - larg / 2 - 8} x2={x + larg / 2 + 8} y1={gyBase - altura(m.desafio * (m.meta / Math.max(1, m.metaCheia)))} y2={gyBase - altura(m.desafio * (m.meta / Math.max(1, m.metaCheia)))} stroke={VERDE} strokeWidth={3} strokeDasharray="3 3" />
            <text x={x} y={gyBase - Math.max(h, altura(m.desafio * (m.meta / Math.max(1, m.metaCheia)))) - 12} textAnchor="middle" fontSize={14} fontWeight={800} fill={TINTA}>{num(m.soldas)}</text>
            <text x={x} y={gyBase + 28} textAnchor="middle" fontSize={15} fontWeight={600} fill={APAGADO}>{m.rotulo}</text>
            <text x={x} y={gyBase + 50} textAnchor="middle" fontSize={13} fontWeight={800} fill={atingiu ? VERDE : VERMELHO}>{pct(f)}</text>
          </g>
        );
      })}

      {/* Indicadores de produtividade */}
      <Secao y={yI} titulo="Indicadores de produtividade" />
      {indicadores.map((c, i) => {
        const x = 60 + i * (iw + 20);
        return (
          <g key={c.rotulo}>
            <Cartao x={x} y={yI + 60} w={iw} h={150} />
            <rect x={x} y={yI + 82} width={4} height={22} rx={2} fill={ROXO} />
            <text x={x + 22} y={yI + 99} fontSize={15} fontWeight={800} fill={TINTA}>{c.rotulo}</text>
            <text x={x + 22} y={yI + 156} fontSize={44} fontWeight={900} fill={TINTA}>
              {c.valor}
              <tspan fontSize={17} fontWeight={600} fill={APAGADO} dx={6}>{c.unidade}</tspan>
            </text>
            <text x={x + 22} y={yI + 188} fontSize={14} fontWeight={600} fill={APAGADO}>{c.apoio}</text>
          </g>
        );
      })}

      {/* Disponibilidade operacional */}
      {(() => {
        const partes = [
          { rotulo: 'com a meta do dia atingida', dias: d.naMeta, cor: ROXO },
          { rotulo: 'em atividades programadas', dias: d.programadas, cor: '#b3bcc7' },
          { rotulo: 'com perda de produção', dias: d.perdas, cor: VERMELHO },
        ];
        const grupos = GRUPOS_PERDA_ESTALEIRO.map((g) => ({ ...g, dias: d[g.chave] })).filter((g) => g.dias > 0).sort((a, b) => b.dias - a.dias);
        let bx = bx0;
        let ox = bx0;
        const tot = Math.max(1, d.perdas);
        return (
          <g>
            <Secao y={y1} titulo="Disponibilidade operacional" />
            <Cartao x={60} y={y1 + 60} w={W - 120} h={hD} />
            <text x={bx0} y={y1 + 104} fontSize={18} fontWeight={800} fill={TINTA}>Distribuição dos dias de escala</text>
            <text x={bx1} y={y1 + 104} textAnchor="end" fontSize={14} fontWeight={600} fill={APAGADO}>{`${num(d.diasEscala)} dias de trabalho na escala do estaleiro`}</text>
            {partes.map((p) => {
              const w = ((bx1 - bx0) * p.dias) / Math.max(1, d.diasEscala);
              const el = <rect key={p.rotulo} x={bx} y={y1 + 122} width={Math.max(0, w - 4)} height={16} rx={8} fill={p.cor} />;
              bx += w;
              return el;
            })}
            {partes.map((p, k) => {
              const x = bx0 + k * ((bx1 - bx0) / 3);
              return (
                <g key={`t${p.rotulo}`}>
                  <rect x={x} y={y1 + 160} width={4} height={62} rx={2} fill={p.cor} />
                  <text x={x + 18} y={y1 + 194} fontSize={34} fontWeight={900} fill={TINTA}>{pct(p.dias / Math.max(1, d.diasEscala))}</text>
                  <text x={x + 18} y={y1 + 218} fontSize={15} fontWeight={700} fill={TINTA}>{p.rotulo}</text>
                  <text x={x + 18} y={y1 + 238} fontSize={13} fontWeight={500} fill={APAGADO}>{`${num(p.dias)} dias`}</text>
                </g>
              );
            })}
            <line x1={bx0} x2={bx1} y1={y1 + 266} y2={y1 + 266} stroke={LINHA} strokeWidth={1.5} />

            {/* Origem das perdas */}
            <text x={bx0} y={yOrig + 22} fontSize={18} fontWeight={800} fill={TINTA}>Origem das perdas de produção</text>
            <text x={bx1} y={yOrig + 22} textAnchor="end" fontSize={14} fontWeight={700} fill={APAGADO}>{`Disponibilidade do equipamento ${pct(d.disponibilidade, 1)}`}</text>
            {grupos.map((g) => {
              const w = ((bx1 - bx0) * g.dias) / tot;
              const el = <rect key={g.codigo} x={ox} y={yOrig + 40} width={Math.max(0, w - 4)} height={16} rx={8} fill={g.cor} />;
              ox += w;
              return el;
            })}
            {grupos.map((g, k) => {
              const gx = bx0 + (k % 2) * 520;
              const gy = yOrig + 82 + Math.floor(k / 2) * 26;
              return (
                <g key={`g${g.codigo}`}>
                  <rect x={gx} y={gy - 11} width={12} height={12} rx={3} fill={g.cor} />
                  <text x={gx + 20} y={gy} fontSize={15} fontWeight={800} fill={g.codigo === 'SEMREG' ? APAGADO : g.cor === '#e0a32e' ? '#a8741a' : g.cor}>{`${g.rotulo} · ${num(g.dias)} dias (${pct(g.dias / tot)})`}</text>
                </g>
              );
            })}
            <text x={bx0} y={yOrig + 140} fontSize={13} fontWeight={500} fill={APAGADO}>Equipamento: avarias e manutenção corretiva da Schlatter (resfriamento, alinhamento, elétrica), da escovadora, do pórtico e dos rolos.</text>
            <text x={bx0} y={yOrig + 160} fontSize={13} fontWeight={500} fill={APAGADO}>Logística da usina: estoque do TLS sem espaço para as barras soldadas e equipe deslocada para trilheiros, descarga de trilhos e desempeno.</text>
            <text x={bx0} y={yOrig + 180} fontSize={13} fontWeight={500} fontStyle="italic" fill={APAGADO}>Disponibilidade = 1 − dias com perda por equipamento ÷ dias operacionais (dias de escala menos as atividades programadas).</text>
            <line x1={bx0} x2={bx1} y1={yOrig + 206} y2={yOrig + 206} stroke={LINHA} strokeWidth={1.5} />

            {/* Principais causas */}
            <text x={bx0} y={yRank - 88} fontSize={18} fontWeight={800} fill={TINTA}>Principais causas de perda de produção</text>
            <text x={bx0} y={yRank - 62} fontSize={14} fontWeight={500} fill={APAGADO}>{`Dias de escala com produção abaixo da meta ou sem produção, conforme o Dashboard e o relatório diário do grupo Rotina Usina (${num(d.perdas)} dias).`}</text>
            <rect x={bx0} y={yRank - 40} width={bx1 - bx0} height={24} rx={8} fill="#f3f5f8" />
            <text x={bx0 + 12} y={yRank - 23} fontSize={12} fontWeight={800} fill={APAGADO}>CAUSA</text>
            <text x={W - 330} y={yRank - 23} fontSize={12} fontWeight={800} fill={APAGADO}>GRUPO</text>
            <text x={bx1 - 12} y={yRank - 23} textAnchor="end" fontSize={12} fontWeight={800} fill={APAGADO}>DIAS</text>
            {linhasP.map((c, i) => {
              const y = yRank + i * altLinha;
              const w = Math.max(6, (300 * c.dias) / maxCausa);
              const g = GRUPOS_PERDA_ESTALEIRO.find((x) => x.codigo === c.grupo);
              return (
                <g key={c.codigo}>
                  {i > 0 && <line x1={bx0} x2={bx1} y1={y - 6} y2={y - 6} stroke={LINHA} strokeWidth={1.2} />}
                  <text x={bx0 + 12} y={y + 22} fontSize={16} fontWeight={700} fill={TINTA}>{c.rotulo}</text>
                  <rect x={430} y={y + 8} width={300} height={16} rx={5} fill="#f1f4f7" />
                  <rect x={430} y={y + 8} width={w} height={16} rx={5} fill={g?.cor ?? c.cor} />
                  <text x={746} y={y + 22} fontSize={15} fontWeight={800} fill={TINTA}>{pct(c.dias / Math.max(1, d.perdas))}</text>
                  <text x={W - 330} y={y + 22} fontSize={14} fontWeight={600} fill={APAGADO}>{g?.rotulo ?? '—'}</text>
                  <text x={bx1 - 12} y={y + 22} textAnchor="end" fontSize={18} fontWeight={900} fill={TINTA}>{num(c.dias)}</text>
                </g>
              );
            })}
            <line x1={bx0} x2={bx1} y1={yRank + linhasP.length * altLinha - 6} y2={yRank + linhasP.length * altLinha - 6} stroke={LINHA} strokeWidth={1.5} />

            {/* Atividades programadas */}
            <text x={bx0} y={yAtivTit} fontSize={16} fontWeight={800} fill={TINTA}>Atividades programadas</text>
            <text x={bx1} y={yAtivTit} textAnchor="end" fontSize={13} fontWeight={600} fill={APAGADO}>Dias de escala sem produção plena por atividade planejada</text>
            {ativ.map((l, i) => {
              const nc = Math.min(3, ativ.length);
              const wq = (bx1 - bx0 - (nc - 1) * 14) / nc;
              const x = bx0 + (i % nc) * (wq + 14);
              const y = yAtivTit + 16 + Math.floor(i / nc) * 116;
              return (
                <g key={l.codigo}>
                  <rect x={x} y={y} width={wq} height={100} rx={12} fill="#f6f8fa" stroke={LINHA} strokeWidth={1.5} />
                  <text x={x + 16} y={y + 30} fontSize={16} fontWeight={800} fill={TINTA}>{l.rotulo}</text>
                  <text x={x + 16} y={y + 70} fontSize={30} fontWeight={900} fill={TINTA}>{num(l.dias)}<tspan fontSize={15} fontWeight={600} fill={APAGADO} dx={6}>dias</tspan></text>
                  <text x={x + 16} y={y + 90} fontSize={12.5} fontWeight={600} fill={APAGADO}>{DESCRICAO_ATIVIDADE[l.codigo] ?? ''}</text>
                </g>
              );
            })}
          </g>
        );
      })()}

      {/* Manutenção do equipamento */}
      {(() => {
        const mt = r.manutencao;
        const stats = [
          { rotulo: 'dias com parada para manutenção', valor: mt.dias, cor: TINTA },
          { rotulo: 'manutenções programadas', valor: mt.programada, cor: '#8a96a6' },
          { rotulo: 'manutenções corretivas', valor: mt.corretiva, cor: VERMELHO },
          { rotulo: 'deles sem nenhuma solda no dia', valor: mt.semProducao, cor: TINTA },
        ];
        const sw = (W - 200) / 4;
        const mx0 = 160;
        const mx1 = W - 110;
        const mBase = yM + 60 + 318;
        const maxM = Math.max(1, ...mt.porMes.map(([a, b]) => a + b));
        const mh = (v: number) => (100 * v) / maxM;
        const mp = (mx1 - mx0) / 12;
        return (
          <g>
            <Secao y={yM} titulo="Manutenção do equipamento" />
            <Cartao x={60} y={yM + 60} w={W - 120} h={hM} />
            {stats.map((st, k) => (
              <g key={st.rotulo}>
                <rect x={100 + k * sw} y={yM + 92} width={4} height={56} rx={2} fill={st.cor} />
                <text x={118 + k * sw} y={yM + 128} fontSize={36} fontWeight={900} fill={TINTA}>{num(st.valor)}</text>
                <text x={118 + k * sw} y={yM + 150} fontSize={14} fontWeight={700} fill={APAGADO}>{st.rotulo}</text>
              </g>
            ))}
            <text x={100} y={yM + 184} fontSize={14} fontWeight={500} fill={APAGADO}>Inclui as paradas parciais (algumas horas) registradas no Dashboard e no relatório diário do grupo Rotina Usina.</text>
            <text x={100} y={yM + 204} fontSize={14} fontWeight={500} fill={APAGADO}>{`Em ${num(mt.naMeta)} desses dias a meta foi atingida mesmo com a parada.`}</text>
            {mt.porMes.map(([pg, cr], i) => {
              const x = mx0 + mp * i + mp / 2;
              const hp = mh(pg);
              const hc = mh(cr);
              return (
                <g key={i}>
                  <rect x={x - 16} y={mBase - hp} width={32} height={hp} rx={4} fill="#b3bcc7" />
                  <rect x={x - 16} y={mBase - hp - hc} width={32} height={hc} rx={4} fill={VERMELHO} />
                  {pg + cr > 0 && <text x={x} y={mBase - hp - hc - 8} textAnchor="middle" fontSize={13} fontWeight={800} fill={TINTA}>{pg + cr}</text>}
                  <text x={x} y={mBase + 20} textAnchor="middle" fontSize={13} fontWeight={600} fill={APAGADO}>{r.meses[i]?.rotulo}</text>
                </g>
              );
            })}
            <line x1={mx0} x2={mx1} y1={mBase} y2={mBase} stroke={LINHA} strokeWidth={1.5} />
            <rect x={W - 330} y={yM + 186} width={12} height={12} rx={3} fill="#b3bcc7" />
            <text x={W - 312} y={yM + 197} fontSize={13} fontWeight={600} fill={APAGADO}>Programada</text>
            <rect x={W - 220} y={yM + 186} width={12} height={12} rx={3} fill={VERMELHO} />
            <text x={W - 202} y={yM + 197} fontSize={13} fontWeight={600} fill={APAGADO}>Corretiva</text>
          </g>
        );
      })()}

      {/* Acumulado no ano */}
      <Secao y={yA} titulo="Evolução acumulada × meta" />
      <g>
        <line x1={W - 520} x2={W - 502} y1={yA + 7} y2={yA + 7} stroke={ROXO} strokeWidth={4} />
        <text x={W - 494} y={yA + 12} fontSize={16} fontWeight={600} fill={APAGADO}>Realizado</text>
        <line x1={W - 380} x2={W - 362} y1={yA + 7} y2={yA + 7} stroke={TINTA} strokeWidth={3} strokeDasharray="6 5" />
        <text x={W - 354} y={yA + 12} fontSize={16} fontWeight={600} fill={APAGADO}>Meta</text>
        <line x1={W - 270} x2={W - 252} y1={yA + 7} y2={yA + 7} stroke={VERDE} strokeWidth={3} strokeDasharray="2 5" />
        <text x={W - 244} y={yA + 12} fontSize={16} fontWeight={600} fill={APAGADO}>Desafio</text>
      </g>
      <Cartao x={60} y={yA + 50} w={W - 120} h={hA} />
      {gradeA.map((v) => (
        <g key={v}>
          <line x1={ax0 - 20} x2={ax1 + 20} y1={ay(v)} y2={ay(v)} stroke={LINHA} strokeWidth={1.5} />
          <text x={ax0 - 30} y={ay(v) + 5} textAnchor="end" fontSize={13} fontWeight={600} fill={APAGADO}>{num(v)}</text>
        </g>
      ))}
      <path d={`M ${axp(0)} ${ay(0)} ${r.acum.map((v, i) => `L ${axp(i + 1)} ${ay(v)}`).join(' ')} L ${axp(r.acum.length)} ${ay(0)} Z`} fill="url(#es-area)" />
      <path d={`M ${axp(0)} ${ay(0)} ${acDesafio.map((v, i) => `L ${axp(i + 1)} ${ay(v)}`).join(' ')}`} fill="none" stroke={VERDE} strokeWidth={3} strokeDasharray="2 5" />
      <path d={`M ${axp(0)} ${ay(0)} ${acMeta.map((v, i) => `L ${axp(i + 1)} ${ay(v)}`).join(' ')}`} fill="none" stroke={TINTA} strokeWidth={3} strokeDasharray="6 5" />
      <path d={`M ${axp(0)} ${ay(0)} ${r.acum.map((v, i) => `L ${axp(i + 1)} ${ay(v)}`).join(' ')}`} fill="none" stroke={ROXO} strokeWidth={4} strokeLinejoin="round" />
      {r.acum.map((v, i) => (
        <g key={i}>
          <circle cx={axp(i + 1)} cy={ay(v)} r={5} fill="#ffffff" stroke={ROXO} strokeWidth={3} />
          <text x={axp(i + 1)} y={ay(v) - 14} textAnchor="middle" fontSize={13} fontWeight={800} fill={v >= (acMeta[i] ?? 0) ? VERDE : TINTA}>{num(v)}</text>
          <text x={axp(i + 1)} y={ay(0) + 30} textAnchor="middle" fontSize={15} fontWeight={600} fill={APAGADO}>{r.meses[i]?.rotulo}</text>
        </g>
      ))}
      {(() => {
        const real = r.acum.at(-1) ?? 0;
        const meta = acMeta.at(-1) ?? 0;
        const dif = real - meta;
        return (
          <text x={100} y={yA + 96} fontSize={17} fontWeight={600} fill={APAGADO}>
            {'Volume acumulado de '}
            <tspan fontWeight={900} fill={TINTA}>{`${num(real)} soldas`}</tspan>
            {', '}
            <tspan fontWeight={900} fill={dif >= 0 ? VERDE : VERMELHO}>{num(Math.abs(Math.round(dif)))}</tspan>
            {` ${dif >= 0 ? 'acima' : 'abaixo'} da meta acumulada (${num(Math.round(meta))}) e ${pct(t.doDesafio)} do desafio acumulado (${num(Math.round(r.meta.desafioAte))}).`}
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

import type { FolhaInfra } from '@/lib/domain/trilhoInfra';
import { TRACO_RUMO } from '@/components/ui/logoRumo';

/** Folha "Trilho infra" para enviar à coordenação: um SVG, para ver na tela e baixar como PNG. */
const L = 1240;
const COR = { tinta: '#111827', muda: '#6b7280', linha: '#e5e7eb', faixa: '#f1f5f9', azul: '#1d4ed8', rumo: '#003865' };
const FONTE = 'Inter, "Segoe UI", Arial, Helvetica, sans-serif';

const br = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const metros = (v: number) => `${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`;
const int = (v: number) => v.toLocaleString('pt-BR');

export function FolhaTrilhoInfra({ folha, id }: { folha: FolhaInfra; id?: string }) {
  const ALT = 46;
  const COL = { data: 64, local: 250, barras: 960, metros: 1176 };
  const primeiro = folha.dias[0]?.data ?? '';
  const ultimo = folha.dias.at(-1)?.data ?? '';
  const periodo = primeiro === ultimo ? br(primeiro) : `${br(primeiro)} a ${br(ultimo)}`;
  const topo = 330;
  const linhas = folha.dias.reduce((t, d) => t + d.linhas.length + 1, 0);
  const fimTabela = topo + (linhas + 1) * ALT;
  const altura = fimTabela + 150;
  // Posição vertical de cada dia, contando as linhas dos dias de cima.
  const inicios = folha.dias.map((_, i) => topo + folha.dias.slice(0, i).reduce((t, d) => t + (d.linhas.length + 1) * ALT, 0));

  return (
    <svg id={id} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${L} ${altura}`} width={L} height={altura} fontFamily={FONTE} role="img" aria-label={`Trilho infra, ${periodo}: ${int(folha.total.barras)} barras, ${metros(folha.total.metros)}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <rect width={L} height={altura} fill="#ffffff" />
      <rect width={L} height={128} fill={COR.rumo} />
      <text x={64} y={62} fontSize={34} fontWeight={800} fill="#ffffff">Trilho infra</text>
      <text x={64} y={98} fontSize={20} fill="#dbeafe">Trilhos que não serão recolhidos na região de Serra · {periodo}</text>
      <path transform="translate(1016 44) scale(1.6)" d={TRACO_RUMO} fill="#ffffff" fillRule="evenodd" />

      {[
        { rotulo: 'TOTAL EM METROS', valor: metros(folha.total.metros), x: 64 },
        { rotulo: 'TOTAL EM BARRAS', valor: int(folha.total.barras), x: 520 },
      ].map((k) => (
        <g key={k.rotulo}>
          <text x={k.x} y={182} fontSize={17} fontWeight={700} fill={COR.muda}>{k.rotulo}</text>
          <text x={k.x} y={234} fontSize={46} fontWeight={800} fill={COR.azul}>{k.valor}</text>
        </g>
      ))}

      <g fontSize={16} fontWeight={700} fill={COR.muda}>
        <text x={COL.data} y={topo - 24}>DATA</text>
        <text x={COL.local} y={topo - 24}>SUB E KM</text>
        <text x={COL.barras} y={topo - 24} textAnchor="end">BARRAS</text>
        <text x={COL.metros} y={topo - 24} textAnchor="end">METROS</text>
      </g>
      <line x1={64} x2={1176} y1={topo - 8} y2={topo - 8} stroke={COR.tinta} strokeWidth={2} />

      {folha.dias.map((d, i) => (
        <g key={d.data}>
          {d.linhas.map((l, j) => {
            const y = inicios[i] + j * ALT;
            return (
              <g key={j} fontSize={20} fill={COR.tinta}>
                {j === 0 && <text x={COL.data} y={y + 30} fontWeight={700}>{br(d.data)}</text>}
                <text x={COL.local} y={y + 30}>{[l.sub && `SUB ${l.sub}`, l.km, l.ativo].filter(Boolean).join(' · ') || 'Não informado'}</text>
                <text x={COL.barras} y={y + 30} textAnchor="end">{int(l.barras)}</text>
                <text x={COL.metros} y={y + 30} textAnchor="end">{metros(l.metros)}</text>
                <line x1={COL.local} x2={1176} y1={y + ALT} y2={y + ALT} stroke={COR.linha} />
              </g>
            );
          })}
          <g fontSize={20} fontWeight={700} fill={COR.tinta}>
            <rect x={64} y={inicios[i] + d.linhas.length * ALT + 2} width={1112} height={ALT - 8} fill={COR.faixa} />
            <text x={COL.local} y={inicios[i] + d.linhas.length * ALT + 28}>Total do dia</text>
            <text x={COL.barras} y={inicios[i] + d.linhas.length * ALT + 28} textAnchor="end">{int(d.barras)}</text>
            <text x={COL.metros} y={inicios[i] + d.linhas.length * ALT + 28} textAnchor="end">{metros(d.metros)}</text>
          </g>
        </g>
      ))}

      <rect x={64} y={fimTabela - ALT + 6} width={1112} height={ALT} fill={COR.azul} />
      <g fontSize={22} fontWeight={800} fill="#ffffff">
        <text x={COL.local} y={fimTabela - ALT + 36}>TOTAL</text>
        <text x={COL.barras} y={fimTabela - ALT + 36} textAnchor="end">{int(folha.total.barras)}</text>
        <text x={COL.metros} y={fimTabela - ALT + 36} textAnchor="end">{metros(folha.total.metros)}</text>
      </g>

      <text x={64} y={fimTabela + 58} fontSize={19} fill={COR.tinta}>Estes trilhos não passaram pelos processos de qualidade realizados pela usina.</text>
      <text x={64} y={fimTabela + 110} fontSize={15} fill={COR.muda}>Fonte: Controle de Trilhos, Usina de Trilhos ZTP.</text>
    </svg>
  );
}

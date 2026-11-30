import type { MediasPeriodo as Medias } from '@/lib/producao/mediasPeriodo';

const COR = { barra: 'var(--primary)', grade: 'var(--line)', texto: 'var(--ink)', muda: 'var(--ink-muted)', media: 'var(--warn)' };

const num = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const hm = (min: number) => `${Math.floor(min / 60)}h${String(Math.round(min % 60)).padStart(2, '0')}`;
const dataCurta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** Topo do eixo arredondado para cima e passo das linhas de grade. */
function eixo(maximo: number): { max: number; passo: number } {
  const passos = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500];
  const passo = passos.find((p) => maximo / p <= 5) ?? 1000;
  return { max: Math.max(passo, Math.ceil(maximo / passo) * passo), passo };
}

function GraficoBarras({ itens, media, rotuloMedia, decimais }: { itens: { rotulo: string; valor: number; parcial?: boolean }[]; media?: number | null; rotuloMedia?: string; decimais: boolean }) {
  const L = 720, A = 250, x0 = 34, x1 = 712, yTopo = 22, yBase = 210;
  const { max, passo } = eixo(Math.max(1, ...itens.map((i) => i.valor), media ?? 0));
  const y = (v: number) => yBase - (v / max) * (yBase - yTopo);
  const g = (x1 - x0) / Math.max(itens.length, 1);
  const bw = Math.max(2, Math.min(44, g * 0.6));
  const cadaRotulo = Math.ceil(itens.length / 16);
  const mostrarValor = itens.length <= 24;
  const marcas: number[] = [];
  for (let v = 0; v <= max; v += passo) marcas.push(v);
  return (
    <svg viewBox={`0 0 ${L} ${A}`} className="block h-auto w-full" role="img" fontFamily="inherit">
      {marcas.map((v) => (
        <g key={v}>
          <line x1={x0} x2={x1} y1={y(v)} y2={y(v)} stroke={COR.grade} />
          <text x={x0 - 6} y={y(v) + 4} fontSize={11} fill={COR.muda} textAnchor="end">{v}</text>
        </g>
      ))}
      {itens.map((it, i) => {
        const cx = x0 + g * (i + 0.5);
        const abaixo = media != null && it.valor < media;
        return (
          <g key={`${it.rotulo}-${i}`}>
            {it.parcial ? (
              <rect x={cx - bw / 2} y={y(it.valor)} width={bw} height={yBase - y(it.valor)} rx={3} fill="none" stroke={COR.barra} strokeDasharray="4 3" />
            ) : (
              <rect x={cx - bw / 2} y={y(it.valor)} width={bw} height={yBase - y(it.valor)} rx={3} fill={COR.barra} opacity={abaixo ? 0.5 : 1} />
            )}
            {mostrarValor && <text x={cx} y={y(it.valor) - 6} fontSize={12} fontWeight={700} fill={COR.texto} textAnchor="middle">{decimais ? num(it.valor) : it.valor}</text>}
            {i % cadaRotulo === 0 && <text x={cx} y={yBase + 18} fontSize={11} fill={COR.muda} textAnchor="middle">{it.rotulo}</text>}
          </g>
        );
      })}
      {media != null && (
        <>
          <line x1={x0} x2={x1} y1={y(media)} y2={y(media)} stroke={COR.media} strokeWidth={2} strokeDasharray="7 5" />
          <text x={x1} y={y(media) - 6} fontSize={12} fontWeight={700} fill={COR.media} textAnchor="end">{rotuloMedia}</text>
        </>
      )}
      <line x1={x0} x2={x1} y1={yBase} y2={yBase} stroke={COR.muda} />
    </svg>
  );
}

function Cartao({ rotulo, valor, nota }: { rotulo: string; valor: string; nota: string }) {
  return (
    <div className="card space-y-1 p-4">
      <p className="kv-label">{rotulo}</p>
      <p className="text-xs text-ink-muted">{nota}</p>
      <p className="text-2xl font-semibold tabular-nums">{valor}</p>
    </div>
  );
}

/** Médias do período (cartões) e os três gráficos: soldas por dia, média em cada hora e tempo parado por motivo. */
export function MediasPeriodo({ m }: { m: Medias }) {
  if (m.diasConsiderados === 0 && !m.parcial) return null;
  const maxMotivo = Math.max(1, ...m.motivos.map((x) => x.minutos));
  const notaDias = `${m.diasConsiderados} ${m.diasConsiderados === 1 ? 'dia' : 'dias'}${m.parcial ? ', sem hoje' : ''}`;
  return (
    <section className="space-y-4">
      <div>
        <h2 className="section-title">Médias do período</h2>
        {m.parcial && <p className="text-sm text-ink-muted">Hoje ({dataCurta(m.parcial)}) ainda está em andamento e fica fora das médias.</p>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Cartao rotulo="Soldas por dia" nota={`Média de ${notaDias}`} valor={m.soldasDia != null ? num(m.soldasDia) : '—'} />
        <Cartao rotulo="Soldas por hora rodando" nota="Só o tempo sem parada" valor={m.soldasHoraRodando != null ? num(m.soldasHoraRodando) : '—'} />
        <Cartao rotulo="TLS por dia" nota="Média de TLS formados" valor={m.tlsDia != null ? num(m.tlsDia) : '—'} />
        <Cartao rotulo="Parado por dia" nota="Média de tempo parado" valor={m.paradoDiaMin != null ? hm(m.paradoDiaMin) : '—'} />
      </div>

      <div className="card space-y-2 p-4">
        <p className="font-semibold">Soldas por dia</p>
        <p className="text-xs text-ink-muted">A linha tracejada é a média. Barras mais apagadas ficaram abaixo dela.{m.parcial ? ' A barra pontilhada é hoje, ainda em andamento.' : ''}</p>
        <GraficoBarras
          itens={m.porDia.map((d) => ({ rotulo: dataCurta(d.data), valor: d.soldas, parcial: d.parcial }))}
          media={m.soldasDia}
          rotuloMedia={m.soldasDia != null ? `média ${num(m.soldasDia)}` : undefined}
          decimais={false}
        />
      </div>

      {m.porHora.length > 0 && (
        <div className="card space-y-2 p-4">
          <p className="font-semibold">Média de soldas em cada hora</p>
          <p className="text-xs text-ink-muted">Média de todos os dias do período, hora por hora do turno.</p>
          <GraficoBarras itens={m.porHora.map((h) => ({ rotulo: `${h.hora.slice(0, 2)}h`, valor: h.media }))} decimais />
        </div>
      )}

      {m.motivos.length > 0 && (
        <div className="card space-y-3 p-4">
          <div>
            <p className="font-semibold">Onde foi o tempo parado</p>
            <p className="text-xs text-ink-muted">Soma do período por motivo, os maiores primeiro. Consertos e trocas de peça entram em Manutenção.</p>
          </div>
          <ul className="space-y-2">
            {m.motivos.map((x) => (
              <li key={x.motivo} className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 text-sm sm:grid-cols-[minmax(0,14rem)_1fr_auto]">
                <span className="truncate text-right" title={x.motivo}>{x.motivo}</span>
                <span className="h-4 rounded" style={{ width: `${Math.max(2, (x.minutos / maxMotivo) * 100)}%`, background: 'var(--primary)' }} />
                <span className="font-semibold tabular-nums">{hm(x.minutos)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

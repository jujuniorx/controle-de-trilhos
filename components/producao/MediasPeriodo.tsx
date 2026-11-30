import type { MediasPeriodo as Medias } from '@/lib/producao/mediasPeriodo';

const COR = { barra: 'var(--primary)', grade: 'var(--line)', texto: 'var(--ink)', muda: 'var(--ink-muted)', media: 'var(--warn)' };

const num = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const hm = (min: number) => `${Math.floor(min / 60)}h${String(Math.round(min % 60)).padStart(2, '0')}`;
const TITULO_SERIE = { dia: 'Soldas por dia', semana: 'Soldas por dia, semana a semana', mes: 'Soldas por dia, mês a mês' } as const;
const dataCurta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** Topo do eixo arredondado para cima e passo das linhas de grade. */
function eixo(maximo: number): { max: number; passo: number } {
  const passos = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500];
  const passo = passos.find((p) => maximo / p <= 5) ?? 1000;
  return { max: Math.max(passo, Math.ceil(maximo / passo) * passo), passo };
}

interface ItemBarra { rotulo: string; valor: number; parcial?: boolean }

/** Um tamanho de gráfico: o do celular tem menos largura, letras maiores e menos rótulos. */
function Barras({ itens, media, rotuloMedia, decimais, celular }: { itens: ItemBarra[]; media?: number | null; rotuloMedia?: string; decimais: boolean; celular: boolean }) {
  const L = celular ? 360 : 720, A = celular ? 230 : 250, x0 = celular ? 28 : 34, x1 = L - 6, yTopo = 26, yBase = A - 34;
  const fonte = celular ? 13 : 11;
  const { max, passo } = eixo(Math.max(1, ...itens.map((i) => i.valor), media ?? 0));
  const y = (v: number) => yBase - (v / max) * (yBase - yTopo);
  const g = (x1 - x0) / Math.max(itens.length, 1);
  const bw = Math.max(3, Math.min(celular ? 30 : 44, g * 0.62));
  const maxRotulos = celular ? 6 : 14;
  const cadaRotulo = Math.max(1, Math.ceil(itens.length / maxRotulos));
  const mostrarValor = itens.length <= (celular ? 12 : 24);
  const marcas: number[] = [];
  for (let v = 0; v <= max; v += passo) marcas.push(v);
  const txtMedia = rotuloMedia ?? '';
  const larguraMedia = txtMedia.length * 7 + 10;
  return (
    <svg viewBox={`0 0 ${L} ${A}`} className={`h-auto w-full ${celular ? 'block sm:hidden' : 'hidden sm:block'}`} role="img" fontFamily="inherit">
      {marcas.map((v) => (
        <g key={v}>
          <line x1={x0} x2={x1} y1={y(v)} y2={y(v)} stroke={COR.grade} />
          <text x={x0 - 6} y={y(v) + 4} fontSize={fonte} fill={COR.muda} textAnchor="end">{v}</text>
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
              <rect x={cx - bw / 2} y={y(it.valor)} width={bw} height={yBase - y(it.valor)} rx={3} fill={COR.barra} opacity={abaixo ? 0.45 : 1} />
            )}
            {mostrarValor && <text x={cx} y={y(it.valor) - 6} fontSize={fonte + 1} fontWeight={700} fill={COR.texto} textAnchor="middle">{decimais ? num(it.valor) : it.valor}</text>}
            {i % cadaRotulo === 0 && <text x={cx} y={yBase + 20} fontSize={fonte} fill={COR.muda} textAnchor="middle">{it.rotulo}</text>}
          </g>
        );
      })}
      <line x1={x0} x2={x1} y1={yBase} y2={yBase} stroke={COR.muda} />
      {media != null && (
        <>
          <line x1={x0} x2={x1} y1={y(media)} y2={y(media)} stroke={COR.media} strokeWidth={2} strokeDasharray="7 5" />
          <rect x={x1 - larguraMedia} y={Math.max(0, y(media) - 22)} width={larguraMedia} height={18} rx={4} fill="var(--surface)" stroke={COR.media} />
          <text x={x1 - larguraMedia / 2} y={Math.max(0, y(media) - 22) + 13} fontSize={12} fontWeight={700} fill={COR.media} textAnchor="middle">{txtMedia}</text>
        </>
      )}
    </svg>
  );
}

function GraficoBarras(p: { itens: ItemBarra[]; media?: number | null; rotuloMedia?: string; decimais: boolean }) {
  return (
    <>
      <Barras {...p} celular />
      <Barras {...p} celular={false} />
    </>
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
        <p className="font-semibold">{TITULO_SERIE[m.agrupamento]}</p>
        <p className="text-xs text-ink-muted">
          {m.agrupamento === 'dia' ? 'A linha tracejada é a média.' : `Período longo: cada barra é a média de soldas por dia ${m.agrupamento === 'semana' ? 'da semana' : 'do mês'}; a linha tracejada é a média do período.`} Barras mais apagadas ficaram abaixo da média.
          {m.parcial ? ' A barra pontilhada inclui hoje, ainda em andamento.' : ''}
        </p>
        <GraficoBarras
          itens={m.serie}
          media={m.soldasDia}
          rotuloMedia={m.soldasDia != null ? `média ${num(m.soldasDia)}` : undefined}
          decimais={m.agrupamento !== 'dia'}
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
              <li key={x.motivo} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 text-sm sm:grid-cols-[minmax(0,14rem)_1fr_auto]">
                <span className="truncate sm:text-right" title={x.motivo}>{x.motivo}</span>
                <span className="order-3 col-span-2 h-3 rounded sm:order-none sm:col-span-1 sm:h-4" style={{ width: `${Math.max(2, (x.minutos / maxMotivo) * 100)}%`, background: 'var(--primary)' }} />
                <span className="font-semibold tabular-nums">{hm(x.minutos)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

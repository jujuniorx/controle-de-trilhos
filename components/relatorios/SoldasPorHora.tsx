'use client';

import { useState } from 'react';
import { BaixarImagemSerra } from './BaixarImagemSerra';
import { HORAS_TURNO, MESES, soldasPorHora, type Agrupamento, type DiaSoldas, type Resumo } from '@/lib/domain/soldasPorHora';

const num = (v: number, casas = 0) => v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
const hh = (h: number) => `${String(h).padStart(2, '0')}h`;
const VER_POR: [Agrupamento, string][] = [['mes', 'Mês'], ['semana', 'Semana'], ['dia', 'Dia'], ['hora', 'Hora']];
const NOME_POR: Record<Agrupamento, string> = { mes: 'por mês', semana: 'por semana', dia: 'por dia', hora: 'em cada hora do dia' };

/** Filtros e o quadro de soldas por hora do estaleiro. */
export function SoldasPorHora({ dias, ano, mesInicial }: { dias: DiaSoldas[]; ano: number; mesInicial: number }) {
  const [mes, setMes] = useState(mesInicial);
  const [por, setPor] = useState<Agrupamento>(mesInicial ? 'dia' : 'mes');
  const [horas, setHoras] = useState<number[]>(HORAS_TURNO);

  const ultimoMes = Math.max(0, ...dias.filter((d) => d.soldas > 0).map((d) => Number(d.data.slice(5, 7))));
  const mesesComSolda = MESES.map((nome, i) => ({ nome, n: i + 1 })).filter(({ n }) => dias.some((d) => d.soldas > 0 && Number(d.data.slice(5, 7)) === n));
  const r = soldasPorHora(dias, { mes, por, horas });

  // Um ano inteiro dia a dia não cabe no quadro: ao pedir por dia, escolhe o último mês.
  const escolherPor = (p: Agrupamento) => {
    setPor(p);
    if (p === 'dia' && mes === 0) setMes(ultimoMes);
    if (p === 'mes') setMes(0);
  };
  const escolherMes = (m: number) => {
    setMes(m);
    if (m === 0 && por === 'dia') setPor('mes');
    if (m !== 0 && por === 'mes') setPor('dia');
  };
  const alternarHora = (h: number) => {
    const novas = horas.includes(h) ? horas.filter((x) => x !== h) : [...horas, h].sort((a, b) => a - b);
    if (novas.length) setHoras(novas);
  };

  return (
    <section className="space-y-3" aria-label="Soldas por hora">
      <div className="flex items-center justify-between gap-3">
        <h2 className="card-title !mb-0">Soldas por hora</h2>
        <BaixarImagemSerra svgId="grafico-soldas-hora" nomeArquivo={`soldas-por-hora-${ano}.png`} />
      </div>

      <div className="card space-y-3">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            Período
            <select className="input w-auto" value={mes} onChange={(e) => escolherMes(Number(e.target.value))}>
              <option value={0}>Ano todo</option>
              {mesesComSolda.map((m) => (
                <option key={m.n} value={m.n}>{m.nome}</option>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-2 text-sm" role="group" aria-label="Ver por">
            Ver por
            {VER_POR.map(([valor, nome]) => (
              <button key={valor} type="button" aria-pressed={por === valor} onClick={() => escolherPor(valor)} className={`btn ${por === valor ? 'btn-primary' : 'btn-secondary'}`}>
                {nome}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Horas">
          Horas
          {HORAS_TURNO.map((h) => (
            <button key={h} type="button" aria-pressed={horas.includes(h)} onClick={() => alternarHora(h)} className={`btn ${horas.includes(h) ? 'btn-primary' : 'btn-secondary'}`}>
              {hh(h)}
            </button>
          ))}
          <button type="button" className="btn btn-secondary" onClick={() => setHoras(HORAS_TURNO)}>Todas</button>
        </div>
      </div>

      {r.barras.length === 0 ? (
        <div className="card">Nenhuma solda nesse período e nessas horas.</div>
      ) : (
        <div className="card overflow-x-auto p-0" style={{ background: '#ffffff' }}>
          <div style={{ minWidth: 720 }}>
            <SoldasPorHoraSvg r={r} ano={ano} mes={mes} por={por} horas={horas} id="grafico-soldas-hora" />
          </div>
        </div>
      )}
    </section>
  );
}

/** Um quadro só, pronto para mandar: a média do que foi escolhido e uma barra por mês, semana, dia ou hora. */
export function SoldasPorHoraSvg({ r, ano, mes, por, horas, id }: { r: Resumo; ano: number; mes: number; por: Agrupamento; horas: number[]; id: string }) {
  const n = Math.max(r.barras.length, 1);
  const maior = Math.max(...r.barras.map((b) => b.porHora), r.porHora ?? 0, 1);
  const base = 450;
  const altura = 250;
  const passo = 1100 / n;
  const largura = Math.min(56, passo * 0.7);
  const fonte = n > 30 ? 12 : n > 16 ? 15 : 20;
  const pularRotulo = n > 30 ? 2 : 1;
  const yMedia = base - ((r.porHora ?? 0) / maior) * altura;
  const periodo = mes ? `${MESES[mes - 1]}/${ano}` : String(ano);
  const quaisHoras = horas.length === HORAS_TURNO.length ? 'turno inteiro' : `só ${horas.map(hh).join(', ')}`;

  return (
    <svg id={id} viewBox="0 0 1200 580" width="1200" height="580" style={{ width: '100%', height: 'auto' }} fontFamily="Arial, sans-serif" role="img" aria-label={`Soldas por hora no estaleiro, ${periodo}`}>
      <rect width="1200" height="580" fill="#ffffff" />
      <text x="50" y="58" fontSize="32" fontWeight="700" fill="#0B1B31">Soldas por hora no estaleiro em {periodo}</text>
      <text x="50" y="90" fontSize="18" fill="#555555">
        Média: <tspan fontWeight="700" fill="#0F5FCC">{num(r.porHora ?? 0, 2)}</tspan> ({num(r.soldas)} soldas em {r.dias} dias), {NOME_POR[por]}
      </text>
      <text x="50" y="116" fontSize="15" fill="#555555">Horas: {quaisHoras}</text>
      <line x1="50" x2="1150" y1={yMedia} y2={yMedia} stroke="#999999" strokeDasharray="6 6" />
      {r.barras.map((b, i) => {
        const x = 50 + passo * i + passo / 2;
        const h = (b.porHora / maior) * altura;
        return (
          <g key={b.chave} textAnchor="middle">
            <rect x={x - largura / 2} y={base - h} width={largura} height={h} rx="3" fill="#0F5FCC" />
            <text x={x} y={base - h - 8} fontSize={fonte} fontWeight="700" fill="#0B1B31" stroke="#ffffff" strokeWidth="4" paintOrder="stroke">{num(b.porHora, 1)}</text>
            {i % pularRotulo === 0 && <text x={x} y={base + 26} fontSize={Math.min(fonte, 18)} fontWeight="700" fill="#0B1B31">{b.rotulo}</text>}
            {por === 'mes' && <text x={x} y={base + 50} fontSize="15" fill="#555555">{b.dias} dias</text>}
          </g>
        );
      })}
      <line x1="50" x2="1150" y1={base} y2={base} stroke="#cccccc" />
      {por === 'semana' && <text x="50" y="515" fontSize="15" fill="#555555">Cada barra é uma semana, identificada pela segunda-feira.</text>}
      <text x="50" y="550" fontSize="15" fill="#555555">
        Só dias úteis com solda, sem o almoço. {r.usaHoraAHora ? 'Conta feita com o registro hora a hora.' : 'Turno de 9 horas (sexta 8).'} Linha tracejada: média.
      </text>
    </svg>
  );
}

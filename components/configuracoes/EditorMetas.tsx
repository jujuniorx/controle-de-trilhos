'use client';

import { useState } from 'react';
import { CampoNumero, Chave, FormConfig } from '@/components/configuracoes/FormConfig';
import { IconeLixeira, IconeMais } from '@/components/icones/Icones';
import { distribuir, NOMES_MESES, type CaminhaoCadastro, type MetasAno, type PeriodoFora } from '@/lib/config/padroes';
import { salvarMetasAction } from '@/app/admin/(protegido)/configuracoes/actions';

const fmt = (n: number, casas = 0) => (Number.isFinite(n) ? n.toLocaleString('pt-BR', { maximumFractionDigits: casas }) : '—');
const soma = (v: number[]) => v.reduce((t, x) => t + (Number.isFinite(x) ? x : 0), 0);

/** Barras dos 12 meses com a linha da meta acumulada por cima: mostra o formato da curva enquanto edita. */
function MiniCurva({ meses, cor }: { meses: number[]; cor: string }) {
  const W = 600;
  const H = 120;
  const max = Math.max(1, ...meses.map((m) => (Number.isFinite(m) ? m : 0)));
  const total = Math.max(1, soma(meses));
  const larg = W / 12;
  let acum = 0;
  const pontos = meses.map((m, i) => {
    acum += Number.isFinite(m) ? m : 0;
    return `${(i + 1) * larg},${H - 8 - (acum / total) * (H - 20)}`;
  });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="cfg-curva" role="img" aria-label="Meta de cada mês e meta acumulada no ano">
      {meses.map((m, i) => {
        const h = ((Number.isFinite(m) ? m : 0) / max) * (H - 40);
        return <rect key={i} x={i * larg + larg * 0.2} y={H - 8 - h} width={larg * 0.6} height={h} rx={4} className="cfg-curva-barra" />;
      })}
      <polyline points={`0,${H - 8} ${pontos.join(' ')}`} fill="none" stroke={cor} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={W} cy={12} r={4} fill={cor} />
    </svg>
  );
}

export function MetaCaminhoes({ ano, inicial, caminhoes }: { ano: number; inicial: MetasAno['caminhao']; caminhoes: CaminhaoCadastro[] }) {
  const [meses, setMeses] = useState(inicial.meses);
  const [contam, setContam] = useState(inicial.contam);
  const [fora, setFora] = useState<PeriodoFora[]>(inicial.foraDaMeta);
  const [alvo, setAlvo] = useState(soma(inicial.meses));
  const total = soma(meses);
  const nome = (cw: string) => caminhoes.find((c) => c.codigo === cw)?.apelido ?? cw;
  const payload = { meses, contam, foraDaMeta: fora };
  const desfazer = () => {
    setMeses(inicial.meses);
    setContam(inicial.contam);
    setFora(inicial.foraDaMeta);
    setAlvo(soma(inicial.meses));
  };

  return (
    <FormConfig acao={salvarMetasAction} payload={payload} extras={{ ano: String(ano), parte: 'caminhao' }} aoDesfazer={desfazer} rotuloSalvar="Salvar meta dos caminhões">
      <div className="cfg-destaque">
        <div>
          <p className="cfg-destaque-rotulo">Meta do ano</p>
          <p className="cfg-destaque-valor">
            {fmt(total)} <span>soldas</span>
          </p>
          <p className="cfg-destaque-apoio">soma dos 12 meses abaixo · conta {contam.map(nome).join(' + ') || 'nenhum caminhão'}</p>
        </div>
        <div className="cfg-distribuir">
          <CampoNumero id={`alvo-${ano}`} rotulo="Nova meta do ano" valor={alvo} aoMudar={setAlvo} unidade="soldas" largura="curta" />
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={!Number.isFinite(alvo) || alvo <= 0 || alvo === total}
            onClick={() => setMeses(distribuir(alvo, meses.some((m) => m > 0) ? meses : Array(12).fill(1)))}
          >
            Repartir pelos meses
          </button>
          <p className="cfg-ajuda">Reparte mantendo o peso de cada mês. Depois dá para ajustar um mês só.</p>
        </div>
      </div>

      <MiniCurva meses={meses} cor="var(--cfg-cor, #ea580c)" />
      <div className="cfg-meses">
        {meses.map((m, i) => (
          <CampoNumero
            key={i}
            id={`cw-${ano}-${i}`}
            rotulo={NOMES_MESES[i]}
            valor={m}
            aoMudar={(n) => setMeses((v) => v.map((x, j) => (j === i ? n : x)))}
          />
        ))}
      </div>

      <div className="cfg-bloco">
        <h4 className="cfg-subtitulo">Quem conta para a meta</h4>
        <p className="cfg-ajuda">Os caminhões desligados aqui aparecem no relatório numa nota à parte, fora do total.</p>
        <div className="cfg-chaves">
          {caminhoes.map((c) => (
            <Chave
              key={c.codigo}
              rotulo={c.apelido}
              ligado={contam.includes(c.codigo)}
              aoMudar={(v) => setContam((lista) => (v ? [...lista, c.codigo].sort() : lista.filter((x) => x !== c.codigo)))}
            />
          ))}
        </div>
      </div>

      <div className="cfg-bloco">
        <h4 className="cfg-subtitulo">Períodos fora da meta</h4>
        <p className="cfg-ajuda">Ex.: CW02 em FMT. O trecho fica em cinza na curva e nas barras do caminhão, para o buraco ter explicação.</p>
        {fora.length === 0 && <p className="cfg-vazio">Nenhum período neste ano.</p>}
        <ul className="cfg-periodos">
          {fora.map((f, i) => {
            const mudar = (campo: keyof PeriodoFora, v: string) => setFora((l) => l.map((x, j) => (j === i ? { ...x, [campo]: v } : x)));
            const invertido = f.inicio && f.fim && f.inicio > f.fim;
            return (
              <li key={i} className="cfg-periodo">
                <label>
                  <span>Caminhão</span>
                  <select value={f.caminhao} onChange={(e) => mudar('caminhao', e.target.value)}>
                    {caminhoes.map((c) => (
                      <option key={c.codigo} value={c.codigo}>
                        {c.apelido}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>De</span>
                  <input type="date" value={f.inicio} min={`${ano}-01-01`} max={`${ano}-12-31`} onChange={(e) => mudar('inicio', e.target.value)} />
                </label>
                <label>
                  <span>Até</span>
                  <input type="date" value={f.fim} min={`${ano}-01-01`} max={`${ano}-12-31`} onChange={(e) => mudar('fim', e.target.value)} aria-invalid={invertido || undefined} />
                </label>
                <label className="cfg-periodo-motivo">
                  <span>Motivo</span>
                  <input value={f.rotulo} maxLength={40} placeholder="FMT" onChange={(e) => mudar('rotulo', e.target.value)} />
                </label>
                <button type="button" className="cfg-icone-btn" aria-label={`Tirar o período ${i + 1}`} onClick={() => setFora((l) => l.filter((_, j) => j !== i))}>
                  <IconeLixeira size={16} />
                </button>
                {invertido && <p className="cfg-erro-linha">A data final está antes da inicial.</p>}
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          className="btn btn-ghost btn-sm cfg-adicionar"
          onClick={() => setFora((l) => [...l, { caminhao: caminhoes[1]?.codigo ?? caminhoes[0].codigo, inicio: `${ano}-01-01`, fim: `${ano}-01-31`, rotulo: '' }])}
        >
          <IconeMais size={15} /> Adicionar período
        </button>
      </div>
    </FormConfig>
  );
}

export function MetaGeracao({ ano, inicial }: { ano: number; inicial: number[] }) {
  const [meses, setMeses] = useState(inicial);
  const [todos, setTodos] = useState(inicial[0] ?? 3500);
  const total = soma(meses);
  return (
    <FormConfig acao={salvarMetasAction} payload={{ meses }} extras={{ ano: String(ano), parte: 'geracao' }} aoDesfazer={() => setMeses(inicial)} rotuloSalvar="Salvar meta da geração">
      <div className="cfg-destaque">
        <div>
          <p className="cfg-destaque-rotulo">Meta de cada equipe no ano</p>
          <p className="cfg-destaque-valor">
            {fmt(total)} <span>m</span>
          </p>
          <p className="cfg-destaque-apoio">média de {fmt(total / 12)} m por mês, carregado + deixado na via</p>
        </div>
        <div className="cfg-distribuir">
          <CampoNumero id={`ger-todos-${ano}`} rotulo="Mesmo valor em todos os meses" valor={todos} aoMudar={setTodos} unidade="m" largura="curta" />
          <button type="button" className="btn btn-secondary btn-sm" disabled={!Number.isFinite(todos) || todos < 0} onClick={() => setMeses(Array(12).fill(todos))}>
            Aplicar nos 12 meses
          </button>
        </div>
      </div>
      <div className="cfg-meses">
        {meses.map((m, i) => (
          <CampoNumero key={i} id={`ger-${ano}-${i}`} rotulo={NOMES_MESES[i]} valor={m} unidade="m" aoMudar={(n) => setMeses((v) => v.map((x, j) => (j === i ? n : x)))} />
        ))}
      </div>
    </FormConfig>
  );
}

export function MetaSerra({ ano, inicial }: { ano: number; inicial: number }) {
  const [metaAnoM, setMeta] = useState(inicial);
  return (
    <FormConfig acao={salvarMetasAction} payload={{ metaAnoM }} extras={{ ano: String(ano), parte: 'serra' }} aoDesfazer={() => setMeta(inicial)} rotuloSalvar="Salvar meta da serra">
      <div className="cfg-linha">
        <CampoNumero id={`serra-${ano}`} rotulo="Recolhimento no ano" valor={metaAnoM} aoMudar={setMeta} unidade="m" />
        <p className="cfg-ajuda">Aparece no informativo do trilho, no relatório da serra e na curva &quot;recolhido x meta&quot;.</p>
      </div>
    </FormConfig>
  );
}

export function MetaEstaleiro({ ano, inicial }: { ano: number; inicial: MetasAno['estaleiro'] }) {
  const [meses, setMeses] = useState(inicial.meses);
  const [desafioMeses, setDesafio] = useState(inicial.desafioMeses);
  const menor = meses.findIndex((m, i) => m > 0 && desafioMeses[i] > 0 && desafioMeses[i] < m);
  const trocar = (v: number[], i: number, n: number) => v.map((x, j) => (j === i ? n : x));
  return (
    <FormConfig
      acao={salvarMetasAction}
      payload={{ ...inicial, meses, desafioMeses }}
      extras={{ ano: String(ano), parte: 'estaleiro' }}
      aoDesfazer={() => {
        setMeses(inicial.meses);
        setDesafio(inicial.desafioMeses);
      }}
      rotuloSalvar="Salvar meta do estaleiro"
    >
      <div className="cfg-destaque">
        <div>
          <p className="cfg-destaque-rotulo">Meta do ano</p>
          <p className="cfg-destaque-valor">
            {fmt(soma(meses))} <span>soldas</span>
          </p>
          <p className="cfg-destaque-apoio">desafio de {fmt(soma(desafioMeses))} soldas</p>
        </div>
      </div>
      <h4 className="cfg-subtitulo">Meta de cada mês</h4>
      <div className="cfg-meses">
        {meses.map((m, i) => (
          <CampoNumero key={i} id={`est-${ano}-${i}`} rotulo={NOMES_MESES[i]} valor={m} aoMudar={(n) => setMeses((v) => trocar(v, i, n))} />
        ))}
      </div>
      <h4 className="cfg-subtitulo">Desafio de cada mês</h4>
      <div className="cfg-meses">
        {desafioMeses.map((m, i) => (
          <CampoNumero key={i} id={`est-des-${ano}-${i}`} rotulo={NOMES_MESES[i]} valor={m} aoMudar={(n) => setDesafio((v) => trocar(v, i, n))} />
        ))}
      </div>
      <p className="cfg-ajuda">A meta do dia é a do mês dividida pelos dias de escala. Deixe 0 nos meses sem meta.</p>
      {menor >= 0 && <p className="cfg-aviso">Em {NOMES_MESES[menor]}, o desafio está menor que a meta.</p>}
    </FormConfig>
  );
}

'use client';

import { GRUPOS_CAMINHAO, motivoCaminhao, MOTIVOS_CAMINHAO } from '@/lib/domain/caminhaoMotivos';
import type { DiaMotivoCaminhao } from '@/lib/services/relatorioCaminhoes';
import { LinhaEscolha, rotuloDia, type GrupoEscolha } from './LinhaEscolha';
import { salvarMotivoCaminhaoAction } from './actions';

const item = (m: { codigo: string; rotulo: string }) => ({ valor: m.codigo, rotulo: m.rotulo });
const GRUPOS: GrupoEscolha[] = [
  ...GRUPOS_CAMINHAO.map((g) => ({ rotulo: g.rotulo, itens: MOTIVOS_CAMINHAO.filter((m) => 'grupo' in m && m.grupo === g.codigo).map(item) })),
  { rotulo: 'Atividades programadas', itens: MOTIVOS_CAMINHAO.filter((m) => m.tipo === 'ATIVIDADE').map(item) },
];

function Linha({ d }: { d: DiaMotivoCaminhao }) {
  const lido = d.origem === 'lancamento' ? motivoCaminhao(d.motivo)?.rotulo : null;
  return (
    <LinhaEscolha
      titulo={rotuloDia(d.data)}
      sub={d.nome}
      texto={d.observacao?.trim() || 'Sem lançamento'}
      gravado={d.origem === 'conferido' ? (d.motivo ?? '') : ''}
      vazio={lido ? `${lido} (automático)` : d.origem === 'conferido' ? 'Ler do lançamento' : 'Escolha o motivo'}
      grupos={GRUPOS}
      situacao={d.origem === 'conferido' ? 'Conferido' : d.origem ? 'Pelo lançamento' : 'Falta o motivo'}
      nomeCampo={`Motivo do dia ${rotuloDia(d.data)}, ${d.nome}`}
      salvar={(v) => salvarMotivoCaminhaoAction(d.data, d.caminhao, v)}
    />
  );
}

/** Motivos dos dias sem solda dos caminhões da meta: os que faltam ficam à vista; os outros abrem para conferir. */
export function MotivosCaminhaoPainel({ dias }: { dias: DiaMotivoCaminhao[] }) {
  const faltam = dias.filter((d) => !d.motivo);
  const outros = dias.filter((d) => d.motivo);
  const chave = (d: DiaMotivoCaminhao) => `${d.data}-${d.caminhao}-${d.motivo}-${d.origem}`;
  if (!dias.length) return null;
  return (
    <section className="card space-y-3" aria-label="Motivos do período">
      <div>
        <h2 className="card-title !mb-1">Motivos do período</h2>
        <p className="text-sm text-ink-muted">
          {faltam.length ? `${faltam.length === 1 ? '1 dia sem solda está' : `${faltam.length} dias sem solda estão`} sem motivo. Escolha abaixo e o relatório se atualiza.` : 'Os motivos dos dias sem solda são lidos da observação. Se algum estiver errado, troque aqui.'}
        </p>
      </div>
      {faltam.length > 0 && <ul className="cau-lista">{faltam.map((d) => <Linha key={chave(d)} d={d} />)}</ul>}
      {outros.length > 0 && (
        <details>
          <summary className="cau-mais">Conferir os motivos já identificados ({outros.length})</summary>
          <ul className="cau-lista">{outros.map((d) => <Linha key={chave(d)} d={d} />)}</ul>
        </details>
      )}
    </section>
  );
}

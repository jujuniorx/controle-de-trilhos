'use client';

import { causa, lerCausa, OPCOES_CAUSA, type CausaEstaleiro, type Parada } from '@/lib/domain/estaleiroCausas';

/** Lista das causas do estaleiro. O valor vazio deixa o sistema ler da observação e das paradas. */
export function SeletorCausa({ valor, lida, aoMudar, rotulo, desligado }: { valor: string; lida: CausaEstaleiro | null; aoMudar: (v: string) => void; rotulo: string; desligado?: boolean }) {
  return (
    <select value={valor} onChange={(e) => aoMudar(e.target.value)} disabled={desligado} className="h-11 w-full" aria-label={rotulo}>
      <option value="">{lida ? `${causa(lida)!.rotulo} (automático)` : 'Escolha a causa'}</option>
      {OPCOES_CAUSA.map((g) => (
        <optgroup key={g.rotulo} label={g.rotulo}>
          {g.itens.map((c) => (
            <option key={c.codigo} value={c.codigo}>{c.rotulo}</option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

export interface DadosCausa {
  meta: number;
  gravado: CausaEstaleiro | null;
  paradas: Parada[];
}

/** Causa do dia no cartão do estaleiro: só aparece quando as soldas ficaram abaixo da meta do dia. */
export function CausaDoDia({ dados, soldas, observacao, valor, aoMudar }: { dados: DadosCausa; soldas: string; observacao: string; valor: string; aoMudar: (v: string) => void }) {
  const lido = lerCausa(observacao, dados.paradas);
  const temAlgo = soldas.trim() !== '' || observacao.trim() !== '';
  const mostrar = dados.meta > 0 && temAlgo && Number(soldas || 0) < dados.meta && lido?.motivo !== 'FOLGA';
  return (
    <>
      <input type="hidden" name="motivo" value={valor} />
      <input type="hidden" name="motivoAntes" value={dados.gravado ?? ''} />
      {mostrar && (
        <div className="trp-motivo">
          <div className="trp-motivo-topo">
            <span>Causa da produção abaixo da meta</span>
            {valor ? <span className="trp-motivo-origem">Escolhida</span> : lido ? <span className="trp-motivo-origem auto">{lido.origem === 'paradas' ? 'Identificada pelas paradas' : 'Identificada pela observação'}</span> : null}
          </div>
          <SeletorCausa valor={valor} lida={lido?.motivo ?? null} aoMudar={aoMudar} rotulo="Causa do dia no estaleiro" />
          <p className="text-xs text-ink-dim">Meta do dia: {Math.ceil(dados.meta)} soldas. A causa vai para o relatório do estaleiro.</p>
        </div>
      )}
    </>
  );
}

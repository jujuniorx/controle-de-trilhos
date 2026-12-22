'use client';

import { nomeEquipeGeracao, rotuloMotivoGeracao } from '@/lib/domain/geracaoMotivos';
import { MOTIVOS_GERACAO } from '@/lib/domain/relatorioGeracao';
import type { DiaMotivoGeracao, RecebimentoSemEquipe } from '@/lib/services/relatorioGeracao';
import { LinhaEscolha, rotuloDia, type GrupoEscolha } from './LinhaEscolha';
import { salvarEquipeRecebimentoAction, salvarMotivoGeracaoAction } from './actions';

const metros = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} m`;
const doTipo = (tipo: string) => MOTIVOS_GERACAO.filter((m) => m.tipo === tipo).map((m) => ({ valor: m.codigo, rotulo: m.rotulo }));
const MOTIVOS: GrupoEscolha[] = [
  { rotulo: 'Produção', itens: doTipo('PRODUCAO') },
  { rotulo: 'Indisponível', itens: doTipo('PERDA') },
  { rotulo: 'Atividades programadas', itens: doTipo('ATIVIDADE') },
];
const EQUIPES: GrupoEscolha[] = [{ rotulo: 'Equipes', itens: ['ALECIO', 'JEAN', 'REGINALDO'].map((e) => ({ valor: e, rotulo: nomeEquipeGeracao(e) })) }];

function LinhaDia({ d }: { d: DiaMotivoGeracao }) {
  const feito = [d.carregadoM && `carregou ${metros(d.carregadoM)}`, d.corteM && `cortou ${metros(d.corteM)}`, d.viaM && `deixou na via ${metros(d.viaM)}`].filter(Boolean).join(', ');
  return (
    <LinhaEscolha
      titulo={rotuloDia(d.data)}
      sub={nomeEquipeGeracao(d.equipe)}
      texto={[d.observacao?.trim(), feito].filter(Boolean).join(' · ') || 'Sem lançamento'}
      gravado={d.origem === 'conferido' ? (d.motivo ?? '') : ''}
      vazio={d.origem === 'lancamento' && d.motivo ? `${rotuloMotivoGeracao(d.motivo)} (automático)` : d.origem === 'conferido' ? 'Ler do lançamento' : 'Escolha o motivo'}
      grupos={MOTIVOS}
      situacao={d.origem === 'conferido' ? 'Conferido' : d.origem ? 'Pelo lançamento' : 'Falta o motivo'}
      nomeCampo={`Motivo do dia ${rotuloDia(d.data)}, ${nomeEquipeGeracao(d.equipe)}`}
      salvar={(v) => salvarMotivoGeracaoAction(d.data, d.equipe, v)}
    />
  );
}

function LinhaRecebimento({ r }: { r: RecebimentoSemEquipe }) {
  return (
    <LinhaEscolha
      titulo={rotuloDia(r.data)}
      sub={metros(r.metros)}
      texto={r.origem ? `Veio de ${r.origem}` : 'Origem não informada'}
      gravado=""
      vazio={r.sugerida ? `${nomeEquipeGeracao(r.sugerida)} (automático)` : 'Escolha a equipe'}
      grupos={EQUIPES}
      situacao={r.sugerida ? 'Pela carreta lançada' : 'Fora da conta até escolher'}
      nomeCampo={`Equipe do recebimento de ${rotuloDia(r.data)}`}
      salvar={(v) => (v ? salvarEquipeRecebimentoAction(r.id, v) : Promise.resolve({ ok: true }))}
    />
  );
}

/** O que alimenta o relatório da geração e ainda pode ser conferido: motivos dos dias e equipes dos recebimentos. */
export function MotivosGeracaoPainel({ dias, semEquipe }: { dias: DiaMotivoGeracao[]; semEquipe: RecebimentoSemEquipe[] }) {
  const faltam = dias.filter((d) => !d.motivo);
  const outros = dias.filter((d) => d.motivo);
  const chave = (d: DiaMotivoGeracao) => `${d.data}-${d.equipe}-${d.motivo}-${d.origem}`;
  if (!dias.length && !semEquipe.length) return null;
  return (
    <section className="card space-y-3" aria-label="Motivos do período">
      <div>
        <h2 className="card-title !mb-1">Motivos do período</h2>
        <p className="text-sm text-ink-muted">
          {faltam.length ? `${faltam.length === 1 ? '1 dia está' : `${faltam.length} dias estão`} sem motivo. Escolha abaixo e o relatório se atualiza.` : 'Os motivos são lidos do lançamento de cada equipe. Se algum estiver errado, troque aqui.'}
        </p>
      </div>
      {semEquipe.length > 0 && (
        <div>
          <h3 className="cau-sub">Recebimentos sem equipe informada</h3>
          <ul className="cau-lista">{semEquipe.map((r) => <LinhaRecebimento key={`${r.id}-${r.sugerida}`} r={r} />)}</ul>
        </div>
      )}
      {faltam.length > 0 && (
        <div>
          <h3 className="cau-sub">Dias sem motivo</h3>
          <ul className="cau-lista">{faltam.map((d) => <LinhaDia key={chave(d)} d={d} />)}</ul>
        </div>
      )}
      {outros.length > 0 && (
        <details>
          <summary className="cau-mais">Conferir os motivos já identificados ({outros.length})</summary>
          <ul className="cau-lista">{outros.map((d) => <LinhaDia key={chave(d)} d={d} />)}</ul>
        </details>
      )}
    </section>
  );
}

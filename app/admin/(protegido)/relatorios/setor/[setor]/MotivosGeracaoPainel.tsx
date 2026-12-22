'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { nomeEquipeGeracao, rotuloMotivoGeracao } from '@/lib/domain/geracaoMotivos';
import { MOTIVOS_GERACAO } from '@/lib/domain/relatorioGeracao';
import type { DiaMotivoGeracao, RecebimentoSemEquipe } from '@/lib/services/relatorioGeracao';
import { salvarEquipeRecebimentoAction, salvarMotivoGeracaoAction } from './actions';

const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const rotuloDia = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}, ${SEMANA[new Date(`${d}T12:00:00Z`).getUTCDay()]}`;
const metros = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} m`;
const GRUPOS = [
  { rotulo: 'Produção', tipo: 'PRODUCAO' },
  { rotulo: 'Indisponível', tipo: 'PERDA' },
  { rotulo: 'Atividades programadas', tipo: 'ATIVIDADE' },
] as const;
const EQUIPES = ['ALECIO', 'JEAN', 'REGINALDO'];

/** Salva a escolha na hora e desfaz se der erro. */
function useEscolha(inicial: string, salvar: (v: string) => Promise<{ ok: boolean; erro?: string }>) {
  const router = useRouter();
  const [valor, setValor] = useState(inicial);
  const [erro, setErro] = useState<string | null>(null);
  const [espera, iniciar] = useTransition();
  const mudar = (v: string) => {
    setValor(v);
    setErro(null);
    iniciar(async () => {
      const r = await salvar(v).catch(() => ({ ok: false, erro: 'Sem conexão. Tente de novo.' }));
      if (r.ok) router.refresh();
      else {
        setValor(inicial);
        setErro(r.erro ?? 'Não foi possível salvar.');
      }
    });
  };
  return { valor, mudar, erro, espera };
}

function LinhaDia({ d }: { d: DiaMotivoGeracao }) {
  const { valor, mudar, erro, espera } = useEscolha(d.origem === 'conferido' ? (d.motivo ?? '') : '', (v) => salvarMotivoGeracaoAction(d.data, d.equipe, v));
  const feito = [d.carregadoM && `carregou ${metros(d.carregadoM)}`, d.corteM && `cortou ${metros(d.corteM)}`, d.viaM && `deixou na via ${metros(d.viaM)}`].filter(Boolean).join(', ');
  const nome = `${rotuloDia(d.data)}, ${nomeEquipeGeracao(d.equipe)}`;
  return (
    <li className="cau-linha">
      <div className="cau-dia">
        <b>{rotuloDia(d.data)}</b>
        <span>{nomeEquipeGeracao(d.equipe)}</span>
      </div>
      <p className="cau-obs">{[d.observacao?.trim(), feito].filter(Boolean).join(' · ') || 'Sem lançamento'}</p>
      <div className="cau-escolha">
        <select value={valor} onChange={(e) => mudar(e.target.value)} disabled={espera} className="h-11 w-full" aria-label={`Motivo do dia ${nome}`}>
          <option value="">{d.origem === 'lancamento' && d.motivo ? `${rotuloMotivoGeracao(d.motivo)} (automático)` : d.origem === 'conferido' ? 'Ler do lançamento' : 'Escolha o motivo'}</option>
          {GRUPOS.map((g) => (
            <optgroup key={g.tipo} label={g.rotulo}>
              {MOTIVOS_GERACAO.filter((m) => m.tipo === g.tipo).map((m) => <option key={m.codigo} value={m.codigo}>{m.rotulo}</option>)}
            </optgroup>
          ))}
        </select>
        <span className={erro ? 'text-danger' : ''} role={erro ? 'alert' : undefined}>{erro ?? (espera ? 'Salvando…' : d.origem === 'conferido' ? 'Conferido' : d.origem ? 'Pelo lançamento' : 'Falta o motivo')}</span>
      </div>
    </li>
  );
}

function LinhaRecebimento({ r }: { r: RecebimentoSemEquipe }) {
  const { valor, mudar, erro, espera } = useEscolha('', (v) => (v ? salvarEquipeRecebimentoAction(r.id, v) : Promise.resolve({ ok: true })));
  return (
    <li className="cau-linha">
      <div className="cau-dia">
        <b>{rotuloDia(r.data)}</b>
        <span>{metros(r.metros)}</span>
      </div>
      <p className="cau-obs">{r.origem ? `Veio de ${r.origem}` : 'Origem não informada'}</p>
      <div className="cau-escolha">
        <select value={valor} onChange={(e) => mudar(e.target.value)} disabled={espera} className="h-11 w-full" aria-label={`Equipe do recebimento de ${rotuloDia(r.data)}`}>
          <option value="">{r.sugerida ? `${nomeEquipeGeracao(r.sugerida)} (automático)` : 'Escolha a equipe'}</option>
          {EQUIPES.map((e) => <option key={e} value={e}>{nomeEquipeGeracao(e)}</option>)}
        </select>
        <span className={erro ? 'text-danger' : ''} role={erro ? 'alert' : undefined}>{erro ?? (espera ? 'Salvando…' : r.sugerida ? 'Pela carreta lançada' : 'Fora da conta até escolher')}</span>
      </div>
    </li>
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

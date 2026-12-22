'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { SeletorCausa } from '@/components/usina/CausaEstaleiro';
import { causa, type CausaEstaleiro } from '@/lib/domain/estaleiroCausas';
import { salvarCausaEstaleiroAction } from './actions';

export interface DiaParaCausa {
  data: string;
  soldas: number;
  meta: number;
  lancado: boolean;
  observacao: string | null;
  motivo: CausaEstaleiro | null;
  origem: 'conferido' | 'observacao' | 'paradas' | null;
}

const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const rotuloDia = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}, ${SEMANA[new Date(`${d}T12:00:00Z`).getUTCDay()]}`;
const ORIGEM = { conferido: 'Conferida', observacao: 'Pela observação', paradas: 'Pelas paradas' };

function Linha({ d }: { d: DiaParaCausa }) {
  const router = useRouter();
  const [espera, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const gravado = d.origem === 'conferido' ? (d.motivo ?? '') : '';
  const [valor, setValor] = useState<string>(gravado);

  function mudar(v: string) {
    setValor(v);
    setErro(null);
    iniciar(async () => {
      const r = await salvarCausaEstaleiroAction(d.data, v).catch(() => ({ ok: false, erro: 'Sem conexão. Tente de novo.' }));
      if (r.ok) router.refresh();
      else {
        setValor(gravado);
        setErro(r.erro ?? 'Não foi possível salvar.');
      }
    });
  }

  return (
    <li className="cau-linha">
      <div className="cau-dia">
        <b>{rotuloDia(d.data)}</b>
        <span>{d.lancado ? `${d.soldas} de ${Math.ceil(d.meta)} soldas` : 'Dia sem lançamento'}</span>
      </div>
      <p className="cau-obs">{d.observacao?.trim() || 'Sem observação'}</p>
      <div className="cau-escolha">
        <SeletorCausa valor={valor} lida={d.origem === 'conferido' ? null : d.motivo} aoMudar={mudar} rotulo={`Causa do dia ${rotuloDia(d.data)}`} desligado={espera} />
        <span className={erro ? 'text-danger' : ''} role={erro ? 'alert' : undefined}>{erro ?? (espera ? 'Salvando…' : d.origem ? ORIGEM[d.origem] : 'Falta a causa')}</span>
      </div>
    </li>
  );
}

/** Causas que entram no relatório: as que faltam ficam sempre à vista; as outras abrem para conferir. */
export function CausasEstaleiroPainel({ dias }: { dias: DiaParaCausa[] }) {
  const faltam = dias.filter((d) => !d.motivo);
  const outros = dias.filter((d) => d.motivo);
  const chave = (d: DiaParaCausa) => `${d.data}-${d.motivo}-${d.origem}`;
  if (!dias.length) return null;
  return (
    <section className="card space-y-3" aria-label="Causas do período">
      <div>
        <h2 className="card-title !mb-1">Causas do período</h2>
        <p className="text-sm text-ink-muted">
          {faltam.length
            ? `${faltam.length === 1 ? '1 dia ficou' : `${faltam.length} dias ficaram`} abaixo da meta sem causa identificada. Escolha abaixo e o relatório se atualiza.`
            : 'Todos os dias abaixo da meta têm causa. Se alguma estiver errada, troque aqui.'}
        </p>
      </div>
      {faltam.length > 0 && <ul className="cau-lista">{faltam.map((d) => <Linha key={chave(d)} d={d} />)}</ul>}
      {outros.length > 0 && (
        <details>
          <summary className="cau-mais">Conferir as causas já identificadas ({outros.length})</summary>
          <ul className="cau-lista">{outros.map((d) => <Linha key={chave(d)} d={d} />)}</ul>
        </details>
      )}
      <p className="text-xs text-ink-dim">{causa('REEMPREGO')!.rotulo}, recuperação de TLS e ensaio contam como produção normal.</p>
    </section>
  );
}

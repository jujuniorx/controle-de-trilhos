'use client';

import { useState, useTransition } from 'react';
import { desconectarAction } from './actions';

export interface AvisoSeguranca { id: string; quando: string; acao: string; descricao: string; quem: string }

/** Só o dono vê: quem está conectado, os botões para derrubar aparelhos e os últimos acontecimentos das contas. */
export function Seguranca({ patio, pessoas, aparelhos, avisos }: { patio: number; pessoas: number; aparelhos: number; avisos: AvisoSeguranca[] }) {
  const [pendente, iniciar] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  function desconectar(quem: 'patio' | 'contas') {
    const pergunta = quem === 'patio'
      ? 'Desconectar todos os aparelhos do Pátio? Cada um vai pedir o código de novo. Antes, confira se não há lançamento esperando internet.'
      : 'Desconectar todas as contas, menos a sua neste aparelho? As pessoas precisam entrar de novo.';
    if (!window.confirm(pergunta)) return;
    iniciar(async () => {
      const r = await desconectarAction(quem).catch(() => ({ erro: 'Sem conexão. Tente de novo.', sucesso: undefined }));
      setMsg(r.erro ? { ok: false, texto: r.erro } : { ok: true, texto: r.sucesso ?? 'Feito.' });
    });
  }
  const caixa = 'flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-4';
  return (
    <section className="card space-y-4 p-4" aria-labelledby="seguranca-titulo">
      <div>
        <h2 id="seguranca-titulo" className="card-title !mb-1">Segurança</h2>
        <p className="text-sm text-ink-muted">Celular perdido ou alguém saiu da equipe? Desconecte os aparelhos por aqui. Só você, como dono, vê esta parte.</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className={caixa}>
          <div>
            <p className="text-2xl font-bold text-ink">{patio}</p>
            <p className="text-sm text-ink-muted">{patio === 1 ? 'acesso do Pátio valendo' : 'acessos do Pátio valendo'}</p>
          </div>
          <button type="button" className="btn btn-secondary h-11" disabled={pendente || patio === 0} onClick={() => desconectar('patio')}>Desconectar o Pátio</button>
        </div>
        <div className={caixa}>
          <div>
            <p className="text-2xl font-bold text-ink">{pessoas}</p>
            <p className="text-sm text-ink-muted">{pessoas === 1 ? 'pessoa conectada' : 'pessoas conectadas'}, em {aparelhos} {aparelhos === 1 ? 'aparelho' : 'aparelhos'}</p>
          </div>
          <button type="button" className="btn btn-secondary h-11" disabled={pendente || aparelhos <= 1} onClick={() => desconectar('contas')}>Desconectar as contas</button>
        </div>
      </div>
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-sm ${msg.ok ? 'text-ok' : 'text-bad'}`}>{msg.texto}</p>}
      <div>
        <h3 className="mb-2 text-sm font-semibold text-ink">Últimos acontecimentos das contas</h3>
        {avisos.length === 0 ? (
          <p className="text-sm text-ink-muted">Nada registrado ainda.</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {avisos.map((a) => (
              <li key={a.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2">
                <span className="min-w-0"><b className={a.acao === 'Entrada bloqueada' ? 'text-bad' : 'text-ink'}>{a.acao}</b> <span className="text-ink-muted">{a.descricao}</span></span>
                <span className="text-ink-muted">{a.quem}, {a.quando}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

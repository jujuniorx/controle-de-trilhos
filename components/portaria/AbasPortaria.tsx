'use client';

import { useEffect, useState, type ReactNode } from 'react';

export type AbaPortaria = {
  id: string;
  rotulo: string;
  /** Cor do número: verde = dá para agir agora; âmbar = esperando o Pátio. */
  cor: 'ok' | 'warn' | 'info' | 'muted';
  quantidade: number;
  explicacao: string;
  vazio: string;
  conteudo: ReactNode;
};

const EVENTO = 'portaria:aviso';
type Aviso = { texto: string; aba?: string };

/** Mostra uma mensagem no topo da lista (o cartão muda de aba depois da ação) e, se pedido, troca de aba. */
export function avisarPortaria(aviso: Aviso) {
  window.dispatchEvent(new CustomEvent<Aviso>(EVENTO, { detail: aviso }));
}

/** Situações da Portaria e do Pátio em abas com contagem, no mesmo modelo da Manutenção. */
export function AbasPortaria({ abas, ultimaConsulta = true }: { abas: AbaPortaria[]; ultimaConsulta?: boolean }) {
  // Abre na primeira aba com alguma coisa (na Portaria a última é a de consulta: só se for escolhida).
  const [ativa, setAtiva] = useState(() => ((ultimaConsulta ? abas.slice(0, -1) : abas).find((a) => a.quantidade > 0) ?? abas[0]).id);
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ouvir = (e: Event) => {
      const { texto, aba } = (e as CustomEvent<Aviso>).detail;
      if (aba) setAtiva(aba);
      setAviso(texto);
      clearTimeout(timer);
      timer = setTimeout(() => setAviso(''), 9000);
    };
    window.addEventListener(EVENTO, ouvir);
    return () => {
      window.removeEventListener(EVENTO, ouvir);
      clearTimeout(timer);
    };
  }, []);

  return (
    <div className="space-y-4">
      <div className="abas-conta" role="tablist" aria-label="Situação">
        {abas.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            id={`aba-${a.id}`}
            aria-selected={ativa === a.id}
            aria-controls={`painel-${a.id}`}
            className="aba-conta"
            data-cor={a.quantidade > 0 ? a.cor : 'muted'}
            onClick={() => setAtiva(a.id)}
          >
            <b>{a.quantidade}</b>
            <span>{a.rotulo}</span>
          </button>
        ))}
      </div>
      <p role="status" className={aviso ? 'rounded-lg bg-ok/10 px-3 py-2 text-sm font-semibold text-ok' : 'sr-only'}>
        {aviso}
      </p>
      {/* Todas ficam montadas: o que foi digitado num cartão não se perde ao trocar de aba. */}
      {abas.map((a) => (
        <section key={a.id} role="tabpanel" id={`painel-${a.id}`} aria-labelledby={`aba-${a.id}`} hidden={ativa !== a.id} className="space-y-3">
          <p className="text-sm text-ink-muted">{a.quantidade > 0 ? a.explicacao : a.vazio}</p>
          {a.conteudo}
        </section>
      ))}
    </div>
  );
}

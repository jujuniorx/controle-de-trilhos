'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { salvarObservacaoRelatorioAction } from './actions';

/** Campo da observação que aparece na imagem do relatório (por setor e ano). */
export function ObservacaoRelatorioPainel({ setor, ano, inicial }: { setor: string; ano: number; inicial: string }) {
  const router = useRouter();
  const [texto, setTexto] = useState(inicial);
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const mudou = texto.trim() !== inicial.trim();

  async function salvar() {
    setEnviando(true);
    setMsg(null);
    const r = await salvarObservacaoRelatorioAction(setor, ano, texto);
    setEnviando(false);
    if (!r.ok) {
      setMsg({ ok: false, texto: r.erro ?? 'Não foi possível salvar.' });
      return;
    }
    setMsg({ ok: true, texto: texto.trim() ? 'Observação salva. A imagem já mostra o texto novo.' : 'Observação apagada.' });
    router.refresh();
  }

  return (
    <section className="card space-y-3" aria-label="Observação da imagem">
      <div>
        <h2 className="card-title !mb-1">Observação da imagem ({ano})</h2>
        <p className="text-sm text-ink-muted">Sai numa faixa abaixo dos gráficos. Deixe em branco para não mostrar.</p>
      </div>
      <textarea className="w-full" rows={3} maxLength={500} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ex.: CW02 parado em FMT de 26/03 a 17/08." />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-primary btn-sm" onClick={salvar} disabled={enviando || !mudou}>
          {enviando ? 'Salvando…' : 'Salvar observação'}
        </button>
        <span className="text-xs text-ink-dim">{texto.length}/500</span>
        {msg && <span className={`text-sm ${msg.ok ? 'text-ok' : 'text-danger'}`}>{msg.texto}</span>}
      </div>
    </section>
  );
}

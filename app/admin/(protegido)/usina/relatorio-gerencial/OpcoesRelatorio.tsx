'use client';

import { useRef } from 'react';

type Coluna = 'dia' | 'semana' | 'mes';

/**
 * Opções do relatório gerencial: o dia e, se quiser, o dia inicial (vários dias somados).
 * O relatório é sempre diário, com as colunas Dia e No mês. Mudou algo, o relatório já é gerado.
 */
export function OpcoesRelatorio({
  modo,
  data,
  desde,
  varios,
  colunas,
}: {
  modo: 'diario' | 'semanal' | 'mensal';
  data: string;
  desde: string;
  varios: boolean;
  colunas: Coluna[];
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const marcadas = colunas;

  function aplicar() {
    // Espera o React atualizar os campos antes de enviar.
    setTimeout(() => formRef.current?.requestSubmit(), 0);
  }

  const rotuloDia = modo === 'diario' ? 'Até o dia' : modo === 'semanal' ? 'Semana do dia' : 'Mês do dia';

  return (
    <form ref={formRef} method="get" className="flex flex-wrap items-end gap-4" aria-label="Opções do relatório">
      <input type="hidden" name="modo" value={modo} />

      {/* Colunas fixas (dia e mês): a escolha fica escondida, mas o formulário continua mandando. */}
      {marcadas.map((c) => <input key={c} type="hidden" name="col" value={c} />)}

      {modo === 'diario' && (
        <div className="space-y-1">
          <label className="kv-label" htmlFor="desde">De, se quiser um período</label>
          <input id="desde" name="desde" type="date" defaultValue={varios ? desde : ''} max={data} onChange={aplicar} className="h-11" />
        </div>
      )}

      <div className="space-y-1">
        <label className="kv-label" htmlFor="data">{rotuloDia}</label>
        <input id="data" name="data" type="date" defaultValue={data} onChange={aplicar} className="h-11" />
      </div>

      {modo === 'diario' && (
        <p className="basis-full text-xs text-ink-muted">
          Deixe &quot;De&quot; vazio para um dia só. Com &quot;De&quot;, o relatório soma os dias e mostra a observação de cada um.
        </p>
      )}

      <noscript>
        <button type="submit" className="btn btn-ghost h-11">Ver</button>
      </noscript>
    </form>
  );
}

'use client';

import { useRef, useState } from 'react';
import { IconeCheck } from '@/components/icones/Icones';

type Coluna = 'dia' | 'semana' | 'mes';

const NOME_COLUNA: Record<Coluna, string> = { dia: 'Dia', semana: 'Semana', mes: 'No mês' };
const ORDEM: Coluna[] = ['dia', 'semana', 'mes'];

/**
 * Opções do relatório gerencial num formulário só: colunas, dia e (no diário) o dia inicial.
 * Mudou algo, o relatório já é gerado, sem botão de aplicar.
 * As colunas só aparecem quando valem (no mensal o relatório é um acumulado só).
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
  const [marcadas, setMarcadas] = useState<Coluna[]>(colunas);

  function aplicar() {
    // Espera o React atualizar os campos antes de enviar.
    setTimeout(() => formRef.current?.requestSubmit(), 0);
  }

  function alternar(c: Coluna) {
    const ligada = marcadas.includes(c);
    // Sempre sobra pelo menos uma coluna.
    if (ligada && marcadas.length === 1) return;
    setMarcadas(ORDEM.filter((x) => (x === c ? !ligada : marcadas.includes(x))));
    aplicar();
  }

  const rotuloDia = modo === 'diario' ? 'Até o dia' : modo === 'semanal' ? 'Semana do dia' : 'Mês do dia';

  return (
    <form ref={formRef} method="get" className="flex flex-wrap items-end gap-4" aria-label="Opções do relatório">
      <input type="hidden" name="modo" value={modo} />

      {modo !== 'mensal' && (
        <fieldset className="space-y-1">
          <legend className="kv-label">Mostrar</legend>
          <div className="flex flex-wrap gap-2">
            {ORDEM.map((c) => {
              const ligada = marcadas.includes(c);
              return (
                <label key={c} className={`btn h-11 cursor-pointer gap-2 ${ligada ? 'btn-secondary' : 'btn-ghost'}`}>
                  <input
                    type="checkbox"
                    name="col"
                    value={c}
                    checked={ligada}
                    onChange={() => alternar(c)}
                    className="sr-only"
                  />
                  {ligada && <IconeCheck size={14} />}
                  {NOME_COLUNA[c]}
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      {modo === 'diario' && (
        <div className="space-y-1">
          <label className="kv-label" htmlFor="desde">De (opcional)</label>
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

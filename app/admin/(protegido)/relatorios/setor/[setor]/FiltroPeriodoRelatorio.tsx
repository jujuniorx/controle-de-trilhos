'use client';

import { useRef, useState } from 'react';

/**
 * Filtro de período do relatório do setor.
 * - "Até" só aparece no ano inteiro (com um mês escolhido ele não faz sentido).
 * - Mudou um campo, o relatório já é gerado, sem precisar do botão.
 */
export function FiltroPeriodoRelatorio({
  anos,
  anoAtual,
  ano,
  mes,
  ate,
  meses,
}: {
  anos: number[];
  anoAtual: number;
  ano: number;
  mes: number | null;
  ate: number | null;
  meses: string[];
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [anoSel, setAnoSel] = useState(ano);
  const [mesSel, setMesSel] = useState(mes ? String(mes) : '');

  const anoInteiro = mesSel === '';
  const anoCorrente = anoSel === anoAtual;
  const maiuscula = (m: string) => m.charAt(0).toUpperCase() + m.slice(1);

  function aplicar() {
    // Espera o React atualizar os campos (o "Até" pode sumir) antes de enviar.
    setTimeout(() => formRef.current?.requestSubmit(), 0);
  }

  return (
    <form ref={formRef} method="get" className="flex flex-wrap items-end gap-3" aria-label="Período do relatório">
      <label className="flex flex-col gap-1">
        <span className="field-label">Ano</span>
        <select
          name="ano"
          value={anoSel}
          onChange={(e) => {
            setAnoSel(Number(e.target.value));
            aplicar();
          }}
          className="h-11"
        >
          {anos.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1">
        <span className="field-label">Mês</span>
        <select
          name="mes"
          value={mesSel}
          onChange={(e) => {
            setMesSel(e.target.value);
            aplicar();
          }}
          className="h-11"
        >
          <option value="">Ano inteiro</option>
          {meses.map((m, i) => (
            <option key={m} value={i + 1}>{maiuscula(m)}</option>
          ))}
        </select>
      </label>

      {anoInteiro && (
        <label className="flex flex-col gap-1">
          <span className="field-label">Mostrar até</span>
          <select name="ate" defaultValue={ate ?? ''} onChange={aplicar} className="h-11">
            <option value="">{anoCorrente ? 'Hoje' : 'Fim do ano'}</option>
            {meses.slice(0, 11).map((m, i) => (
              <option key={m} value={i + 1}>Fim de {m}</option>
            ))}
          </select>
        </label>
      )}

      <noscript>
        <button type="submit" className="btn btn-secondary h-11">Gerar</button>
      </noscript>
    </form>
  );
}

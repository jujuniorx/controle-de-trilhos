'use client';

import { useRef } from 'react';
import { IconeMais, IconeMenos } from '@/components/icones/Icones';

/** Número com menos e mais nos lados. O campo continua livre: dá para tocar no número e digitar. */
export function CampoContagem({ id, rotulo, padrao }: { id: string; rotulo: string; padrao: number | '' }) {
  const campo = useRef<HTMLInputElement>(null);

  function somar(passo: 1 | -1) {
    const el = campo.current;
    if (!el) return;
    const atual = parseInt(el.value, 10);
    const novo = Math.max(0, (Number.isFinite(atual) ? atual : 0) + passo);
    // Avisa o formulário como se tivesse sido digitado: o rascunho e o TLS ao vivo escutam "input".
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(el, String(novo));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  return (
    <div className="field contagem">
      <label htmlFor={id}>{rotulo}</label>
      <div className="contagem-linha">
        <button type="button" className="contagem-botao" aria-label={`${rotulo}: menos um`} onClick={() => somar(-1)}><IconeMenos size={22} /></button>
        <input ref={campo} id={id} name={id} inputMode="numeric" defaultValue={padrao} placeholder="0" className="prod-numero" />
        <button type="button" className="contagem-botao" aria-label={`${rotulo}: mais um`} onClick={() => somar(1)}><IconeMais size={22} /></button>
      </div>
    </div>
  );
}

'use client';

/** Leva direto à hora de agora, já aberta. */
export function BotaoHoraAgora({ hora }: { hora: string }) {
  function abrir() {
    const bloco = document.getElementById(`hora_${hora}`) as HTMLDetailsElement | null;
    if (!bloco) return;
    bloco.open = true;
    bloco.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }
  return (
    <button type="button" className="btn btn-primary h-12 w-full" onClick={abrir}>
      Lançar a hora das {hora}
    </button>
  );
}

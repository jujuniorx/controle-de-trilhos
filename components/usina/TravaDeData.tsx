'use client';

/**
 * Dia antigo que já tem lançamento: avisa e pede confirmação antes de salvar por cima
 * (evita lançar o dia de ontem em cima de outro dia).
 */
export function TravaDeData({ ativa, dia, ontem, hrefOntem, children }: { ativa: boolean; dia: string; ontem: string; hrefOntem: string; children: React.ReactNode }) {
  if (!ativa) return <>{children}</>;
  return (
    <div
      className="contents"
      onSubmitCapture={(e) => {
        if (!window.confirm(`${dia} já está preenchido. Salvar vai substituir o que está lá. Ontem foi ${ontem}.\n\nSalvar em ${dia} mesmo assim?`)) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      <div className="trava-data" role="alert">
        <div>
          <b>{dia} já está preenchido.</b>
          <span>O que você salvar aqui substitui esse dia. Ontem foi {ontem}.</span>
        </div>
        <a className="btn btn-secondary h-11" href={hrefOntem}>
          Ir para {ontem}
        </a>
      </div>
      {children}
    </div>
  );
}

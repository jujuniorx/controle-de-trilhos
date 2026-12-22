'use client';

/** Escolha por botões grandes, no lugar da lista suspensa: tudo à vista e um toque só. */
export function OpcoesToque<T extends string>({ rotulo, opcoes, valor, aoEscolher, colunas = 3, desabilitado = false }: { rotulo: string; opcoes: readonly { valor: T; nome: string }[]; valor: T | '' | undefined; aoEscolher: (v: T) => void; colunas?: 2 | 3; desabilitado?: boolean }) {
  return (
    <div className="opcoes-toque" role="group" aria-label={rotulo}>
      <p className="opcoes-toque-rotulo">{rotulo}</p>
      <div className="opcoes-toque-grade" data-colunas={colunas}>
        {opcoes.map((o) => (
          <button key={o.valor} type="button" className="opcao-toque" aria-pressed={valor === o.valor} disabled={desabilitado} onClick={() => aoEscolher(o.valor)}>
            {o.nome}
          </button>
        ))}
      </div>
    </div>
  );
}

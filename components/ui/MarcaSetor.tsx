import Link from 'next/link';

/** Marca do topo, igual em todos os setores: o setor em cima, na cor dele, e o nome embaixo. */
export function MarcaSetor({ setor, nome, href = '/' }: { setor: string; nome: string; href?: string }) {
  return (
    <Link href={href} className="marca-setor">
      <span className="marca-setor-sobre">{setor}</span>
      <span className="marca-setor-nome">{nome}</span>
    </Link>
  );
}

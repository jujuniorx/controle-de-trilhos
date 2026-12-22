import type { ReactNode } from 'react';
import { FundoTrilhos } from '@/components/ui/FundoTrilhos';
import { periodoDoDia, saudacaoCompleta } from '@/lib/saudacao';

/** Saudação do topo, igual em todos os setores: a cena do trilheiro, o nome da pessoa e a frase do que há para fazer. */
export function SaudacaoSetor({ nome, nomes, frase }: { nome?: string | null; /** Nomes já prontos (os soldadores do dia). */ nomes?: string; frase: ReactNode }) {
  const primeiro = nomes || nome?.trim().split(' ')[0];
  return (
    <section className="saudacao-setor" data-periodo={periodoDoDia()}>
      <FundoTrilhos />
      <div className="saudacao-setor-texto">
        <p className="saudacao-setor-ola">
          {saudacaoCompleta()}
          {primeiro ? `, ${primeiro}` : ''}
        </p>
        <p className="saudacao-setor-frase">{frase}</p>
      </div>
    </section>
  );
}

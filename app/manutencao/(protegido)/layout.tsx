import type { Metadata } from 'next';
import Link from 'next/link';
import { requireManutencao } from '@/lib/services/requireManutencao';
import { sairManutencaoAction } from './actions';
import '../manutencao.css';

export const metadata: Metadata = { title: 'Manutenção · Controle de Trilhos' };

const PAPEL: Record<string, string> = { TRILHEIRO: 'Equipe do trilheiro', MANUTENCAO: 'Manutenção', ADMIN: 'Escritório', DONO: 'Escritório' };

function iniciais(nome: string): string {
  return (
    nome
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || '?'
  );
}

export default async function ManutencaoLayout({ children }: { children: React.ReactNode }) {
  const { nome, role } = await requireManutencao();
  return (
    <div className="mt">
      <header className="mt-topo">
        <Link href="/manutencao" className="mt-marca">
          <span className="mt-marca-kicker">{role === 'TRILHEIRO' ? 'TRILHEIROS' : 'MANUTENÇÃO · TRILHEIROS'}</span>
          <span className="mt-marca-nome">{PAPEL[role]}</span>
        </Link>
        <div className="mt-topo-acoes">
          {(role === 'ADMIN' || role === 'DONO') && (
            <Link href="/admin" className="mt-btn mt-btn--sec mt-btn--pequeno">
              Administrativo
            </Link>
          )}
          <span className="mt-avatar" title={nome} aria-label={`Conectado como ${nome}`}>
            {iniciais(nome)}
          </span>
          <form action={sairManutencaoAction} className="mt-sair">
            <button type="submit">Sair</button>
          </form>
        </div>
      </header>
      {children}
    </div>
  );
}

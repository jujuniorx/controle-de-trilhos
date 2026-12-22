import Link from 'next/link';
import { IconeLista, IconeMenu, IconeVagao } from '@/components/icones/Icones';

const ITENS = [
  { id: 'trabalho', href: '/manutencao', nome: 'Serviços', Icone: IconeLista },
  { id: 'trilheiros', href: '/manutencao/trilheiros', nome: 'Trilheiros', Icone: IconeVagao },
  { id: 'mais', href: '/manutencao/mais', nome: 'Mais', Icone: IconeMenu },
] as const;

/** Menu de baixo de quem arruma: o trabalho, a situação dos trilheiros e o resto (peças, checklist, relatar). */
export function MenuManutencao({ ativo, alerta }: { ativo: (typeof ITENS)[number]['id']; alerta?: { mais?: number } }) {
  return (
    <nav className="mt-menu" aria-label="Menu da manutenção">
      <div className="mt-menu-itens">
        {ITENS.map(({ id, href, nome, Icone }) => (
          <Link key={id} href={href} className="mt-menu-item" aria-current={ativo === id ? 'page' : undefined}>
            <span className="mt-menu-icone">
              <Icone size={22} />
              {id === 'mais' && alerta?.mais ? <span className="mt-menu-ponto" aria-label={`${alerta.mais} para ver`} /> : null}
            </span>
            {nome}
          </Link>
        ))}
      </div>
    </nav>
  );
}

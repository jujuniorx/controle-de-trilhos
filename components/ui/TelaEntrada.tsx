import type { ReactNode } from 'react';
import Link from 'next/link';
import { IconeSetorAdmin, IconeSetorManutencao, IconeSetorPatio, IconeSetorPortaria, IconeSetorProducao } from '@/components/icones/IconesSetor';
import { IconeAlerta } from '@/components/icones/Icones';
import { CordaoTls } from '@/components/ui/CordaoTls';
import { FundoTrilhos } from '@/components/ui/FundoTrilhos';
import { LogoAnimada } from '@/components/ui/LogoAnimada';

const SETORES = {
  patio: { nome: 'Pátio', area: 'area-patio', icone: <IconeSetorPatio /> },
  portaria: { nome: 'Portaria', area: 'area-admin', icone: <IconeSetorPortaria /> },
  producao: { nome: 'Produção', area: 'area-admin', icone: <IconeSetorProducao /> },
  manutencao: { nome: 'Manutenção', area: 'area-admin', icone: <IconeSetorManutencao /> },
  admin: { nome: 'Administrativo', area: 'area-admin', icone: <IconeSetorAdmin /> },
};

/** Tela de login de um setor: a cena da solda com a marca e a folha com o formulário, na cor do setor. */
export function TelaEntrada({ setor, frase, erro, children }: { setor: keyof typeof SETORES; frase: string; erro?: string; children: ReactNode }) {
  const { nome, area, icone } = SETORES[setor];
  return (
    <main className={`${area} setor-${setor} login-tela`}>
      <section className="login-cena">
        <FundoTrilhos modo="inicio" />
        <div className="login-marca">
          <LogoAnimada size={60} />
          <p className="login-marca-nome">Controle de Trilhos</p>
          <CordaoTls />
        </div>
      </section>
      <section className="login-folha">
        <div className="login-caixa">
          <header className="login-topo">
            <span className="login-icone">{icone}</span>
            <div>
              <h1>{nome}</h1>
              <p>{frase}</p>
            </div>
          </header>
          {children}
          {/* Fica fora do formulário, mas é lido na hora: sem isto, senha errada ou bloqueio pareceriam "o botão não faz nada". */}
          {erro && (
            <p role="alert" className="login-erro">
              <IconeAlerta size={20} />
              <span>{erro}</span>
            </p>
          )}
          <nav className="login-rodape">
            <Link href="/">← Voltar ao início</Link>
            <Link href="/privacidade">Privacidade</Link>
          </nav>
        </div>
      </section>
    </main>
  );
}

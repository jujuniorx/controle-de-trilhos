import { CordaoTls } from '@/components/ui/CordaoTls';
import Link from 'next/link';
import { BotaoVia, type Estacao } from '@/components/entrada/BotaoVia';
import { BotaoInstalar } from '@/components/InstalarApp';
import { FundoTrilhos } from '@/components/ui/FundoTrilhos';
import { LogoAnimada } from '@/components/ui/LogoAnimada';
import { AlternarTema } from '@/components/ui/AlternarTema';

function IconeCaminhao() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 6h11v9H2zM13 9h4l3 3v3h-7z" />
      <circle cx="6.5" cy="17.5" r="1.8" />
      <circle cx="16.5" cy="17.5" r="1.8" />
    </svg>
  );
}

function IconeGrafico() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </svg>
  );
}

function IconePortaria() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 21V9l9-5 9 5v12M3 21h18" />
      <path d="M8 21v-6h8v6M8 15h8M12 15v6" />
    </svg>
  );
}

function IconeManutencao() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3.6 17.2a1.6 1.6 0 0 0 2.3 2.3l5.7-5.7a4 4 0 0 0 5.2-5.4l-2.5 2.5-2.1-.4-.4-2.1z" />
    </svg>
  );
}

function IconeProducao() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10.5h18M3 13.5h18" />
      <path d="M7 13.5v2.5M17 13.5v2.5" strokeWidth="1.4" />
      <path d="M12 1.8v2.2M5.6 4.4l1.5 1.5M18.4 4.4l-1.5 1.5M2.2 9.2l2 .6M21.8 9.2l-2 .6" strokeWidth="1.5" />
      <path d="M2.2 14.8l2-.6M21.8 14.8l-2 .6M5.6 19.6l1.5-1.5M18.4 19.6l-1.5-1.5M12 22.2v-2.2" strokeWidth="1.5" />
    </svg>
  );
}

const ESTACOES: Estacao[] = [
  { href: '/patio/acesso', nome: 'Pátio', frase: 'Carregar e medir', descricao: 'Pátio: descarregar, carregar e medir', icone: <IconeCaminhao /> },
  { href: '/portaria/login', nome: 'Portaria', frase: 'Chegada e saída', descricao: 'Portaria: chegada e saída de carretas', icone: <IconePortaria /> },
  { href: '/producao/login', nome: 'Produção', frase: 'Soldas do turno', descricao: 'Produção: lançar as soldas do turno', icone: <IconeProducao /> },
  { href: '/manutencao/login', nome: 'Manutenção', frase: 'Consertar trilheiros', descricao: 'Manutenção: defeitos e preventivas dos trilheiros', icone: <IconeManutencao /> },
  { href: '/admin/login', nome: 'Administrativo', frase: 'Conferir e relatórios', descricao: 'Administrativo: conferir e tirar relatórios', icone: <IconeGrafico /> },
];

/** Entrada: a cena da solda ocupa a tela e um botão só, embaixo, se abre nos setores. */
export default function Home() {
  return (
    <main className="home-entrada entrada-via" data-via="fechado">
      <FundoTrilhos modo="inicio" />
      <AlternarTema className="home-tema" />
      <div className="home-conteudo">
        <LogoAnimada size={72} />
        <h1 className="home-titulo">Controle de Trilhos</h1>
        <CordaoTls />
      </div>
      <BotaoVia
        estacoes={ESTACOES}
        rodape={
          <>
            <BotaoInstalar className="via-link" />
            <Link href="/privacidade" className="via-link">Privacidade</Link>
          </>
        }
      />
    </main>
  );
}

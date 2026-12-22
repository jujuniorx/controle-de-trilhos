import { CordaoTls } from '@/components/ui/CordaoTls';
import Link from 'next/link';
import { BotaoVia, type Estacao } from '@/components/entrada/BotaoVia';
import { BotaoInstalar } from '@/components/InstalarApp';
import { FundoTrilhos } from '@/components/ui/FundoTrilhos';
import { LogoAnimada } from '@/components/ui/LogoAnimada';
import { IconeSetorAdmin, IconeSetorManutencao, IconeSetorPatio, IconeSetorPortaria, IconeSetorProducao } from '@/components/icones/IconesSetor';
import { AlternarTema } from '@/components/ui/AlternarTema';

const ESTACOES: Estacao[] = [
  { href: '/patio/acesso', nome: 'Pátio', frase: 'Carregar e medir', descricao: 'Pátio: descarregar, carregar e medir', icone: <IconeSetorPatio /> },
  { href: '/portaria/login', nome: 'Portaria', frase: 'Chegada e saída', descricao: 'Portaria: chegada e saída de carretas', icone: <IconeSetorPortaria /> },
  { href: '/producao/login', nome: 'Produção', frase: 'Soldas do turno', descricao: 'Produção: lançar as soldas do turno', icone: <IconeSetorProducao /> },
  { href: '/manutencao/login', nome: 'Manutenção', frase: 'Consertar trilheiros', descricao: 'Manutenção: defeitos e preventivas dos trilheiros', icone: <IconeSetorManutencao /> },
  { href: '/admin/login', nome: 'Administrativo', frase: 'Conferir e relatórios', descricao: 'Administrativo: conferir e tirar relatórios', icone: <IconeSetorAdmin /> },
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

import Link from 'next/link';
import type { ComponentType } from 'react';
import type { Metadata } from 'next';
import { AlternarTema } from '@/components/ui/AlternarTema';
import {
  IconeCadeado, IconeCaminhao, IconeChave, IconeEditar, IconeHistorico, IconeLista, IconePessoa, IconeSemRastro, IconeSeta, IconeSino, IconeVoltar,
} from '@/components/icones/Icones';
import e from './privacidade.module.css';

export const metadata: Metadata = {
  title: 'Privacidade e cookies — Controle de Trilhos',
  description: 'O que o Controle de Trilhos guarda, para quê, por quanto tempo e como pedir uma correção.',
};

// Contato de privacidade: defina NEXT_PUBLIC_CONTATO_PRIVACIDADE (e-mail) na Vercel.
// Sem a variável, a página orienta a falar com o responsável pelo sistema na usina.
const CONTATO = process.env.NEXT_PUBLIC_CONTATO_PRIVACIDADE;

type Icone = ComponentType<{ size?: number }>;

const RESUMO: { icone: Icone; titulo: string; texto: string }[] = [
  { icone: IconeLista, titulo: 'Só para o trabalho', texto: 'Os dados servem para controlar os trilhos. Nada é vendido.' },
  { icone: IconeSemRastro, titulo: 'Sem rastreamento', texto: 'Sem propaganda e sem ferramenta que acompanha o que você faz.' },
  { icone: IconeCadeado, titulo: 'Acesso por setor', texto: 'Cada conta entra só no setor liberado para ela.' },
  { icone: IconeEditar, titulo: 'Você pode pedir', texto: 'Ver, corrigir ou apagar os seus dados.' },
];

const DADOS: { icone: Icone; titulo: string; texto: string }[] = [
  { icone: IconePessoa, titulo: 'Sua conta', texto: 'Nome, usuário, e-mail quando informado, setor e data do último acesso. A senha fica embaralhada: ninguém consegue ler.' },
  { icone: IconeCaminhao, titulo: 'Motorista e carreta', texto: 'Nome e telefone do motorista, transportadora e placas, registrados na chegada pela Portaria.' },
  { icone: IconeLista, titulo: 'Lançamentos', texto: 'Notas fiscais, medições, pesos, documentos de pesagem, soldas, estoque e escala, com o nome de quem lançou ou trabalhou no dia.' },
  { icone: IconeChave, titulo: 'Manutenção', texto: 'Defeitos, serviços, fotos e áudios do relato. Só a Manutenção e o Administrativo veem as fotos e ouvem os áudios.' },
  { icone: IconeHistorico, titulo: 'Histórico', texto: 'O que foi alterado ou excluído, quando e por quem.' },
  { icone: IconeSino, titulo: 'Avisos', texto: 'O endereço de notificação do aparelho, só quando você ativa os avisos.' },
  { icone: IconeCadeado, titulo: 'Tentativas de entrar', texto: 'O endereço de internet do aparelho, conhecido como IP, para bloquear quem tenta adivinhar a senha.' },
];

// tests/unit/privacidade.test.ts confere se todo cookie do sistema está nesta lista.
const COOKIES: { nome: string; titulo: string; texto: string; prazo: string }[] = [
  { nome: 'sessao_admin', titulo: 'Conta conectada', texto: 'Administrativo, Portaria e Manutenção.', prazo: '12 horas' },
  { nome: 'acesso_patio', titulo: 'Aparelho do Pátio', texto: 'Evita digitar o código toda vez.', prazo: '90 dias' },
  { nome: 'acesso_producao', titulo: 'Aparelho da Produção', texto: 'Evita digitar o código toda vez.', prazo: '90 dias' },
  { nome: 'ct_tema', titulo: 'Tema escolhido', texto: 'Escuro ou claro.', prazo: '1 ano' },
  { nome: 'estoque_trilhos_vista', titulo: 'Vista do estoque', texto: 'A última forma de ver o estoque de trilhos.', prazo: '1 ano' },
];

const PRAZOS: [string, string][] = [
  ['Lançamentos, motoristas e histórico', 'Enquanto o sistema estiver em uso, porque fazem parte do controle da usina'],
  ['Itens excluídos', 'Ficam na lixeira, para poder restaurar'],
  ['Tentativas de entrar', 'Apagadas na limpeza diária, depois de 1 dia'],
  ['Acessos encerrados', 'Apagados 30 dias depois de vencer'],
];

export default function PrivacidadePage() {
  return (
    <main className={e.pagina}>
      <div className={e.topo}>
        <Link href="/" className={e.voltar}><IconeVoltar size={18} /> Início</Link>
        <AlternarTema />
      </div>

      <header className={e.cabeca}>
        <h1>Privacidade e cookies</h1>
        <p>O Controle de Trilhos é um sistema interno da Usina de Trilhos ZTP. Aqui está o que ele guarda e para quê.</p>
      </header>

      <ul className={e.resumo}>
        {RESUMO.map(({ icone: I, titulo, texto }) => (
          <li key={titulo}><I size={24} /><strong>{titulo}</strong><span>{texto}</span></li>
        ))}
      </ul>

      <section className={e.bloco}>
        <h2>O que fica guardado</h2>
        <ul className={e.linhas}>
          {DADOS.map(({ icone: I, titulo, texto }) => (
            <li key={titulo}><span className={e.icone}><I size={20} /></span><div><h3>{titulo}</h3><p>{texto}</p></div></li>
          ))}
        </ul>
      </section>

      <section className={e.bloco}>
        <h2>Cookies</h2>
        <p className={e.frase}>São pequenos registros que o navegador guarda. O sistema usa só estes, para manter você conectado e lembrar suas escolhas.</p>
        <ul className={e.linhas}>
          {COOKIES.map((c) => (
            <li key={c.nome} className={e.cookie}>
              <div><h3>{c.titulo}</h3><p>{c.texto}</p><code>{c.nome}</code></div>
              <span className={e.prazo}>{c.prazo}</span>
            </li>
          ))}
        </ul>
        <details className={e.mais}>
          <summary>O que mais fica no aparelho <IconeSeta size={18} /></summary>
          <ul>
            <li>Lançamentos do Pátio e relatos da Manutenção feitos sem internet, até serem enviados.</li>
            <li>Rascunhos que você ainda não salvou.</li>
            <li>Cópia de algumas telas, para abrir sem internet. A da Manutenção é apagada quando você sai da conta.</li>
            <li>Preferências de exibição, como dispensar o convite para instalar.</li>
          </ul>
          <p>Limpar os dados do navegador apaga tudo isso, inclusive o que ainda não foi enviado.</p>
        </details>
      </section>

      <section className={e.bloco}>
        <h2>Onde fica e por quanto tempo</h2>
        <p className={e.frase}>
          O sistema roda na Vercel e o banco de dados fica na Neon, em servidores nos Estados Unidos. A conexão é sempre criptografada.
          Os avisos passam pelo serviço de notificação do próprio aparelho, como o da Apple ou o do Google.
        </p>
        <dl className={e.prazos}>
          {PRAZOS.map(([o, p]) => <div key={o}><dt>{o}</dt><dd>{p}</dd></div>)}
        </dl>
      </section>

      <section className={`${e.bloco} ${e.direitos}`}>
        <h2>Seus direitos</h2>
        <p className={e.frase}>
          Pela Lei Geral de Proteção de Dados, a LGPD, você pode pedir para ver os seus dados, corrigir o que estiver errado e apagar o que
          não precisa ser mantido. Isso vale também para os motoristas.
        </p>
        {CONTATO ? (
          <a className={`btn btn-primary ${e.contato}`} href={`mailto:${CONTATO}`}>Falar com o responsável</a>
        ) : (
          <p className={e.falar}>Fale com o responsável pelo sistema na usina.</p>
        )}
      </section>

      <p className={e.data}>Atualizado em 22 de dezembro de 2026</p>
    </main>
  );
}

import Link from 'next/link';
import { contarLocaisParaRevisar } from '@/lib/services/locais';
import type { ReactNode } from 'react';
import { listarPendentesConferencia } from '@/lib/services/movimentacao';
import { listarAguardandoChegada } from '@/lib/services/remetido';
import { FABRICANTE_REEMPREGO, SOLDAS_POR_TLS, buscarDia, horasDoDia, paradasDaLinha, paradasEmAndamento } from '@/lib/services/producao';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { defeitosAtuais, preventivas, situacaoDosTrilheiros } from '@/lib/services/manutencaoTrilheiro';
import { tempoParadoDoMes } from '@/lib/services/manutencaoExtras';
import { ehLobster, nomeDoDefeito, nomeDoItemLobster, rotuloGravidade, type Gravidade } from '@/lib/domain/manutencaoTrilheiro';
import { periodoDoDia, saudacaoRotativa } from '@/lib/saudacao';
import { FundoTrilhos } from '@/components/ui/FundoTrilhos';
import { ICONES_NAV } from '@/components/admin/navItens';

export const dynamic = 'force-dynamic';

function hojeSP(): string {
  return new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

type Secao = { href: string; nome: string; descricao: string };

/** Seções em grupos, pelo que a pessoa quer fazer. */
const GRUPOS: { titulo: string; secoes: Secao[] }[] = [
  {
    titulo: 'Dia a dia',
    secoes: [
      { href: '/admin/pendencias', nome: 'Pendências', descricao: 'Conferir o que chegou do Pátio' },
      { href: '/admin/movimentacoes', nome: 'Movimentações', descricao: 'Tudo que entrou e saiu, com filtros' },
      { href: '/admin/portaria', nome: 'Portaria', descricao: 'Remetidos e recebidos no portão' },
      { href: '/admin/vagoes', nome: 'Vagões', descricao: 'B.O. do trilheiro e vagões recebidos' },
    ],
  },
  {
    titulo: 'Usina',
    secoes: [
      { href: '/admin/producao', nome: 'Produção', descricao: 'Soldas, cortes e paradas do dia' },
      { href: '/admin/usina', nome: 'Usina', descricao: 'Lançar os números da semana' },
      { href: '/admin/manutencao', nome: 'Manutenção', descricao: 'Trilheiros, defeitos e preventivas' },
      { href: '/admin/estoque', nome: 'Estoque', descricao: 'Itens, saldos e o que está acabando' },
      { href: '/admin/escala', nome: 'Escala', descricao: 'Quem está em operação, folga ou deslocamento' },
    ],
  },
  {
    titulo: 'Relatórios',
    secoes: [
      { href: '/admin/relatorios', nome: 'Relatórios', descricao: 'Imagem, PDF ou Excel por setor' },
      { href: '/admin/usina/relatorio-gerencial', nome: 'Relatório gerencial', descricao: 'Resumo da usina para mandar' },
      { href: '/admin/informativo', nome: 'Informativo', descricao: 'Trilhos gerados e recolhidos no ano' },
    ],
  },
  {
    titulo: 'Cadastros',
    secoes: [
      { href: '/admin/locais', nome: 'Locais', descricao: 'Cidades de origem e destino' },
      { href: '/admin/usuarios', nome: 'Usuários', descricao: 'Contas e senhas' },
      { href: '/admin/configuracoes', nome: 'Configurações', descricao: 'Metas, equipes e marcas' },
      { href: '/admin/lixeira', nome: 'Lixeira', descricao: 'Recuperar o que foi excluído' },
    ],
  },
];

type Tarefa = { href: string; texto: string; botao: string; urgente?: boolean };

/** "O que precisa de você agora": cada linha é uma tarefa com o botão que leva a ela. */
function Tarefas({ itens }: { itens: Tarefa[] }) {
  if (itens.length === 0) return <p className="card text-ink">Tudo em dia. Nada esperando por você agora.</p>;
  return (
    <ul className="tarefas">
      {itens.map((t) => (
        <li key={t.texto}>
          <Link href={t.href} className="tarefa" data-urgente={t.urgente ? 'true' : undefined}>
            <span className="tarefa-icone">{ICONES_NAV[t.href]}</span>
            <span className="tarefa-texto">{t.texto}</span>
            <span className="tarefa-botao">{t.botao}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Resumo({ href, rotulo, valor, detalhe, alerta = false, itens }: { href: string; rotulo: string; valor: ReactNode; detalhe: string; alerta?: boolean; itens?: { texto: string; destaque?: boolean }[] }) {
  return (
    <Link href={href} className="inicio-resumo" data-alerta={alerta ? 'true' : undefined}>
      <span className="inicio-resumo-rotulo">{rotulo}</span>
      <span className="inicio-resumo-valor">{valor}</span>
      <span className="inicio-resumo-detalhe">{detalhe}</span>
      {itens && itens.length > 0 && (
        <span className="inicio-resumo-itens">
          {itens.map((i) => <span key={i.texto} data-destaque={i.destaque ? 'true' : undefined}>{i.texto}</span>)}
        </span>
      )}
    </Link>
  );
}

function Cartao({ secao, selo }: { secao: Secao; selo?: number }) {
  return (
    <Link href={secao.href} className="inicio-cartao">
      <span className="inicio-cartao-icone">{ICONES_NAV[secao.href] ?? ICONES_NAV['/admin/relatorios']}</span>
      <span className="inicio-cartao-texto">
        <span className="inicio-cartao-nome">{secao.nome}</span>
        <span className="inicio-cartao-descricao">{secao.descricao}</span>
      </span>
      {selo ? <span className="inicio-cartao-selo" aria-label={`${selo} para conferir`}>{selo}</span> : null}
    </Link>
  );
}

/** Tela inicial do Administrativo: o resumo do dia e a entrada para cada seção. */
export default async function AdminInicioPage() {
  const { nome } = await requireAdmin();
  const primeiroNome = nome.trim().split(' ')[0] ?? nome;
  const hoje = new Date(`${hojeSP()}T00:00:00Z`);
  const [movimentacoes, aguardandoChegada, dia, locaisRevisar] = await Promise.all([listarPendentesConferencia(), listarAguardandoChegada(), buscarDia(hoje), contarLocaisParaRevisar()]);

  // Manutenção dos trilheiros: se falhar, o resto do início continua aparecendo.
  const manutencao = await (async () => {
    try {
      const situacoes = await situacaoDosTrilheiros();
      const [defeitos, prevs, parado] = await Promise.all([defeitosAtuais(), preventivas(situacoes), tempoParadoDoMes()]);
      return { situacoes, defeitos, prevs, parado };
    } catch {
      return null;
    }
  })();

  const linhas = dia?.linhas ?? [];
  const horas = new Set(horasDoDia(hoje));
  const doDia = linhas.filter((l) => horas.has(l.hora));
  const cortes = doDia.reduce((t, l) => t + (l.cortes ?? 0), 0);
  const paradaMin = doDia.reduce((t, l) => t + paradasDaLinha(l.paradas).reduce((s, p) => s + p.minutos, 0), 0);
  const tempoParado = paradaMin ? `${Math.floor(paradaMin / 60)}h${String(paradaMin % 60).padStart(2, '0')} parado` : 'sem paradas';

  // Resuminho da Produção: o essencial do dia até agora (o completo fica na aba Produção).
  const ultima = doDia.at(-1);
  const sobra = dia?.sobraSaida ?? 0;
  const paradaAberta = doDia.flatMap((l) => paradasEmAndamento(l.paradas)).at(-1);
  const atualizado = dia ? new Date(dia.atualizadoEm.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(11, 16) : null;
  const resumoProducao = dia
    ? [
        ...(paradaAberta ? [{ texto: `Parado desde as ${paradaAberta.inicio}`, destaque: true }] : []),
        {
          texto: `${dia.tlsFormados} TLS · ${ultima?.fabricante === FABRICANTE_REEMPREGO ? `${sobra} soldas no TLS em aberto` : `${sobra} de ${SOLDAS_POR_TLS} no próximo`}`,
        },
        ...(ultima ? [{ texto: `${ultima.perfil} · ${ultima.fabricante}` }] : []),
        { texto: `${cortes} ${cortes === 1 ? 'corte' : 'cortes'} · ${tempoParado}` },
        ...(atualizado ? [{ texto: `Último lançamento às ${atualizado}` }] : []),
      ]
    : undefined;

  const n = (q: number, um: string, varios: string) => `${q} ${q === 1 ? um : varios}`;
  const parados = (manutencao?.situacoes ?? []).filter((x) => manutencao?.defeitos.some((d) => d.trilheiro === x.trilheiro && d.status !== 'CONCLUIDO' && (d.gravidade as Gravidade) === 'PAROU')).map((x) => x.trilheiro);
  const preventivasPendentes = (manutencao?.prevs ?? []).filter((p) => p.situacao.estado !== 'EM_DIA').length;
  const tarefas: Tarefa[] = [
    ...(parados.length ? [{ href: '/admin/manutencao', texto: `${parados.join(', ')}: defeito que parou o equipamento`, botao: 'Ver', urgente: true }] : []),
    ...(movimentacoes.length ? [{ href: '/admin/pendencias', texto: `${n(movimentacoes.length, 'movimentação', 'movimentações')} para conferir`, botao: 'Conferir' }] : []),
    ...(preventivasPendentes ? [{ href: '/admin/manutencao', texto: `${n(preventivasPendentes, 'preventiva pendente', 'preventivas pendentes')}`, botao: 'Ver' }] : []),
    ...(locaisRevisar ? [{ href: '/admin/locais', texto: `${n(locaisRevisar, 'cidade digitada', 'cidades digitadas')} para revisar`, botao: 'Revisar' }] : []),
  ];

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6">
      <section className="saudacao-hero" data-periodo={periodoDoDia()}>
        <FundoTrilhos />
        <div className="saudacao-hero-texto">
          <p className="saudacao-hero-saudacao">
            {saudacaoRotativa()}, {primeiroNome}
          </p>
          <p className="saudacao-hero-sub">
            {tarefas.length === 0 ? 'Tudo em dia por aqui.' : 'Veja abaixo o que precisa de você.'}
          </p>
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="inicio-agora">
        <h2 id="inicio-agora" className="section-title">O que precisa de você agora</h2>
        <Tarefas itens={tarefas} />
      </section>

      <section className="space-y-3" aria-labelledby="inicio-hoje">
        <h2 id="inicio-hoje" className="section-title">Hoje</h2>
        <div className="inicio-resumos inicio-resumos-2">
          <Resumo
            href="/admin/producao"
            rotulo="Produção de hoje"
            valor={dia ? dia.totalSoldas : '—'}
            detalhe={dia ? 'soldas até agora' : 'sem lançamento ainda'}
            itens={resumoProducao}
          />
          <Resumo
            href="/admin/pendencias"
            rotulo="Remetidos a caminho"
            valor={aguardandoChegada.length}
            detalhe="aguardando chegada"
          />
        </div>
      </section>

      {manutencao && (
        <section className="space-y-3" aria-labelledby="inicio-manutencao">
          <h2 id="inicio-manutencao" className="section-title">Manutenção</h2>
          <div className="inicio-resumos">
            {manutencao.situacoes.map((s) => {
              const todosAbertos = manutencao.defeitos.filter((d) => d.trilheiro === s.trilheiro && d.status !== 'CONCLUIDO');
              const abertos = todosAbertos.filter((d) => !ehLobster(d));
              const lobster = todosAbertos.filter(ehLobster);
              const parou = todosAbertos.filter((d) => (d.gravidade as Gravidade) === 'PAROU');
              const pendentes = manutencao.prevs.filter((p) => p.trilheiro === s.trilheiro && p.situacao.estado !== 'EM_DIA').length;
              const itens = [
                ...(parou.length ? [{ texto: `Parado: ${parou.map((d) => nomeDoDefeito(d.parte, d.item)).join(', ')}`, destaque: true }] : []),
                {
                  texto: abertos.length
                    ? `${abertos.length} ${abertos.length === 1 ? 'defeito aberto' : 'defeitos abertos'}${!parou.length && abertos[0] ? ` · ${rotuloGravidade(abertos[0].gravidade as Gravidade)}` : ''}`
                    : 'Sem defeito aberto',
                },
                {
                  texto: lobster.length
                    ? `Lobster: ${lobster.length} ${lobster.length === 1 ? 'aberto' : 'abertos'}${lobster[0]?.item ? ` · ${nomeDoItemLobster(lobster[0].item)}` : ''}`
                    : 'Lobster sem problema aberto',
                },
                ...(() => {
                  const p = manutencao.parado.trilheiros.find((x) => x.trilheiro === s.trilheiro);
                  return p && p.ms > 0 ? [{ texto: `Parado em ${manutencao.parado.mes}: ${p.texto}`, destaque: p.aindaParado }] : [];
                })(),
                ...(pendentes ? [{ texto: `${pendentes} ${pendentes === 1 ? 'preventiva pendente' : 'preventivas pendentes'}` }] : []),
              ];
              return (
                <Resumo
                  key={s.trilheiro}
                  href="/admin/manutencao"
                  rotulo={s.trilheiro}
                  valor={s.dia ? `${s.dia} de ${s.prazo}` : '—'}
                  detalhe={s.naUsina ? `${s.frase} (dias úteis)` : s.frase}
                  alerta={s.estado === 'ESTOUROU' || parou.length > 0}
                  itens={itens}
                />
              );
            })}
          </div>
        </section>
      )}

      {GRUPOS.map((g) => (
        <section key={g.titulo} className="space-y-3" aria-label={g.titulo}>
          <h2 className="section-title">{g.titulo}</h2>
          <div className="inicio-grade">
            {g.secoes.map((x) => (
              <Cartao key={x.href} secao={x} selo={x.href === '/admin/pendencias' ? movimentacoes.length : x.href === '/admin/locais' ? locaisRevisar : undefined} />
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}

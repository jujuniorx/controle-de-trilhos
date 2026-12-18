import Link from 'next/link';
import { AtualizarAuto } from '@/components/AtualizarAuto';
import { AtivarAvisos } from '@/components/patio/AtivarAvisos';
import { quandoFoi } from '@/components/manutencao/formato';
import { IconeChecklist, IconeMais } from '@/components/icones/Icones';
import { MenuManutencao } from '@/components/manutencao/MenuManutencao';
import { reservasAbaixoDoMinimo } from '@/lib/services/manutencaoExtras';
import { requireManutencao, podeAtender } from '@/lib/services/requireManutencao';
import { chavePublicaPush } from '@/lib/services/push';
import { defeitosAtuais, filaOrdenada, preventivas, situacaoDosTrilheiros, type Defeito } from '@/lib/services/manutencaoTrilheiro';
import { ABAS, abaDoStatus, ehLobster, lerAba, nomeDoDefeito, rotuloGravidade, type Aba, type Gravidade } from '@/lib/domain/manutencaoTrilheiro';
import { assumirDefeitoAction, pecaChegouAction } from './actions';

export const dynamic = 'force-dynamic';

const PESO: Record<Gravidade, number> = { PAROU: 0, RESTRICAO: 1, AVISO: 2 };

function piorAberto(defeitos: Defeito[]): Gravidade | null {
  const abertos = defeitos.filter((d) => d.status !== 'CONCLUIDO').map((d) => d.gravidade as Gravidade);
  return abertos.sort((a, b) => PESO[a] - PESO[b])[0] ?? null;
}

function primeiroNome(nome: string) {
  return nome.split(' ')[0] ?? nome;
}

export default async function InicioManutencao({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const sessao = await requireManutencao();
  const situacoes = await situacaoDosTrilheiros();
  const [defeitos, prevs] = await Promise.all([defeitosAtuais({ diasConcluidos: 3 }), preventivas(situacoes)]);
  const chave = chavePublicaPush();

  if (!podeAtender(sessao.role)) {
    return (
      <main className="mt-corpo mt-corpo--estreito">
        <AtualizarAuto segundos={30} />
        <div>
          <h1 className="mt-titulo">Olá, {primeiroNome(sessao.nome)}</h1>
          <p className="mt-sub">Escolha o trilheiro para ver o que está aberto, ou relate um defeito.</p>
        </div>
        <div className="mt-grade-trilheiros">
          {situacoes.map((s) => {
            const doTrilheiro = defeitos.filter((d) => d.trilheiro === s.trilheiro);
            const abertos = doTrilheiro.filter((d) => d.status !== 'CONCLUIDO');
            const pior = piorAberto(doTrilheiro);
            const pendentes = prevs.filter((p) => p.trilheiro === s.trilheiro && p.situacao.estado !== 'EM_DIA').length;
            return (
              <Link key={s.trilheiro} href={`/manutencao/trilheiro/${s.trilheiro}`} className={`mt-card mt-card-link mt-trilheiro ${pior === 'PAROU' ? 'mt-card--parou' : ''}`}>
                <div className="mt-trilheiro-topo">
                  <div>
                    <span className="mt-codigo">{s.trilheiro}</span>
                    <span className="mt-local">{s.naUsina ? 'Na usina' : s.frase}</span>
                  </div>
                  {pior ? (
                    <span className={`mt-pill mt-pill--${pior}`}>{abertos.length > 1 ? `${abertos.length} abertos` : rotuloGravidade(pior)}</span>
                  ) : (
                    <span className="mt-pill mt-pill--OK">Tudo certo</span>
                  )}
                </div>
                <div className="mt-stats">
                  <div className="mt-stat">
                    <b>{abertos.length}</b>
                    <span>defeitos abertos</span>
                  </div>
                  <div className="mt-stat">
                    <b>{pendentes}</b>
                    <span>preventivas pendentes</span>
                  </div>
                  <div className="mt-stat">
                    <b className={s.estado ? `mt-txt--${s.estado}` : 'mt-txt--suave'}>{s.dia ? `${s.dia} de ${s.prazo}` : '—'}</b>
                    <span>dias na usina</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
        <Link href="/manutencao/checklist" className="mt-atalho">
          <IconeChecklist size={22} />
          <span>
            <b>Checklist da descarga</b>
            <span>Depois de cada camada, preencha aqui</span>
          </span>
        </Link>
        <div className="mt-avisos-celular">
          <AtivarAvisos
            chavePublica={chave}
            aparencia="manutencao"
            area="manutencao"
            titulo="Avisos no celular"
            descricao="Receba um aviso quando a manutenção assumir ou resolver um defeito que você relatou."
            ocultarQuandoLigado
          />
        </div>
        <div className="mt-rodape-fixo">
          <div className="mt-botoes-duplos">
            <Link href="/manutencao/relatar" className="mt-btn">
              <IconeMais size={20} strokeWidth={2.6} /> Relatar defeito
            </Link>
            <Link href="/manutencao/relatar?p=LOBSTER" className="mt-btn mt-btn--sec">
              <IconeMais size={20} strokeWidth={2.6} /> Problema da Lobster
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const { aba: abaTexto } = await searchParams;
  const aba = lerAba(abaTexto);
  const abaixoMinimo = await reservasAbaixoDoMinimo();
  const filaToda = filaOrdenada(defeitos, situacoes);
  const daAba = (a: Aba) => filaToda.filter((d) => abaDoStatus(d.status) === a);
  const contagem = Object.fromEntries(ABAS.map((a) => [a.id, daAba(a.id).length])) as Record<Aba, number>;
  let lista = daAba(aba);
  if (aba === 'SERVICO') lista = [...lista.filter((d) => d.assumidoPorId === sessao.userId), ...lista.filter((d) => d.assumidoPorId !== sessao.userId)];
  if (aba === 'FEITOS') lista = [...lista].sort((a, b) => (b.concluidoEm?.getTime() ?? 0) - (a.concluidoEm?.getTime() ?? 0));
  const meus = daAba('SERVICO').filter((d) => d.assumidoPorId === sessao.userId).length;
  const vazio = ABAS.find((a) => a.id === aba)?.vazio ?? '';

  return (
    <main className="mt-corpo mt-corpo--estreito mt-com-menu">
      <AtualizarAuto segundos={20} />
      <div>
        <h1 className="mt-titulo">Meu trabalho</h1>
        <p className="mt-sub">
          {contagem.FAZER === 0 && meus === 0
            ? `Olá, ${primeiroNome(sessao.nome)}. Nada esperando por você agora.`
            : `Olá, ${primeiroNome(sessao.nome)}. ${contagem.FAZER === 0 ? 'Nenhum defeito novo' : `${contagem.FAZER} ${contagem.FAZER === 1 ? 'defeito esperando alguém' : 'defeitos esperando alguém'}`}${meus ? `, ${meus} com você` : ''}.`}
        </p>
      </div>

      <nav className="mt-abas" aria-label="Situação dos defeitos">
        {ABAS.map((a) => (
          <Link key={a.id} href={a.id === 'FAZER' ? '/manutencao' : `/manutencao?aba=${a.id}`} className="mt-aba" aria-current={aba === a.id ? 'page' : undefined}>
            <span className="mt-aba-num">{contagem[a.id]}</span>
            {a.nome}
          </Link>
        ))}
      </nav>

      {lista.length === 0 ? (
        <p className="mt-vazio">{vazio}</p>
      ) : (
        <div className="mt-lista-trabalho">
          {lista.map((d) => (
            <CartaoTrabalho key={d.id} d={d} eu={sessao.userId} />
          ))}
        </div>
      )}

      <MenuManutencao ativo="trabalho" alerta={{ mais: abaixoMinimo }} />
    </main>
  );
}

const ROTULO_GRAVIDADE: Record<string, string> = { PAROU: 'Parou', RESTRICAO: 'Com restrição', AVISO: 'Só aviso' };

function CartaoTrabalho({ d, eu }: { d: Defeito; eu: string }) {
  const concluido = d.status === 'CONCLUIDO';
  const cor = concluido ? 'CONCLUIDO' : d.gravidade;
  const comigo = d.assumidoPorId === eu;
  const situacao = concluido
    ? `Arrumado por ${d.feitoPor ?? d.concluidoPorNome ?? '—'} · ${quandoFoi(d.concluidoEm)}`
    : d.status === 'AGUARDANDO_PECA'
      ? `Esperando peça · ${comigo ? 'com você' : `com ${d.assumidoPorNome ?? '—'}`}`
      : d.status === 'ASSUMIDO'
        ? `${comigo ? 'Com você' : `Com ${d.assumidoPorNome}`} · desde ${quandoFoi(d.assumidoEm)}`
        : null;
  return (
    <article className={`mt-trab mt-trab--${cor}`}>
      <Link href={`/manutencao/defeito/${d.id}`} className="mt-trab-corpo">
        <div className="mt-trab-topo">
          <span className="mt-trab-cod">{d.trilheiro}</span>
          <span className="mt-trab-tags">
            {ehLobster(d) && <span className="mt-pill mt-pill--neutro">Lobster</span>}
            {!concluido && <span className={`mt-pill mt-pill--${d.gravidade}`}>{ROTULO_GRAVIDADE[d.gravidade] ?? d.gravidade}</span>}
            {concluido && <span className="mt-pill mt-pill--CONCLUIDO">Arrumado</span>}
          </span>
        </div>
        <b className="mt-trab-parte">{nomeDoDefeito(d.parte, d.item)}</b>
        <p className="mt-trab-desc">{d.descricao}</p>
        <span className="mt-meta">
          {d.lancadoPorNome} · {quandoFoi(d.lancadoEm)}
          {d.audios.length > 0 && ' · áudio'}
          {d.fotos.length > 0 && ` · ${d.fotos.length === 1 ? 'foto' : `${d.fotos.length} fotos`}`}
        </span>
        {situacao && <span className={`mt-trab-situacao ${d.status === 'AGUARDANDO_PECA' ? 'mt-txt--RESTRICAO' : concluido ? 'mt-txt--CONCLUIDO' : 'mt-txt--roxo'}`}>{situacao}</span>}
      </Link>
      {d.status === 'ABERTO' ? (
        <form action={assumirDefeitoAction}>
          <input type="hidden" name="id" value={d.id} />
          <input type="hidden" name="abrir" value="1" />
          <button type="submit" className="mt-btn mt-btn--cheio">
            Vou arrumar
          </button>
        </form>
      ) : d.status === 'AGUARDANDO_PECA' ? (
        <form action={pecaChegouAction}>
          <input type="hidden" name="id" value={d.id} />
          <button type="submit" className="mt-btn mt-btn--cheio">
            Chegou a peça
          </button>
        </form>
      ) : d.status === 'ASSUMIDO' ? (
        <Link href={`/manutencao/defeito/${d.id}`} className="mt-btn mt-btn--roxo mt-btn--cheio">
          {comigo ? 'Continuar' : 'Abrir'}
        </Link>
      ) : (
        <Link href={`/manutencao/defeito/${d.id}`} className="mt-btn mt-btn--sec mt-btn--cheio">
          Ver o que foi feito
        </Link>
      )}
    </article>
  );
}

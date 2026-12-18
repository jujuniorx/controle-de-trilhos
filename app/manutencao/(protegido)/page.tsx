import Link from 'next/link';
import { AtualizarAuto } from '@/components/AtualizarAuto';
import { AtivarAvisos } from '@/components/patio/AtivarAvisos';
import { AnelPrazo } from '@/components/manutencao/Anel';
import { quandoFoi } from '@/components/manutencao/formato';
import { IconeChecklist, IconeMais, IconeRelogio, IconeReserva } from '@/components/icones/Icones';
import { reservasAbaixoDoMinimo, tempoParadoDoMes } from '@/lib/services/manutencaoExtras';
import { requireManutencao, podeAtender } from '@/lib/services/requireManutencao';
import { chavePublicaPush } from '@/lib/services/push';
import { defeitosAtuais, filaOrdenada, preventivas, situacaoDosTrilheiros, type Defeito, type SituacaoTrilheiro } from '@/lib/services/manutencaoTrilheiro';
import { ehLobster, nomeDoDefeito, nomeDoItemLobster, rotuloGravidade, type Gravidade } from '@/lib/domain/manutencaoTrilheiro';
import { assumirDefeitoAction } from './actions';

export const dynamic = 'force-dynamic';

const PESO: Record<Gravidade, number> = { PAROU: 0, RESTRICAO: 1, AVISO: 2 };

function piorAberto(defeitos: Defeito[]): Gravidade | null {
  const abertos = defeitos.filter((d) => d.status !== 'CONCLUIDO').map((d) => d.gravidade as Gravidade);
  return abertos.sort((a, b) => PESO[a] - PESO[b])[0] ?? null;
}

function primeiroNome(nome: string) {
  return nome.split(' ')[0] ?? nome;
}

export default async function InicioManutencao() {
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

  const [parado, abaixoMinimo] = await Promise.all([tempoParadoDoMes(), reservasAbaixoDoMinimo()]);
  const filaToda = filaOrdenada(defeitos, situacoes);
  const fila = filaToda.filter((d) => !ehLobster(d)).slice(0, 14);
  const filaLobster = filaToda.filter(ehLobster).slice(0, 14);
  const pendentes = prevs.filter((p) => p.situacao.estado !== 'EM_DIA');
  const proximas = prevs.filter((p) => p.situacao.estado === 'EM_DIA').slice(0, Math.max(0, 6 - pendentes.length));
  const naFila = defeitos.filter((d) => d.status === 'ABERTO' && !ehLobster(d)).length;
  const naFilaLobster = defeitos.filter((d) => d.status === 'ABERTO' && ehLobster(d)).length;

  return (
    <main className="mt-corpo">
      <AtualizarAuto segundos={20} />
      <div className="mt-cabeca">
        <div>
          <span className="mt-kicker mt-kicker--roxo">Painel da manutenção</span>
          <h1 className="mt-titulo mt-titulo--grande">Trilheiros na usina</h1>
        </div>
        <div className="mt-chips">
          <span className="mt-chip">Prazo na usina: {situacoes[0]?.prazo ?? 6} dias</span>
          <span className="mt-chip">{naFila === 0 ? 'Fila vazia' : `${naFila} na fila`}</span>
          <span className="mt-chip">{naFilaLobster === 0 ? 'Lobster sem fila' : `Lobster: ${naFilaLobster} na fila`}</span>
        </div>
      </div>

      <nav className="mt-atalhos" aria-label="Atalhos da manutenção">
        <Link href="/manutencao/reservas" className={`mt-atalho ${abaixoMinimo ? 'mt-atalho--alerta' : ''}`}>
          <IconeReserva size={22} />
          <span>
            <b>Peças reserva</b>
            <span>{abaixoMinimo ? `${abaixoMinimo} ${abaixoMinimo === 1 ? 'peça' : 'peças'} para repor` : 'Tudo em dia'}</span>
          </span>
        </Link>
        <Link href="/manutencao/checklist" className="mt-atalho">
          <IconeChecklist size={22} />
          <span>
            <b>Checklist da descarga</b>
            <span>Preencher no celular</span>
          </span>
        </Link>
      </nav>

      <section className="mt-painel" aria-labelledby="parado">
        <div className="mt-cabeca">
          <h2 id="parado" className="mt-h2" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <IconeRelogio size={20} /> Tempo parado em {parado.mes}
          </h2>
          <span className="mt-meta">Horas corridas, de quando relataram &ldquo;Parou&rdquo; até resolver</span>
        </div>
        <div className="mt-parado">
          {parado.trilheiros.map((t) => (
            <div key={t.trilheiro} className={`mt-parado-item ${t.aindaParado ? 'mt-parado-item--agora' : ''}`}>
              <span className="mt-codigo" style={{ fontSize: 24 }}>{t.trilheiro}</span>
              <b>{t.texto}</b>
              <span className="mt-meta">{t.aindaParado ? 'Parado agora' : t.principal ? `Mais tempo: ${t.principal}` : 'Não parou no mês'}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-grade-trilheiros">
        {situacoes.map((s) => (
          <CartaoAnel key={s.trilheiro} s={s} defeitos={defeitos.filter((d) => d.trilheiro === s.trilheiro)} pendentes={prevs.filter((p) => p.trilheiro === s.trilheiro && p.situacao.estado !== 'EM_DIA').length} />
        ))}
      </div>

      <div className="mt-colunas">
        <section className="mt-painel mt-col-grande" aria-labelledby="fila">
          <div className="mt-cabeca">
            <h2 id="fila" className="mt-h2">
              Fila de defeitos
            </h2>
            <span className="mt-meta">Parou primeiro, depois quem está há mais tempo na usina</span>
          </div>
          {fila.length === 0 ? (
            <p className="mt-vazio">Nenhum defeito aberto. Quando a equipe do trilheiro relatar um, ele aparece aqui e chega aviso no celular de quem ligou os avisos.</p>
          ) : (
            fila.map((d) => <LinhaFila key={d.id} d={d} />)
          )}
        </section>

        <section className="mt-painel mt-col-lado" aria-labelledby="prev">
          <h2 id="prev" className="mt-h2">
            Preventivas
          </h2>
          <span className="mt-meta">Por dias, sem horímetro. &quot;Nesta passagem&quot; vence antes do trilheiro sair.</span>
          {prevs.length === 0 ? (
            <p className="mt-vazio">Nenhuma preventiva cadastrada. Abra um trilheiro e cadastre as dele: troca de óleo, filtros, revisão, conferências.</p>
          ) : (
            [...pendentes, ...proximas].map((p) => (
              <Link key={p.id} href={`/manutencao/trilheiro/${p.trilheiro}#preventivas`} className="mt-prev-linha">
                <span className={`mt-ponto mt-cor--${p.situacao.estado}`} />
                <span className="mt-prev-texto">
                  <b>
                    {p.trilheiro} · {p.nome}
                  </b>
                  <span>{p.ultima ? `Última em ${p.ultima.slice(8, 10)}/${p.ultima.slice(5, 7)}` : 'Nunca registrada'}</span>
                </span>
                <span className={`mt-prev-quando mt-txt--${p.situacao.estado}`}>{p.situacao.texto}</span>
              </Link>
            ))
          )}
          {pendentes.length === 0 && prevs.length > 0 && <p className="mt-ok">Nada vencido nem pendente nesta passagem.</p>}
        </section>
      </div>

      <section className="mt-painel" aria-labelledby="lobster">
        <div className="mt-cabeca">
          <h2 id="lobster" className="mt-h2">
            Lobster
          </h2>
          <span className="mt-meta">A escavadeira de cada trilheiro. O operador lança aqui o que deu nela.</span>
        </div>
        <div className="mt-chips" style={{ marginBottom: 10 }}>
          {situacoes.map((s) => {
            const n = defeitos.filter((d) => d.trilheiro === s.trilheiro && ehLobster(d) && d.status !== 'CONCLUIDO').length;
            return (
              <span key={s.trilheiro} className="mt-chip">
                Lobster {s.trilheiro}: {n === 0 ? 'ok' : `${n} ${n === 1 ? 'aberto' : 'abertos'}`}
              </span>
            );
          })}
        </div>
        {filaLobster.length === 0 ? (
          <p className="mt-vazio">Nenhum problema da Lobster aberto. Quando o operador lançar um, ele aparece aqui.</p>
        ) : (
          filaLobster.map((d) => <LinhaFila key={d.id} d={d} />)
        )}
      </section>

      <div className="mt-colunas">
        <div className="mt-col-grande">
          <AtivarAvisos
            chavePublica={chave}
            aparencia="manutencao"
            area="manutencao"
            titulo="Avisos no celular"
            descricao="Receba um aviso quando a equipe do trilheiro relatar um defeito."
            ocultarQuandoLigado
          />
        </div>
      </div>

      <div className="mt-rodape-fixo">
        <Link href="/manutencao/relatar" className="mt-btn mt-btn--sec">
          <IconeMais size={20} strokeWidth={2.6} /> Relatar defeito
        </Link>
      </div>
    </main>
  );
}

function CartaoAnel({ s, defeitos, pendentes }: { s: SituacaoTrilheiro; defeitos: Defeito[]; pendentes: number }) {
  const abertos = defeitos.filter((d) => d.status !== 'CONCLUIDO' && !ehLobster(d));
  const daLobster = defeitos.filter((d) => d.status !== 'CONCLUIDO' && ehLobster(d));
  const parou = abertos.filter((d) => d.gravidade === 'PAROU').length;
  const borda = s.estado === 'ESTOUROU' ? 'mt-card--parou' : s.estado === 'PERTO' ? 'mt-card--perto' : s.estado === 'OK' ? 'mt-card--ok' : '';
  return (
    <Link href={`/manutencao/trilheiro/${s.trilheiro}`} className={`mt-card mt-card-link mt-anel-cartao ${borda}`}>
      <AnelPrazo dia={s.dia} prazo={s.prazo} estado={s.estado} />
      <div className="mt-anel-info">
        <span className="mt-codigo">{s.trilheiro}</span>
        <span className={`mt-parte-estado ${s.estado ? `mt-txt--${s.estado}` : 'mt-txt--suave'}`}>{s.frase}</span>
        <span className="mt-meta">{s.chegada ? `Chegou em ${s.chegada.slice(8, 10)}/${s.chegada.slice(5, 7)}` : (s.local ?? 'Sem chegada lançada')}</span>
        <div className="mt-chips">
          <span className="mt-chip">
            {abertos.length === 0 ? 'Sem defeitos' : `${abertos.length} ${abertos.length === 1 ? 'defeito' : 'defeitos'}${parou ? ` · ${parou} parou` : ''}`}
          </span>
          <span className="mt-chip">{pendentes === 0 ? 'Preventivas em dia' : `${pendentes} ${pendentes === 1 ? 'preventiva' : 'preventivas'}`}</span>
          <span className="mt-chip">
            {daLobster.length === 0 ? 'Lobster ok' : `Lobster: ${daLobster.length}${daLobster[0]?.item ? ` · ${nomeDoItemLobster(daLobster[0].item)}` : ''}`}
          </span>
        </div>
      </div>
    </Link>
  );
}

const COR_BARRA: Record<string, string> = { PAROU: '#e5534b', RESTRICAO: '#f0a531', AVISO: '#4c9be6', CONCLUIDO: '#2fb878' };

function LinhaFila({ d }: { d: Defeito }) {
  const concluido = d.status === 'CONCLUIDO';
  const status = concluido
    ? `Feito · ${d.feitoPor ?? d.concluidoPorNome ?? ''}`
    : d.status === 'AGUARDANDO_PECA'
      ? `Aguardando peça · ${d.assumidoPorNome ?? ''}`
      : d.status === 'ASSUMIDO'
      ? `Em serviço · ${d.assumidoPorNome ?? ''}`
      : `Na fila · ${quandoFoi(d.lancadoEm)}`;
  return (
    <div className="mt-fila-linha">
      <span className="mt-fila-barra" style={{ background: COR_BARRA[concluido ? 'CONCLUIDO' : d.gravidade] }} />
      <span className="mt-fila-cod">{d.trilheiro}</span>
      <Link href={`/manutencao/defeito/${d.id}`} className="mt-fila-texto">
        <b>{d.descricao}</b>
        <span>
          {nomeDoDefeito(d.parte, d.item)} · {d.lancadoPorNome}
        </span>
      </Link>
      <div className="mt-fila-acoes">
        <span className={`mt-fila-status ${concluido ? 'mt-txt--CONCLUIDO' : d.status === 'AGUARDANDO_PECA' ? 'mt-txt--AVISO' : d.status === 'ASSUMIDO' ? 'mt-txt--roxo' : 'mt-txt--suave'}`}>{status}</span>
        {d.status === 'ABERTO' ? (
          <form action={assumirDefeitoAction}>
            <input type="hidden" name="id" value={d.id} />
            <button type="submit" className="mt-btn mt-btn--pequeno">
              Assumir
            </button>
          </form>
        ) : (
          <Link href={`/manutencao/defeito/${d.id}`} className="mt-btn mt-btn--sec mt-btn--pequeno">
            {concluido ? 'Ver' : 'Abrir'}
          </Link>
        )}
      </div>
    </div>
  );
}

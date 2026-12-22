import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AtualizarAuto } from '@/components/AtualizarAuto';
import { AnelPrazo } from '@/components/manutencao/Anel';
import { MenuManutencao } from '@/components/manutencao/MenuManutencao';
import { IconeRelogio } from '@/components/icones/Icones';
import { reservasAbaixoDoMinimo, tempoParadoDoMes } from '@/lib/services/manutencaoExtras';
import { requireManutencao, podeAtender } from '@/lib/services/requireManutencao';
import { defeitosAtuais, preventivas, situacaoDosTrilheiros, type Defeito, type SituacaoTrilheiro } from '@/lib/services/manutencaoTrilheiro';
import { ehLobster, nomeDoItemLobster } from '@/lib/domain/manutencaoTrilheiro';

export const dynamic = 'force-dynamic';

/** Situação dos trilheiros para quem arruma: prazo na usina, tempo parado no mês e preventivas. */
export default async function TrilheirosManutencao() {
  const sessao = await requireManutencao();
  if (!podeAtender(sessao.role)) redirect('/manutencao');
  const situacoes = await situacaoDosTrilheiros();
  const [defeitos, prevs, parado, abaixoMinimo] = await Promise.all([defeitosAtuais({ diasConcluidos: 0 }), preventivas(situacoes), tempoParadoDoMes(), reservasAbaixoDoMinimo()]);
  const pendentes = prevs.filter((p) => p.situacao.estado !== 'EM_DIA');
  const proximas = prevs.filter((p) => p.situacao.estado === 'EM_DIA').slice(0, Math.max(0, 6 - pendentes.length));

  return (
    <main className="mt-corpo mt-corpo--estreito mt-com-menu">
      <AtualizarAuto segundos={30} />
      <div>
        <h1 className="mt-titulo">Trilheiros</h1>
        <p className="mt-sub">Prazo na usina de {situacoes[0]?.prazo ?? 6} dias úteis. Toque no trilheiro para ver a ficha.</p>
      </div>

      <div className="mt-grade-trilheiros">
        {situacoes.map((s) => (
          <CartaoAnel
            key={s.trilheiro}
            s={s}
            defeitos={defeitos.filter((d) => d.trilheiro === s.trilheiro)}
            pendentes={prevs.filter((p) => p.trilheiro === s.trilheiro && p.situacao.estado !== 'EM_DIA').length}
          />
        ))}
      </div>

      <section className="mt-painel" aria-labelledby="parado">
        <h2 id="parado" className="mt-h2" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <IconeRelogio size={20} /> Tempo parado em {parado.mes}
        </h2>
        <span className="mt-meta">Horas corridas, do relato de &ldquo;Parou&rdquo; até a conclusão.</span>
        <div className="mt-parado" style={{ marginTop: 10 }}>
          {parado.trilheiros.map((t) => (
            <div key={t.trilheiro} className={`mt-parado-item ${t.aindaParado ? 'mt-parado-item--agora' : ''}`}>
              <span className="mt-codigo" style={{ fontSize: 24 }}>
                {t.trilheiro}
              </span>
              <b>{t.texto}</b>
              <span className="mt-meta">{t.aindaParado ? 'Parado agora' : t.principal ? `Mais tempo: ${t.principal}` : 'Não parou no mês'}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-painel" aria-labelledby="prev">
        <h2 id="prev" className="mt-h2">
          Preventivas
        </h2>
        <span className="mt-meta">&quot;Nesta passagem&quot; vence antes do trilheiro sair da usina.</span>
        {prevs.length === 0 ? (
          <p className="mt-vazio">Nenhuma preventiva cadastrada. Abra um trilheiro para cadastrar.</p>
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

      <MenuManutencao ativo="trilheiros" alerta={{ mais: abaixoMinimo }} />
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
          <span className="mt-chip">{daLobster.length === 0 ? 'Lobster sem defeito' : `Lobster: ${daLobster.length}${daLobster[0]?.item ? ` · ${nomeDoItemLobster(daLobster[0].item)}` : ''}`}</span>
        </div>
      </div>
    </Link>
  );
}

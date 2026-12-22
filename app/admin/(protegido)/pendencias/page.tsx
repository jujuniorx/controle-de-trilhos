import { nfsEmTexto, rotuloNfs } from '@/lib/nf';
import { BotaoExcluirMovimentacao } from '@/components/admin/BotaoExcluirMovimentacao';
import { MaisAcoes } from '@/components/ui/MaisAcoes';
import Link from 'next/link';
import { exigeEquipeGeracao } from '@/lib/services/conferencia';
import { listarPendentesConferencia } from '@/lib/services/movimentacao';
import { listarAguardandoChegada } from '@/lib/services/remetido';
import { normalizarLocal } from '@/lib/domain/local';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { CabecalhoTela } from '@/components/ui/CabecalhoTela';
import { EstadoVazio } from '@/components/ui/EstadoVazio';
import { AtivarAvisos } from '@/components/patio/AtivarAvisos';
import { chavePublicaPush } from '@/lib/services/push';

function fmtData(d: Date | null, fallback?: Date | null): string {
  if (d) return d.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
  // Sem data da movimentação (ex.: chegada registrada pela Portaria antes da data): usa o dia do cadastro.
  return fallback ? fallback.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—';
}

function fmtHora(d: Date | null): string {
  return d ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) : '—';
}

const FILTROS = [
  { id: '', nome: 'Pendentes' },
  { id: 'recebidos', nome: 'Recebidos' },
  { id: 'remetidos', nome: 'Remetidos' },
  { id: 'equipe', nome: 'Sem equipe' },
] as const;

export default async function PendenciasPage({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  await requireAdmin();
  const { ver = '' } = await searchParams;
  const [movimentacoes, aguardandoChegada] = await Promise.all([listarPendentesConferencia(), listarAguardandoChegada()]);

  const semEquipe = (m: (typeof movimentacoes)[number]) => exigeEquipeGeracao(m.tipo, m.grupos) && !m.equipeGeracao;
  const doFiltro = (id: string) => movimentacoes.filter((m) => (id === 'recebidos' ? m.tipo === 'RECEBIMENTO' : id === 'remetidos' ? m.tipo !== 'RECEBIMENTO' : id === 'equipe' ? semEquipe(m) : true));
  const lista = doFiltro(ver);

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5">
      <CabecalhoTela titulo="Para conferir" frase="Confira os dados com a nota e confirme.">
        <Link href="/admin/movimentacoes" className="btn btn-ghost btn-sm">Ver todas as movimentações</Link>
      </CabecalhoTela>

      <nav className="abas-conta" aria-label="Filtrar pendências">
        {FILTROS.map((f) => (
          <Link key={f.id} href={f.id ? `/admin/pendencias?ver=${f.id}` : '/admin/pendencias'} className="aba-conta" aria-current={ver === f.id ? 'page' : undefined}>
            <b>{doFiltro(f.id).length}</b>
            <span>{f.nome}</span>
          </Link>
        ))}
      </nav>

      {lista.length === 0 ? (
        <EstadoVazio titulo="Tudo conferido!" texto="Nenhuma movimentação pendente de conferência aqui." />
      ) : (
        <>
        <div className="card hidden lg:block">
          <div className="tbl-wrap tbl-acoes-fixas">
            <table>
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Data</th>
                  <th>NF</th>
                  <th>Origem ou destino</th>
                  <th>Placas</th>
                  <th>Lançado por</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {lista.map((m) => {
                  const recebido = m.tipo === 'RECEBIMENTO';
                  const rotulo = m.numeroDocumento ? rotuloNfs(m) : (m.destino ?? m.origem ?? 'Movimentação em aberto');
                  const extras = m.numerosDocumentoExtras?.length ?? 0;
                  const placas = [m.placaCarreta, m.placaCarreta2, m.placaCavalo].filter(Boolean);
                  return (
                    <tr key={m.id} data-mov-id={m.id} data-mov-rotulo={rotulo}>
                      <td><span className={`badge ${recebido ? 'badge-info' : 'badge-ok'}`}>{recebido ? 'Recebido' : 'Remetido'}</span></td>
                      <td>
                        <span className="data-hora">
                          {fmtData(m.dataMovimentacao, m.createdAt)}
                          <small>{fmtHora(m.createdAt)}</small>
                        </span>
                      </td>
                      <td className="font-mono" title={nfsEmTexto(m) || undefined}>
                        {m.numeroDocumento ? m.numeroDocumento : <span className="badge badge-muted">Sem NF</span>}
                        {extras > 0 && <span className="badge badge-muted ml-1.5 !normal-case">+{extras}</span>}
                      </td>
                      <td className="celula-nome">
                        {normalizarLocal(recebido ? m.origem : m.destino) || '—'}
                        {semEquipe(m) && <span className="badge badge-warn ml-2">Sem equipe</span>}
                      </td>
                      <td>{placas.length ? <span className="placas">{placas.map((p) => <span key={p}>{p}</span>)}</span> : '—'}</td>
                      <td className="celula-nome">{m.responsavelPatio || '—'}</td>
                      <td className="text-right">
                        <div className="acoes-linha">
                          <Link href={recebido ? `/admin/recebimentos/${m.id}` : `/admin/remetidos/${m.id}`} className="btn btn-primary btn-sm">Conferir</Link>
                          <MaisAcoes><BotaoExcluirMovimentacao id={m.id} rotulo={rotulo} /></MaisAcoes>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        <div className="lg:hidden"><div className="grade-cartoes">
          {lista.map((m) => {
            const recebido = m.tipo === 'RECEBIMENTO';
            const rotulo = m.numeroDocumento ? rotuloNfs(m) : (m.destino ?? m.origem ?? 'Movimentação em aberto');
            const extras = m.numerosDocumentoExtras?.length ?? 0;
            const cidade = normalizarLocal(recebido ? m.origem : m.destino);
            return (
              <article key={m.id} data-mov-id={m.id} data-mov-rotulo={rotulo} className="card cartao-lista space-y-3" data-tom={semEquipe(m) ? 'warn' : recebido ? 'info' : 'ok'}>
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="cartao-placa" title={nfsEmTexto(m) || undefined}>{m.numeroDocumento ? `NF ${m.numeroDocumento}${extras ? ` +${extras}` : ''}` : 'Sem NF'}</h2>
                    <span className="flex flex-wrap justify-end gap-1.5">
                      {semEquipe(m) && <span className="badge badge-warn">Sem equipe</span>}
                      <span className={`badge ${recebido ? 'badge-info' : 'badge-ok'}`}>{recebido ? 'Recebido' : 'Remetido'}</span>
                    </span>
                  </div>
                  <p className="text-[1.06rem] font-bold leading-tight text-ink">{cidade ? `${recebido ? 'Vem de' : 'Vai para'} ${cidade}` : recebido ? 'Origem não informada' : 'Destino não informado'}</p>
                  <p className="text-[.94rem] leading-snug text-ink-muted">
                    {[[m.placaCarreta, m.placaCarreta2, m.placaCavalo].filter(Boolean).join(' / '), `${fmtData(m.dataMovimentacao, m.createdAt)} às ${fmtHora(m.createdAt)}`, m.responsavelPatio ? `lançado por ${m.responsavelPatio}` : ''].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <Link href={recebido ? `/admin/recebimentos/${m.id}` : `/admin/remetidos/${m.id}`} className="btn btn-primary w-full">Conferir</Link>
                <MaisAcoes><BotaoExcluirMovimentacao id={m.id} rotulo={rotulo} /></MaisAcoes>
              </article>
            );
          })}
        </div></div>
        </>
      )}

      <AtivarAvisos chavePublica={chavePublicaPush()} titulo="Avisos de carreta liberada" descricao="Receba um aviso neste aparelho quando o Pátio liberar uma carreta, para liberar a nota." />

      <section className="space-y-3" aria-labelledby="pend-caminho">
        <h2 id="pend-caminho" className="rotulo-secao">Remetidos a caminho · {aguardandoChegada.length}</h2>
        {aguardandoChegada.length === 0 ? (
          <p className="vazio-tracejado">Nenhum remetido aguardando chegada.</p>
        ) : (
          <>
          <div className="card hidden lg:block">
            <div className="tbl-wrap tbl-acoes-fixas">
              <table>
                <thead>
                  <tr>
                    <th>Destino</th>
                    <th>NF</th>
                    <th>Enviado em</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {aguardandoChegada.map((r) => {
                    const rotulo = r.destino ?? r.reservaPedido ?? 'Remetido aguardando chegada';
                    return (
                      <tr key={r.id} data-mov-id={r.id} data-mov-rotulo={rotulo}>
                        <td className="celula-nome">{normalizarLocal(r.destino) || '—'}</td>
                        <td className="font-mono">{r.numeroDocumento ?? <span className="badge badge-muted">Sem NF</span>}</td>
                        <td>
                          <span className="data-hora">
                            {fmtData(null, r.createdAt)}
                            <small>{fmtHora(r.createdAt)}</small>
                          </span>
                        </td>
                        <td className="text-right">
                          <div className="acoes-linha">
                            <Link href={`/admin/remetidos/${r.id}`} className="btn btn-ghost btn-sm">Ver detalhes</Link>
                            <MaisAcoes><BotaoExcluirMovimentacao id={r.id} rotulo={rotulo} /></MaisAcoes>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <div className="lg:hidden"><div className="grade-cartoes">
            {aguardandoChegada.map((r) => {
              const rotulo = r.destino ?? r.reservaPedido ?? 'Remetido aguardando chegada';
              return (
                <article key={r.id} data-mov-id={r.id} data-mov-rotulo={rotulo} className="card cartao-lista space-y-3" data-tom="muted">
                  <div className="space-y-1">
                    <h3 className="text-[1.06rem] font-bold leading-tight text-ink">{r.destino ? `Vai para ${normalizarLocal(r.destino)}` : 'Destino não informado'}</h3>
                    <p className="text-[.94rem] text-ink-muted">{[r.numeroDocumento ? `NF ${r.numeroDocumento}` : 'Sem NF', `enviado em ${fmtData(null, r.createdAt)} às ${fmtHora(r.createdAt)}`].join(' · ')}</p>
                  </div>
                  <Link href={`/admin/remetidos/${r.id}`} className="btn btn-ghost w-full">Ver detalhes</Link>
                  <MaisAcoes><BotaoExcluirMovimentacao id={r.id} rotulo={rotulo} /></MaisAcoes>
                </article>
              );
            })}
          </div></div>
          </>
        )}
      </section>
    </main>
  );
}

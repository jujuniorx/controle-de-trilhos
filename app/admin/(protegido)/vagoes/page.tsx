import Link from 'next/link';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { listarVagoes, type ItemListaVagao } from '@/lib/services/vagaoRemetido';
import { normalizarLocal } from '@/lib/domain/local';
import { pecasDoGrupo } from '@/lib/domain/regras';
import { nfsEmTexto } from '@/lib/nf';
import { hojeSP } from '@/lib/services/relatorioSetor';
import { IconeMais } from '@/components/icones/Icones';
import { cargasDosGrupos } from '@/lib/domain/checklistVagao';

type Aba = 'remetidos' | 'recebidos';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const fmt = (n: number) => n.toLocaleString('pt-BR');

/** Datas de vagão são gravadas à meia-noite UTC do dia: a data em UTC é o dia certo. */
function isoDia(d: Date | null): string {
  return d ? d.toISOString().slice(0, 10) : '';
}
function fmtData(d: Date | null): string {
  return d ? d.toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '—';
}
function rotuloMes(ym: string): string {
  const [a, m] = ym.split('-').map(Number);
  return `${MESES[m - 1] ?? ''} de ${a}`;
}
const placaDe = (m: ItemListaVagao) => (m.origem ?? '').replace(/^VAGÃO\s*/i, '') || '—';
/**
 * Cargas de um recebimento de vagão do checklist. Hoje a folha é um recebimento só e a carga fica no
 * grupo; nos primeiros lançamentos cada carga era um recebimento ("PER-1 / PER-2" na origem).
 */
function cargasDe(m: ItemListaVagao): { numero: number; vagoes: string[]; barras: number }[] {
  const doGrupo = cargasDosGrupos(m.grupos);
  if (doGrupo.length > 0) return doGrupo.map((c) => ({ numero: c.numero, vagoes: c.vagoes, barras: c.grupos.reduce((t, g) => t + pecasDoGrupo(g.medicoes), 0) }));
  return [{ numero: m.cargaNumero ?? 0, vagoes: placaDe(m).split(' / ').filter((p) => p && p !== '—'), barras: barrasDe(m) }];
}
const qtdVagoesDe = (m: ItemListaVagao) => cargasDe(m).reduce((t, c) => t + c.vagoes.length, 0) || 1;
const barrasDe = (m: ItemListaVagao) => m.grupos.reduce((t, g) => t + pecasDoGrupo(g.medicoes), 0);
const metrosDe = (m: ItemListaVagao) => m.grupos.reduce((t, g) => t + Number(g.metrosTotal), 0);

/** TLS do remetido agrupados por perfil e tipo: [{ qtd: 38, perfil: 'TR68', tipo: 'Novo Pangang' }]. */
function tlsDe(m: ItemListaVagao): { qtd: number; perfil: string; tipo: string }[] {
  const mapa = new Map<string, { qtd: number; perfil: string; tipo: string }>();
  for (const g of m.grupos) {
    const tipo = g.tipoMaterial === 'NOVO' ? `Novo${g.fabricante ? ` ${g.fabricante}` : ''}` : 'Reemprego';
    const chave = `${g.perfil}|${tipo}`;
    const atual = mapa.get(chave) ?? { qtd: 0, perfil: g.perfil, tipo };
    atual.qtd += pecasDoGrupo(g.medicoes);
    mapa.set(chave, atual);
  }
  return [...mapa.values()];
}

export default async function VagoesPage({ searchParams }: { searchParams: Promise<{ aba?: string; mes?: string }> }) {
  await requireAdmin();
  const { aba: abaParam, mes: mesParam } = await searchParams;
  const aba: Aba = abaParam === 'recebidos' ? 'recebidos' : 'remetidos';
  const hoje = hojeSP();
  const mesAtual = hoje.slice(0, 7);
  const mes = mesParam === 'todos' ? 'todos' : /^\d{4}-\d{2}$/.test(mesParam ?? '') ? (mesParam as string) : mesAtual;

  const todos = await listarVagoes(aba === 'remetidos' ? 'REMETIDO' : 'RECEBIMENTO');
  const itens = mes === 'todos' ? todos : todos.filter((m) => isoDia(m.dataMovimentacao).startsWith(mes));

  // Últimos 6 meses para o filtro.
  const meses = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(Number(mesAtual.slice(0, 4)), Number(mesAtual.slice(5, 7)) - 1 - i, 1));
    return d.toISOString().slice(0, 7);
  });
  const link = (extra: { aba?: Aba; mes?: string }) => {
    const p = new URLSearchParams({ aba: extra.aba ?? aba, mes: extra.mes ?? mes });
    return `/admin/vagoes?${p.toString()}`;
  };
  const textoPeriodo = mes === 'todos' ? 'em todo o histórico' : `em ${rotuloMes(mes)}`;

  // ── Remetidos: totais por trilheiro ──
  const porTrilheiro = new Map<string, number>();
  for (const m of itens) {
    const t = m.trilheiro ?? 'Sem trilheiro';
    porTrilheiro.set(t, (porTrilheiro.get(t) ?? 0) + m.grupos.reduce((a, g) => a + pecasDoGrupo(g.medicoes), 0));
  }

  // ── Recebidos: agrupados pela folha do checklist; os antigos ficam avulsos ──
  const folhas = new Map<string, { id: string; data: Date; origem: string; responsavel: string; vagoes: ItemListaVagao[] }>();
  const avulsos: ItemListaVagao[] = [];
  for (const m of itens) {
    if (m.checklistVagao) {
      const f = folhas.get(m.checklistVagao.id) ?? { id: m.checklistVagao.id, data: m.checklistVagao.data, origem: m.checklistVagao.origem, responsavel: m.checklistVagao.responsavelPatio, vagoes: [] };
      f.vagoes.push(m);
      folhas.set(f.id, f);
    } else avulsos.push(m);
  }
  const barrasRecebidas = itens.reduce((t, m) => t + barrasDe(m), 0);
  const metrosRecebidos = itens.reduce((t, m) => t + metrosDe(m), 0);

  return (
    <main className="mx-auto w-full max-w-3xl xl:max-w-5xl space-y-5">
      <div className="page-header !mb-0">
        <div>
          <h1 className="page-title">Vagões</h1>
          <p className="page-sub">{aba === 'remetidos' ? 'B.O. do trilheiro lançado pelo Administrativo.' : 'Vagões de trilho novo que o Pátio registrou na chegada.'}</p>
        </div>
        {aba === 'remetidos' && (
          <Link href="/admin/vagoes/lancar" className="btn btn-primary btn-sm">
            <IconeMais size={15} /> Lançar remetido
          </Link>
        )}
      </div>

      <div className="vg-filtros">
        <nav className="est-chips" aria-label="Remetidos e recebidos">
          <Link href={link({ aba: 'remetidos' })} className="est-chip" aria-current={aba === 'remetidos' ? 'true' : undefined}>Remetidos</Link>
          <Link href={link({ aba: 'recebidos' })} className="est-chip" aria-current={aba === 'recebidos' ? 'true' : undefined}>Recebidos</Link>
        </nav>
        <nav className="vg-meses" aria-label="Mês">
          {meses.map((m) => (
            <Link key={m} href={link({ mes: m })} className="chip-periodo" aria-current={mes === m ? 'page' : undefined} data-ativo={mes === m ? '1' : undefined}>
              {rotuloMes(m).replace(/ de \d{4}$/, '').replace(/^./, (c) => c.toUpperCase())}
            </Link>
          ))}
          <Link href={link({ mes: 'todos' })} className="chip-periodo" aria-current={mes === 'todos' ? 'page' : undefined} data-ativo={mes === 'todos' ? '1' : undefined}>Todos</Link>
        </nav>
      </div>

      {aba === 'remetidos' ? (
        <>
          <section className="vg-totais" aria-label={`TLS remetidos ${textoPeriodo}`}>
            <div className="stat-tile">
              <p className="stat-label">B.O. lançados</p>
              <p className="stat-value">{fmt(itens.length)}</p>
            </div>
            {[...porTrilheiro.entries()].sort().map(([t, qtd]) => (
              <div key={t} className="stat-tile">
                <p className="stat-label">TLS · {t}</p>
                <p className="stat-value">{fmt(qtd)}</p>
              </div>
            ))}
          </section>

          {itens.length === 0 ? (
            <p className="card text-sm text-ink-muted">Nenhum remetido de vagão {textoPeriodo}.</p>
          ) : (
            <div className="vg-lista">
              {itens.map((m) => (
                <article key={m.id} className="card vg-cartao">
                  <div className="vg-cartao-cab">
                    <span className="vg-trilheiro">{m.trilheiro ?? '—'}</span>
                    <div className="vg-cartao-meta">
                      <span>{fmtData(m.dataMovimentacao)}</span>
                      <span>Destino {normalizarLocal(m.destino) || '—'}</span>
                      <span className="font-mono">NF {nfsEmTexto(m) || '—'}</span>
                    </div>
                    <Link href={`/admin/vagoes/${m.id}`} className="btn btn-ghost btn-sm vg-ver">Ver detalhes</Link>
                  </div>
                  <ul className="vg-tags" aria-label="TLS remetidos">
                    {tlsDe(m).map((t) => (
                      <li key={`${t.perfil}-${t.tipo}`} className="vg-tag">
                        <b>{fmt(t.qtd)}</b> TLS {t.perfil} <span>{t.tipo}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="vg-estoque">
                    <span className={`badge ${m.movimentaEstoque ? 'badge-ok' : 'badge-muted'}`}>{m.movimentaEstoque ? 'Tira do estoque' : 'Não mexe no estoque'}</span>
                    <span className="text-ink-muted">{m.movimentaEstoque ? 'Os TLS saem do estoque de trilhos.' : 'Fica registrado, mas o estoque não muda, porque já estava na planilha.'}</span>
                  </p>
                </article>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <section className="vg-totais" aria-label={`Vagões recebidos ${textoPeriodo}`}>
            <div className="stat-tile"><p className="stat-label">Vagões</p><p className="stat-value">{fmt(itens.reduce((t, m) => t + qtdVagoesDe(m), 0))}</p></div>
            <div className="stat-tile"><p className="stat-label">Barras</p><p className="stat-value">{fmt(barrasRecebidas)}</p></div>
            <div className="stat-tile"><p className="stat-label">Metros</p><p className="stat-value">{fmt(Math.round(metrosRecebidos))}</p><p className="stat-unit">m</p></div>
            <div className="stat-tile"><p className="stat-label">A conferir</p><p className="stat-value">{fmt(itens.filter((m) => m.status !== 'CONFERIDO').length)}</p></div>
          </section>

          {itens.length === 0 && <p className="card text-sm text-ink-muted">Nenhum vagão recebido {textoPeriodo}.</p>}

          {[...folhas.values()].map((f) => {
            // A folha é um recebimento só; os lançamentos antigos tinham um recebimento por carga.
            const conferidos = f.vagoes.filter((v) => v.status === 'CONFERIDO').length;
            const tudoConferido = conferidos === f.vagoes.length;
            const cargasFolha = f.vagoes
              .flatMap((v) => cargasDe(v).map((c) => ({ ...c, recebimento: v })))
              .sort((a, b) => a.numero - b.numero);
            const nVagoes = cargasFolha.reduce((t, c) => t + c.vagoes.length, 0);
            const barras = f.vagoes.reduce((t, v) => t + barrasDe(v), 0);
            const metros = f.vagoes.reduce((t, v) => t + metrosDe(v), 0);
            return (
              <article key={f.id} className="card vg-cartao">
                <div className="vg-cartao-cab">
                  <span className="vg-trilheiro">{f.origem}</span>
                  <div className="vg-cartao-meta">
                    <span>Checklist de {fmtData(f.data)}</span>
                    <span>{cargasFolha.length} {cargasFolha.length === 1 ? 'carga' : 'cargas'} · {nVagoes} {nVagoes === 1 ? 'vagão' : 'vagões'}</span>
                    <span>{fmt(barras)} barras · {fmt(Math.round(metros))} m</span>
                    <span>{f.responsavel}</span>
                  </div>
                  <Link href={`/admin/vagoes/checklist/${f.id}`} className="btn btn-ghost btn-sm vg-ver">Ver checklist</Link>
                </div>
                <p className="vg-estoque">
                  <span className={`badge ${tudoConferido ? 'badge-ok' : 'badge-warn'}`}>
                    {f.vagoes.length === 1 ? (tudoConferido ? 'Conferido' : 'A conferir') : `${conferidos} de ${f.vagoes.length} cargas conferidas`}
                  </span>
                </p>
                <ul className="vg-tags" aria-label="Cargas da folha">
                  {cargasFolha.map((c) => (
                    <li key={`${c.recebimento.id}-${c.numero}`}>
                      <Link href={`/admin/recebimentos/${c.recebimento.id}`} className={`vg-tag vg-placa${c.recebimento.status === 'CONFERIDO' ? ' ok' : ''}`} title={c.recebimento.status === 'CONFERIDO' ? 'Conferido' : 'A conferir'}>
                        {c.numero ? <span>{c.numero}ª</span> : null} <span className="font-mono">{c.vagoes.join(' / ') || '—'}</span> <span>{fmt(c.barras)} barras</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}

          {avulsos.length > 0 && (
            <section className="card space-y-3">
              <h2 className="card-title">Lançados um a um, antes do checklist</h2>
              <div className="tbl-wrap tbl-cards tbl-acoes-fixas">
                <table>
                  <thead>
                    <tr><th>Data</th><th>Vagão</th><th>NF</th><th>Responsável</th><th>Barras</th><th>Status</th><th></th></tr>
                  </thead>
                  <tbody>
                    {avulsos.map((m) => (
                      <tr key={m.id}>
                        <td data-label="Data">{fmtData(m.dataMovimentacao)}</td>
                        <td data-label="Vagão" className="font-mono">{placaDe(m)}</td>
                        <td data-label="NF" className="font-mono">{nfsEmTexto(m) || '—'}</td>
                        <td data-label="Responsável" className="celula-nome">{m.responsavelPatio ?? '—'}</td>
                        <td data-label="Barras">{fmt(barrasDe(m))} · {fmt(Math.round(metrosDe(m)))} m</td>
                        <td data-label="Status"><span className={`badge ${m.status === 'CONFERIDO' ? 'badge-ok' : 'badge-warn'}`}>{m.status === 'CONFERIDO' ? 'Conferido' : 'A conferir'}</span></td>
                        <td className="text-right"><Link href={`/admin/recebimentos/${m.id}`} className="btn btn-ghost btn-sm">Ver detalhes</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}

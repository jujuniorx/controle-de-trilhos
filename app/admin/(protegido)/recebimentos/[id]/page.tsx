import { IconeImprimir } from '@/components/icones/Icones';
import Link from 'next/link';
import { fmtMetros, fmtPeso } from '@/lib/format';
import { normalizarLocal } from '@/lib/domain/local';
import { notFound } from 'next/navigation';
import { buscarMovimentacaoDetalhe, resumoPeso } from '@/lib/services/movimentacao';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { buscarChegadaDoRecebimento } from '@/lib/services/chegada';
import { pecasDoGrupo } from '@/lib/domain/regras';
import { formatarTelefone } from '@/lib/domain/portaria';
import { ConferenciaPainel } from './ConferenciaPainel';
import { exigeEquipeGeracao } from '@/lib/services/conferencia';
import { NfsPainel } from '@/app/admin/(protegido)/NfsPainel';
import { rotuloNfs } from '@/lib/nf';
import { EditarMedicoesPainel } from './EditarMedicoesPainel';
import { LinhaMedicao } from './LinhaMedicao';
import { HistoricoMovimentacao } from '@/components/admin/HistoricoMovimentacao';
import { informarNumeroDocumentoRecebimentoAction } from './actions';
import { EditarDadosRecebimentoPainel } from './EditarDadosRecebimentoPainel';
import { ConverterTipoPainel } from '@/components/admin/ConverterTipoPainel';
import { cargasDosGrupos } from '@/lib/domain/checklistVagao';
import { nomesDoLocal } from '@/lib/domain/estacoes';

function fmtData(d: Date | null): string {
  return d ? d.toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '—';
}

function fmtDataHora(d: Date): string {
  // Instante real (não só data): sempre no fuso de Brasília, não no do servidor (UTC).
  return d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

export default async function RecebimentoDetalhePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const mov = await buscarMovimentacaoDetalhe(id);
  if (!mov) notFound();
  const cargasChecklist = cargasDosGrupos(mov.grupos);

  const resumo = resumoPeso(mov);
  // Dados da Portaria (se o caminhão passou por ela); nunca derruba a tela.
  const portaria = await buscarChegadaDoRecebimento(mov.id).catch(() => null);

  // O caminho do caminhão, na ordem em que aconteceu: Portaria -> Pátio -> Portaria.
  const passos = [
    { rotulo: 'Chegou na Portaria', em: portaria?.liberadaEm ?? null, por: portaria?.liberadaPor ?? null },
    { rotulo: 'Descarregado', em: portaria?.descarregadaEm ?? null, por: portaria?.descarregadaPor ?? null },
    { rotulo: 'Medição lançada pelo Pátio', em: mov.createdAt, por: mov.responsavelPatio ?? null },
    { rotulo: 'Saiu pela Portaria', em: portaria?.saidaEm ?? null, por: portaria?.saidaPor ?? null },
  ]
    .filter((e): e is { rotulo: string; em: Date; por: string | null } => e.em != null)
    .sort((a, b) => a.em.getTime() - b.em.getTime());

  return (
    <main className="mx-auto w-full max-w-3xl xl:max-w-5xl space-y-4">
      <div>
        <Link href="/admin/pendencias" className="back-link">
          ← Voltar à lista
        </Link>
        <div className="page-header mt-1 !mb-0">
          <h1 className="page-title">Recebimento{mov.numeroDocumento ? ` — ${rotuloNfs(mov)}` : ''}</h1>
          <div className="flex items-center gap-2">
            {mov.status === 'CONFERIDO' ? (
              <span className="badge badge-ok">CONFERIDO</span>
            ) : (
              <span className="badge badge-warn">PENDENTE DE CONFERÊNCIA</span>
            )}
            {/* <a> e não <Link>: o romaneio é um documento HTML puro (route handler), sem prefetch/RSC. */}
            <a href={`/admin/recebimentos/${mov.id}/romaneio`} className="btn btn-ghost btn-sm">
              <IconeImprimir size={15} /> Imprimir romaneio
            </a>
          </div>
        </div>
      </div>

      {/* 1. Dados do recebimento */}
      <section className="card">
        <h2 className="card-title">Dados do recebimento</h2>
        <div className="kv-secoes">
          <div className="kv-secao">
            <h3 className="kv-secao-titulo">Carga</h3>
            <dl className="kv-grid">
              <div className="kv-item"><div className="kv-label">Data de carregamento</div><div className="kv-val">{fmtData(mov.dataCarregamento)}</div></div>
              <div className="kv-item"><div className="kv-label">Data de chegada</div><div className="kv-val">{fmtData(mov.dataMovimentacao)}</div></div>
              <div className="kv-item"><div className="kv-label">Origem</div><div className="kv-val">{normalizarLocal(mov.origem)}</div></div>
              {(mov.subTrecho || mov.kmInicial || mov.estacao) && (
                <div className="kv-item">
                  <div className="kv-label">Papel da carga</div>
                  <div className="kv-val">
                    {[mov.subTrecho && `Sub ${mov.subTrecho}`, mov.kmInicial && `km ${[mov.kmInicial, mov.kmFinal].filter(Boolean).join(' a ')}`, mov.estacao && [mov.estacao, nomesDoLocal(mov.estacao)].filter(Boolean).join(' · ')].filter(Boolean).join(' · ')}
                  </div>
                </div>
              )}
              <div className="kv-item"><div className="kv-label">Responsável no Pátio</div><div className="kv-val">{mov.responsavelPatio}</div></div>
            </dl>
            <NfsPainel movimentacaoId={mov.id} principal={mov.numeroDocumento} extras={mov.numerosDocumentoExtras} acaoCorrigirPrincipal={informarNumeroDocumentoRecebimentoAction} />
          </div>

          <div className="kv-secao">
            <h3 className="kv-secao-titulo">{mov.tipoTransporte === 'VAGAO' ? 'Vagão' : 'Caminhão'}</h3>
            <dl className="kv-grid">
              {mov.tipoTransporte === 'VAGAO' ? (
                <>
                  {cargasChecklist.length > 0 ? (
                    <div className="kv-item sm:col-span-2">
                      <div className="kv-label">Cargas ({cargasChecklist.length}) · {cargasChecklist.reduce((t, c) => t + c.vagoes.length, 0)} vagões</div>
                      <div className="kv-val">
                        <ul className="chk-cargas-lista">
                          {cargasChecklist.map((c) => (
                            <li key={c.numero}>
                              <span className="chk-cargas-num">{c.numero}ª</span>
                              <span className="chk-placas">{c.vagoes.map((p) => <span key={p} className="chk-placa">{p}</span>)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ) : (
                    <div className="kv-item"><div className="kv-label">{mov.origem?.includes(' / ') ? 'Vagões' : 'Vagão'}</div><div className="kv-val font-mono">{mov.origem?.replace(/^VAGÃO\s*/, '') || '—'}</div></div>
                  )}
                  {mov.checklistVagaoId && (
                    <div className="kv-item">
                      <div className="kv-label">Checklist</div>
                      <div className="kv-val">
                        {mov.cargaNumero ? `${mov.cargaNumero}ª carga · ` : ''}
                        <Link href={`/admin/vagoes/checklist/${mov.checklistVagaoId}`} className="underline underline-offset-2">Ver a folha do checklist</Link>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="kv-item"><div className="kv-label">Cavalo</div><div className="kv-val font-mono">{mov.placaCavalo ?? '—'}</div></div>
                  <div className="kv-item"><div className="kv-label">Carreta(s)</div><div className="kv-val font-mono">{[mov.placaCarreta, mov.placaCarreta2].filter(Boolean).join(' / ') || '—'}</div></div>
                </>
              )}
              {mov.tipoTransporte === 'OUTRO' && (
                <div className="kv-item"><div className="kv-label">Transporte</div><div className="kv-val">Outro</div></div>
              )}
              {portaria?.capacidadeCarga != null && (
                <div className="kv-item"><div className="kv-label">Capacidade de carga</div><div className="kv-val">{portaria.capacidadeCarga.toLocaleString('pt-BR')} t</div></div>
              )}
            </dl>
          </div>

          {portaria && (portaria.motoristaNome || portaria.motoristaTelefone) && (
            <div className="kv-secao">
              <h3 className="kv-secao-titulo">Motorista</h3>
              <dl className="kv-grid">
                <div className="kv-item"><div className="kv-label">Nome</div><div className="kv-val">{portaria.motoristaNome || '—'}</div></div>
                <div className="kv-item"><div className="kv-label">Telefone</div><div className="kv-val font-mono">{formatarTelefone(portaria.motoristaTelefone) || '—'}</div></div>
              </dl>
            </div>
          )}

          <div className="kv-secao">
            <h3 className="kv-secao-titulo">Passo a passo</h3>
            <ol className="passos">
              {passos.map((e) => (
                <li key={e.rotulo} className="passo">
                  <span className="passo-rotulo">{e.rotulo}</span>
                  <span className="passo-quando font-mono">{fmtDataHora(e.em)}</span>
                  {e.por && <span className="passo-por">{e.por}</span>}
                </li>
              ))}
            </ol>
          </div>

          {(portaria?.observacao || mov.observacao) && (
            <div className="kv-secao">
              <h3 className="kv-secao-titulo">Observações</h3>
              <dl className="kv-grid">
                {portaria?.observacao && (
                  <div className="kv-item"><div className="kv-label">Da Portaria</div><div className="kv-val whitespace-pre-wrap">{portaria.observacao}</div></div>
                )}
                {mov.observacao && (
                  <div className="kv-item"><div className="kv-label">Do Pátio</div><div className="kv-val whitespace-pre-wrap">{mov.observacao}</div></div>
                )}
              </dl>
            </div>
          )}
        </div>
        <EditarDadosRecebimentoPainel
          movimentacaoId={mov.id}
          inicial={{
            dataMovimentacao: mov.dataMovimentacao ? mov.dataMovimentacao.toISOString().slice(0, 10) : '',
            dataCarregamento: mov.dataCarregamento ? mov.dataCarregamento.toISOString().slice(0, 10) : '',
            origem: mov.origem ?? '',
            tipoTransporte: mov.tipoTransporte,
            placaCavalo: mov.placaCavalo ?? '',
            placaCarreta: mov.placaCarreta ?? '',
            placaCarreta2: mov.placaCarreta2 ?? '',
            responsavelPatio: mov.responsavelPatio ?? '',
            observacao: mov.observacao ?? '',
          }}
        />
      </section>

      {/* 2. Materiais recebidos */}
      <section className="card">
        <h2 className="card-title">Materiais recebidos</h2>
        <div className="space-y-2">
          {mov.grupos.map((g, i) => (
            <div key={g.id} className="grupo-card">
              <div className="grupo-header">
                <div className="grupo-header-left">
                  <span className="grupo-title">
                    Grupo {i + 1} — {g.perfil} — {g.tipoMaterial}
                    {g.cargaNumero ? <> — {g.cargaNumero}ª carga ({g.cargaVagoes})</> : null}
                  </span>
                  <span className="grupo-meta">
                    {g.tipoMaterial === 'NOVO' && g.fabricante && <>Fabricante: {g.fabricante} · </>}
                    {g.tipoMaterial === 'NOVO' && g.formaNovo && <>{g.formaNovo === 'TALA' ? 'Tala (com furos)' : 'Barra lisa'} · </>}
                    {g.tipoMaterial === 'REEMPREGO' && <>Classificação: {g.classificacao} · </>}
                    {pecasDoGrupo(g.medicoes)} {pecasDoGrupo(g.medicoes) === 1 ? 'barra' : 'barras'} · {fmtMetros(g.metrosTotal)} m
                  </span>
                </div>
                {g.tipoMaterial === 'SUCATA' && g.pesoInformado == null ? (
                  <span className="whitespace-nowrap text-right font-mono">
                    <span className="font-semibold text-ink">{fmtPeso(Number(g.pesoInformado ?? g.pesoCalculado ?? 0))} t</span>{' '}
                    <span className="text-xs text-warn">(estimado, a confirmar)</span>
                  </span>
                ) : (
                  <span className="whitespace-nowrap font-mono font-semibold text-ink">{fmtPeso(Number(g.pesoInformado ?? g.pesoCalculado ?? 0))} t</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Medições */}
      <section className="card">
        <div className="flex justify-between items-center mb-4">
          <h2 className="card-title !mb-0">Medições</h2>
          {mov.status === 'CONFERIDO' && (
            <EditarMedicoesPainel grupos={mov.grupos} movimentacaoId={mov.id} statusRecebimento={mov.status} />
          )}
        </div>
        <div className="space-y-3">
          {mov.grupos.map((g, i) => (
            <div key={g.id}>
              <p className="mb-1 text-sm font-medium text-ink-muted">
                Grupo {i + 1} — {g.perfil}{g.cargaNumero ? ` — ${g.cargaNumero}ª carga` : ''}
              </p>
              <div className="grupo-card">
                <div className="grupo-body !border-t-0 !pt-2">
                  {g.medicoes.map((m, k) => (
                    <LinhaMedicao
                      key={m.id}
                      movimentacaoId={mov.id}
                      medicaoId={m.id}
                      numero={k + 1}
                      quantidade={m.quantidade}
                      comprimento={Number(m.comprimento)}
                      metros={Number(m.metros)}
                      classificacaoSC={m.classificacaoSC}
                    />
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Metragem</p>
                    <p className="font-mono text-base font-semibold text-ink">{fmtMetros(g.metrosTotal)} m</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Peso</p>
                    <p className="font-mono text-base font-semibold text-ink">
                      {fmtPeso(Number(g.pesoInformado ?? g.pesoCalculado ?? 0))} t
                      {g.tipoMaterial === 'SUCATA' && g.pesoInformado == null && <span className="ml-2 text-xs font-normal text-warn">estimado, a confirmar</span>}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Resumo de peso */}
      <section className="card">
        <h2 className="card-title">Resumo de peso</h2>
        {resumo.pendente ? (
          <div>
            <p className="stat-label">PESO ATÉ AGORA</p>
            <p className="stat-value">{fmtPeso(resumo.pesoNovoReemprego)} <span className="text-base">t</span></p>
            <p className="stat-unit">NOVO + REEMPREGO</p>
            <div className="mt-2 rounded px-3 py-2 text-sm" style={{ background: 'var(--warn-bg)', color: 'var(--warn)' }}>
              SUCATA — peso estimado <b>{fmtPeso(resumo.pesoSucataEstimado)} t</b> (a confirmar)
            </div>
          </div>
        ) : (
          <div>
            <p className="stat-label">PESO TOTAL</p>
            <dl className="kv-grid mt-1">
              <div className="kv-item"><div className="kv-label">NOVO</div><div className="kv-val">{fmtPeso(resumo.pesoNovo)} t</div></div>
              <div className="kv-item"><div className="kv-label">REEMPREGO</div><div className="kv-val">{fmtPeso(resumo.pesoReemprego)} t</div></div>
              {resumo.temSucata && (
                <div className="kv-item"><div className="kv-label">SUCATA</div><div className="kv-val">{fmtPeso(resumo.pesoSucataReal ?? 0)} t</div></div>
              )}
            </dl>
            <p className="stat-value mt-2">TOTAL: {fmtPeso(resumo.pesoTotal ?? 0)} t</p>
          </div>
        )}
      </section>

      {/* Totais do recebimento (barras / metros / peso) */}
      <section className="card">
        <h2 className="card-title">Totais do recebimento</h2>
        <div className="totais-grid">
          <div className="stat-tile">
            <p className="stat-label">Barras</p>
            <p className="stat-value">{mov.grupos.reduce((acc, g) => acc + pecasDoGrupo(g.medicoes), 0)}</p>
          </div>
          <div className="stat-tile">
            <p className="stat-label">Metros</p>
            <p className="stat-value">{fmtMetros(mov.grupos.reduce((acc, g) => acc + Number(g.metrosTotal), 0))} m</p>
          </div>
          <div className="stat-tile">
            <p className="stat-label">Peso{resumo.pendente ? ' (até agora)' : ' total'}</p>
            <p className="stat-value accent">
              {fmtPeso(resumo.pendente ? resumo.pesoNovoReemprego + resumo.pesoSucataEstimado : resumo.pesoTotal ?? 0)} t
            </p>
            {resumo.pendente && <p className="stat-unit text-warn">(inclui estimativa de sucata, a confirmar)</p>}
          </div>
        </div>
      </section>

      {/* 6. Conferência */}
      <ConferenciaPainel
        movimentacaoId={mov.id}
        status={mov.status as 'PENDENTE_CONFERENCIA' | 'CONFERIDO'}
        temSucata={resumo.temSucata}
        pesoSucataReal={resumo.pesoSucataReal}
        pesoSucataEstimado={resumo.pesoSucataEstimado}
        exigeEquipe={exigeEquipeGeracao(mov.tipo, mov.grupos)}
        equipeGeracao={mov.equipeGeracao}
      />

      <ConverterTipoPainel movimentacaoId={mov.id} tipoAtual={mov.tipo as 'RECEBIMENTO' | 'REMETIDO'} />

      {/* 7. Histórico */}
      <section className="card">
        <h2 className="card-title">Histórico</h2>
        <HistoricoMovimentacao historico={mov.historico} />
      </section>
    </main>
  );
}

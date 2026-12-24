import { requireAdmin } from '@/lib/services/requireAdmin';
import { Fragment } from 'react';
import {
  estaleiroDoPeriodo,
  geracaoDoPeriodo,
  trilheirosDoPeriodo,
  LIDERES,
  nomesDasEquipes,
  COMPOSICOES,
  CAMINHOES_ATIVOS,
  TRILHEIROS,
} from '@/lib/services/usina';
import { PERFIS_ESCOLHA } from '@/lib/validation/recebimento';
import { GeracaoSemana } from '@/components/usina/GeracaoSemana';
import { BotaoApagarRegistro } from '@/components/usina/BotaoApagarRegistro';
import { trilhosInfraDoAno } from '@/lib/services/trilhoInfra';
import { IconeImprimir, IconeEnviar } from '@/components/icones/Icones';
import { CabecalhoSemana } from '@/components/usina/CabecalhoSemana';
import { br, somarDiasPagina } from '@/lib/usina/formatoData';

const SETORES: [string, string][] = [['estaleiro', 'Estaleiro'], ['geracao', 'Geração'], ['composicoes', 'Recolhimento serra'], ['caminhao', 'Caminhão de solda'], ['trilheiros', 'Trilheiros']];
/** Nomes curtos para a faixa de setores no celular (os cinco numa linha). */
const SETORES_CURTO: Record<string, string> = { composicoes: 'Serra', caminhao: 'Caminhão' };
import { SetoresNav } from '@/components/usina/SetoresNav';
import { NavegacaoSemana } from '@/components/usina/NavegacaoSemana';
import { FocoDia } from '@/components/usina/FocoDia';
import { fmtMetros, fmtPeso } from '@/lib/format';
import { ehIsoValido, faixaSemanaSegSex, intervaloDoPeriodo, type Periodo } from '@/lib/usina/periodo';
import { FormularioUsina } from '@/components/usina/FormularioUsina';
import { CampoObservacaoPadrao } from '@/components/usina/CampoObservacaoPadrao';
import { GirosDoBo } from '@/components/usina/GirosDoBo';
import { girosDoRelatorio } from '@/lib/services/relatorioTrilheiros';
import { observacoesDoPeriodo } from '@/lib/services/observacaoSetor';
import { ObservacoesDoSetor } from '@/components/usina/ObservacoesDoSetor';
import { estaleiroDiasDaSemana, composicoesDaSemana, caminhoesDaSemana, geracaoDaSemana, trilheirosDaSemana, painelTrilheiros } from '@/lib/services/usina';
import { carregarFarol, listarAmostras } from '@/lib/services/farolAmostras';
import { FarolAmostras } from '@/components/producao/FarolAmostras';
import { AmostrasLaboratorio } from '@/components/usina/AmostrasLaboratorio';
import { PainelTrilheiros } from '@/components/usina/PainelTrilheiros';
import { PendenciasUsina } from '@/components/usina/PendenciasUsina';
import { CartaoLancamento } from '@/components/usina/CartaoLancamento';
import { FrasesProvider } from '@/components/usina/FraseRelatorio';
import { TravaDeData } from '@/components/usina/TravaDeData';
import { frasesAprendidas } from '@/lib/services/aprendizado';
import { ensinarFraseAction } from './actions';
import { causaDoDia } from '@/lib/services/relatorioEstaleiro';
import { lancamentoDoDia } from '@/lib/services/lancamentoDia';
import { cadastros } from '@/lib/services/configuracao';
import { CampoEstacao } from '@/components/ui/CampoEstacao';
import {
  salvarManutencaoAction,
  salvarTrilheirosSemanaAction,
  salvarTrilheiroDoDiaAction,
  salvarCaminhaoDoDiaAction,
  salvarSerraDoDiaAction,
  salvarEstaleiroDoDiaAction,
  salvarManutencaoTrilheiroAction,
  salvarEstaleiroSemanaAction,
  lancarTrilhoInfraAction,
  apagarTrilhoInfraAction,
  salvarSerraSemanaAction,
  salvarCaminhoesSemanaAction,
  salvarGeracaoSemanaAction,
  salvarNomesEquipesAction,
  apagarManutencaoTrilheiroAction,
} from './actions';

export const dynamic = 'force-dynamic';


function hojeIso(): string {
  return new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10); // horário de Brasília
}

// A usina é lançada e relatada por semana (segunda a domingo): o período é sempre semana.
function periodoValido(_v: string | undefined): Periodo {
  return 'semana';
}

function Cartao({ rotulo, valor }: { rotulo: string; valor: string | number }) {
  return (
    <div className="card">
      <p className="kv-label">{rotulo}</p>
      <p className="text-2xl font-semibold">{valor}</p>
    </div>
  );
}

const NOME_DIA = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const NOME_DIA_DOMINGO_PRIMEIRO = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

type StatusDia = 'feito' | 'parcial' | '';

/** Dia que está sendo lançado: setas para o dia anterior e o próximo e a semana com o que já foi lançado. */
function DiaUsina({ setor, data, semana, hoje }: { setor: string; data: string; semana: { data: string; status: StatusDia }[]; hoje: string }) {
  const href = (d: string) => `/admin/usina?setor=${setor}&data=${d}`;
  const nome = NOME_DIA_DOMINGO_PRIMEIRO[new Date(`${data}T12:00:00Z`).getUTCDay()];
  const ontem = somarDiasPagina(hoje, -1);
  const pendentes = semana.filter((d) => d.data < data && d.status !== 'feito').length;
  return (
    <div className="card space-y-3">
      <div className="lan-dia">
        <div className="lan-dia-atual">
          <small>{data === ontem ? 'Lançando ontem' : data === hoje ? 'Lançando hoje' : 'Lançando'}</small>
          {nome}, {br(data)}
        </div>
        <div className="lan-dia-nav">
          <a className="btn btn-ghost h-11" href={href(somarDiasPagina(data, -1))} aria-label="Dia anterior">‹ Anterior</a>
          {data !== ontem && <a className="btn btn-secondary h-11" href={href(ontem)}>Ontem</a>}
          <a className="btn btn-ghost h-11" href={href(somarDiasPagina(data, 1))} aria-label="Próximo dia">Próximo ›</a>
        </div>
      </div>
      <nav className="lan-semana" aria-label="Dias da semana">
        {semana.map((d, i) => (
          <a key={d.data} href={href(d.data)} className={`${d.data === data ? 'atual' : ''} ${d.status}`} aria-current={d.data === data ? 'date' : undefined}>
            {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'][i]}
            <b>{d.data.slice(8, 10)}</b>
            <span className="ponto" aria-hidden="true" />
            <span className="sr-only">{d.status === 'feito' ? 'lançado' : d.status === 'parcial' ? 'lançado em parte' : 'não lançado'}</span>
          </a>
        ))}
      </nav>
      {pendentes > 0 && (
        <p className="text-sm text-ink-muted">
          {pendentes === 1 ? 'Um dia antes deste ainda não foi lançado por completo' : `${pendentes} dias antes deste ainda não foram lançados por completo`} (ponto cinza ou amarelo).
        </p>
      )}
    </div>
  );
}
export default async function UsinaPage({ searchParams }: { searchParams: Promise<{ periodo?: string; data?: string; setor?: string; lider?: string }> }) {
  await requireAdmin(); // a trava do layout não cobre pedidos só do miolo da página
  const params = await searchParams;
  // Um setor por vez: o da aba escolhida (Estaleiro quando não vem nenhum).
  const setor = SETORES.some(([id]) => id === params.setor) ? (params.setor as string) : 'estaleiro';
  const periodo = periodoValido(params.periodo);
  // Os lançamentos (e o relatório) são sempre do dia anterior: a tela abre nele.
  const data = ehIsoValido(params.data) ? params.data : somarDiasPagina(hojeIso(), -1);


  const faixaTela = intervaloDoPeriodo(periodo, data);
  const cad = await cadastros();
  const ROTULO_CAMINHAO: Record<string, string> = Object.fromEntries(cad.caminhoes.map((c) => [c.codigo, c.apelido]));
  const CAMINHOES_NA_TELA = CAMINHOES_ATIVOS.filter((c) => cad.caminhoes.find((x) => x.codigo === c)?.ativo !== false);
  const [farol, amostras] = setor === 'estaleiro' ? await Promise.all([carregarFarol(hojeIso()), listarAmostras()]) : [null, []];
  const [est, ger, tril, girosAno] = await Promise.all([
    estaleiroDoPeriodo(periodo, data),
    geracaoDoPeriodo(periodo, data),
    trilheirosDoPeriodo(periodo, data),
    setor === 'trilheiros'
      ? girosDoRelatorio({ ano: Number(faixaTela.fim.slice(0, 4)), mes: null, inicio: `${faixaTela.fim.slice(0, 4)}-01-01`, fim: faixaTela.fim })
      : Promise.resolve([]),
  ]);
  // Giros do período na tela e, do ano, os que ainda não têm os perfis lançados (para não ficarem esquecidos).
  const girosTela = girosAno.filter((g) => (g.boEm >= faixaTela.inicio && g.boEm <= faixaTela.fim) || g.cargas.length === 0).reverse();
  // Consultas independentes rodam juntas: em banco remoto, uma a uma a página demora e pode estourar.
  const [diasSemana, serraSemana, caminhoesSemana, geracaoSemana, nomesEquipes, trilheirosSemana, observacoesSemana, painel] = await Promise.all([
    estaleiroDiasDaSemana(est.semana),
    composicoesDaSemana(est.semana),
    caminhoesDaSemana(est.semana),
    geracaoDaSemana(est.semana),
    nomesDasEquipes(),
    trilheirosDaSemana(est.semana),
    observacoesDoPeriodo(est.semana, somarDiasPagina(est.semana, 6)),
    setor === 'trilheiros' ? painelTrilheiros(data) : Promise.resolve([]),
  ]);
  // A causa é um complemento: se ela falhar, o lançamento do dia continua funcionando.
  const [doDia, causaEstaleiro] = await Promise.all([
    lancamentoDoDia(data),
    setor === 'estaleiro' ? causaDoDia(data).catch((e) => { console.error('Causa do estaleiro indisponível:', e); return undefined; }) : undefined,
  ]);
  // Situação de cada dia da semana no setor da aba: tudo lançado, parte ou nada.
  const situacao = (feitos: number, total: number): StatusDia => (feitos === 0 ? '' : feitos >= total ? 'feito' : 'parcial');
  const temValor = (o: Record<string, unknown>) => Object.values(o).some((v) => v !== null && v !== '' && !(Array.isArray(v) && v.length === 0));
  const statusSemana = diasSemana.map((d, i) => {
    let st: StatusDia = '';
    if (setor === 'estaleiro') st = situacao(d.soldas != null || d.cortes != null || !!observacoesSemana[`${d.data}|estaleiro`] ? 1 : 0, 1);
    if (setor === 'composicoes') st = situacao(COMPOSICOES.filter((a) => temValor(serraSemana[i].ativos[a])).length, COMPOSICOES.length);
    if (setor === 'caminhao') st = situacao(CAMINHOES_NA_TELA.filter((c) => temValor(caminhoesSemana[i].caminhoes[c])).length, CAMINHOES_NA_TELA.length);
    if (setor === 'geracao') {
      const ls = geracaoSemana[i].lideres as Record<string, { local: string | null; corteM: number | null; observacao: string | null; carretas: unknown[] }>;
      st = situacao(LIDERES.filter((l) => { const x = ls[l.valor]; return !!(x?.local || x?.corteM != null || x?.observacao || x?.carretas.length); }).length, LIDERES.length);
    }
    if (setor === 'trilheiros') st = situacao(TRILHEIROS.filter((t) => trilheirosSemana[i].trilheiros[t].observacao || trilheirosSemana[i].trilheiros[t].noDia != null).length, TRILHEIROS.length);
    return { data: d.data, status: st };
  });
  const infraDoAno = setor === 'composicoes' ? await trilhosInfraDoAno(data) : [];
  const barrasInfraAno = infraDoAno.reduce((t, i) => t + i.barras, 0);
  const geracaoDoDia = geracaoSemana.find((d) => d.data === data);
  const [fEst, fGer, fSerra, fCam, fTril] = await Promise.all((['estaleiro', 'geracao', 'serra', 'caminhao', 'trilheiros'] as const).map((x) => frasesAprendidas(x)));
  const ontemIso = somarDiasPagina(hojeIso(), -1);
  const diaAntigoPreenchido = data < ontemIso && !!statusSemana.find((d) => d.data === data)?.status;
  // Padrão das observações: uma por item em cada dia (W61/W62, cada caminhão, cada líder, cada trilheiro).
  // Só o Estaleiro, que não tem itens, usa a observação do dia do setor. Texto antigo de setor continua visível até ser passado para o item.
  const temObservacaoAntiga = (chave: string) => Object.entries(observacoesSemana).some(([k, v]) => k.endsWith(`|${chave}`) && v.trim() !== '');
  // O ciclo da semana (chegada, B.O., partida, local, carregado) é o do fim da semana: se o trilheiro chegou no meio
  // dela, o formulário já mostra o giro novo; os dias antes da chegada continuam gravados no giro anterior.
  const fimDaSemana = (t: (typeof TRILHEIROS)[number]) => trilheirosSemana[trilheirosSemana.length - 1].trilheiros[t];
  const chegadaSemana = Object.fromEntries(TRILHEIROS.map((t) => [t, fimDaSemana(t).chegadaUsinaEm ?? '']));
  const boSemana = Object.fromEntries(TRILHEIROS.map((t) => [t, fimDaSemana(t).boEm ?? '']));
  const partidaSemana = Object.fromEntries(TRILHEIROS.map((t) => [t, fimDaSemana(t).partidaEm ?? '']));
  const localSemana = Object.fromEntries(TRILHEIROS.map((t) => [t, fimDaSemana(t).local ?? '']));
  const carregadoSemana = Object.fromEntries(TRILHEIROS.map((t) => [t, fimDaSemana(t).total ?? '']));
  const diasObservacao = Array.from({ length: 7 }, (_, i) => {
    const data = somarDiasPagina(est.semana, i);
    return { data, rotulo: `${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'][i]} ${br(data)}` };
  });
  const totalSemana = diasSemana.reduce((t, d) => ({ soldas: t.soldas + (d.soldas ?? 0), cortes: t.cortes + (d.cortes ?? 0) }), { soldas: 0, cortes: 0 });

  return (
    <main className="mx-auto w-full max-w-7xl space-y-8">
      <header className="page-header">
        <div>
          <h1 className="page-title">Relatório da usina</h1>
          <p className="text-sm text-ink-muted">Números da semana, de segunda a domingo. Escolha qualquer dia da semana.</p>
        </div>
        <div className="usina-acoes">
          <a className="btn btn-primary h-11" href="/admin/usina/importar">
            <IconeEnviar size={16} /> Importar
          </a>
          <a className="btn btn-ghost h-11" href={`/admin/usina/relatorio-gerencial?data=${data}`}>Relatório gerencial</a>
          <details className="usina-imprimir">
            <summary className="btn btn-secondary h-11 cursor-pointer list-none">
              <IconeImprimir size={16} /> Imprimir
            </summary>
            <div className="usina-imprimir-menu">
              {SETORES.map(([valor, rotulo]) => (
                <a key={valor} href={`/admin/usina/imprimir?data=${data}&setor=${valor}`}>{rotulo}</a>
              ))}
              <a className="font-semibold" href={`/admin/usina/relatorio-gerencial?data=${data}`}>Relatório gerencial</a>
              <a className="font-semibold" href={`/admin/producao?data=${data}`}>Produção do dia</a>
            </div>
          </details>
        </div>
      </header>

      <SetoresNav setores={SETORES.map(([id, rotulo]) => ({ id, rotulo, curto: SETORES_CURTO[id] ?? rotulo }))} ativo={setor} data={data} />

      <PendenciasUsina hoje={hojeIso()} />

      <NavegacaoSemana
        data={data}
        setor={setor}
        faixa={faixaSemanaSegSex(data)}
        anterior={somarDiasPagina(est.semana, -7)}
        proxima={somarDiasPagina(est.semana, 7)}
        hoje={hojeIso()}
      />

      <DiaUsina setor={setor} data={data} semana={statusSemana} hoje={hojeIso()} />

      <FrasesProvider iniciais={{ estaleiro: fEst, geracao: fGer, serra: fSerra, caminhao: fCam, trilheiros: fTril }} ensinarAcao={ensinarFraseAction}>
      <TravaDeData ativa={diaAntigoPreenchido} dia={br(data)} ontem={br(ontemIso)} hrefOntem={`/admin/usina?setor=${setor}&data=${ontemIso}`}>
      <FocoDia dias={diasSemana.map((d, i) => ({ data: d.data, nome: NOME_DIA[i].slice(0, 3), numero: d.data.slice(8) }))} inicial={data} hoje={hojeIso()} mostrarBarra={false}>
      <div className="space-y-8">
      {/* ── Estaleiro de solda ─────────────────────────────────────── */}
      {setor === 'estaleiro' && (
      <section className="space-y-4" aria-labelledby="estaleiro">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="estaleiro" className="section-title scroll-mt-24">Estaleiro de solda</h2>
          <a href={`/admin/relatorios/dashboard-usina?ate=${data}`} className="btn btn-secondary h-11">Dashboard do e-mail</a>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Cartao rotulo="Soldas" valor={est.totais.soldas} />
          <Cartao rotulo="Cortes" valor={est.totais.cortes} />
          <Cartao rotulo="Tampões carregados (m)" valor={fmtMetros(est.carreta.tampoesM)} />
          <Cartao rotulo="Trilho novo (m)" valor={fmtMetros(est.carreta.trilhoNovoM)} />
          <Cartao rotulo="Sucata saída (t)" valor={fmtPeso(est.carreta.sucataT)} />
        </div>

        <div className="lan-grade">
          <CartaoLancamento
            titulo="Estaleiro de solda"
            ocultos={{ data }}
            campos={[
              { nome: 'soldas', rotulo: 'Soldas (und)', tipo: 'inteiro', valor: doDia.estaleiro.hoje.soldas, ontem: doDia.estaleiro.ontem.soldas, producao: true, naoRepetir: true },
              { nome: 'cortes', rotulo: 'Cortes (und)', tipo: 'inteiro', valor: doDia.estaleiro.hoje.cortes, ontem: doDia.estaleiro.ontem.cortes, producao: true, naoRepetir: true },
            ]}
            observacao={{ setor: 'estaleiro', valor: doDia.estaleiro.hoje.observacao, ontem: doDia.estaleiro.ontem.observacao }}
            situacoes={[{ rotulo: 'Produção normal', observacao: 'Produção normal' }, { rotulo: 'Folga', observacao: 'Folga', semProducao: true }, { rotulo: 'Manutenção', observacao: 'Parada para manutenção programada', semProducao: true }]}
            totais={[{ rotulo: 'Soldas no mês', valor: String(doDia.estaleiro.mes.soldas) }, { rotulo: 'Cortes no mês', valor: String(doDia.estaleiro.mes.cortes) }]}
            causa={causaEstaleiro}
            lancado={doDia.estaleiro.lancado}
            acao={salvarEstaleiroDoDiaAction}
          />
        </div>

        {farol && (
          <div className="card space-y-5">
            <FarolAmostras farol={farol} hoje={hojeIso()} perfilPadrao="" opcoesPerfil={[]} somenteLeitura />
            <AmostrasLaboratorio amostras={amostras} hoje={hojeIso()} />
          </div>
        )}

        <details className="card lan-semana-tabela">
          <summary>Ver a semana em tabela</summary>
          <div className="space-y-3 pt-2">
          <CabecalhoSemana semana={est.semana} ajuda="Lance cada dia e salve tudo de uma vez." />
          <FormularioUsina acao={salvarEstaleiroSemanaAction} rotuloBotao="Salvar a semana">
            <input type="hidden" name="semana" value={est.semana} />
            <div className="tbl-wrap">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-ink-muted">
                    <th className="py-2">Dia</th>
                    <th className="py-2 text-right">Soldas (UND)</th>
                    <th className="py-2 text-right">Cortes (UND)</th>
                  </tr>
                </thead>
                <tbody>
                  {diasSemana.map((d) => (
                    <tr key={d.data} className="border-t border-line" data-dia={d.data}>
                      <td className="py-2 font-medium">{NOME_DIA[diasSemana.indexOf(d)]} {br(d.data)}</td>
                      <td className="py-2 text-right">
                        <input name={`soldas_${d.data}`} inputMode="numeric" defaultValue={d.soldas ?? ''} className="h-11 w-28 text-right" aria-label={`Soldas ${br(d.data)}`} />
                      </td>
                      <td className="py-2 text-right">
                        <input name={`cortes_${d.data}`} inputMode="numeric" defaultValue={d.cortes ?? ''} className="h-11 w-28 text-right" aria-label={`Cortes ${br(d.data)}`} />
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-line font-semibold">
                    <td className="py-2">Total da semana</td>
                    <td className="py-2 text-right font-mono">{totalSemana.soldas}</td>
                    <td className="py-2 text-right font-mono">{totalSemana.cortes}</td>
                  </tr>
                </tbody>
              </table>
            </div>
                      <ObservacoesDoSetor setor="estaleiro" dias={diasObservacao} obs={observacoesSemana} />
          </FormularioUsina>
          </div>
        </details>

        <div className="card space-y-3">
          <p className="font-semibold">Manutenção da semana</p>
          <p className="text-sm text-ink-muted">Padrão: sexta-feira. Troque a data se a manutenção for em outro dia.</p>
          <FormularioUsina acao={salvarManutencaoAction}>
            <input type="hidden" name="semana" value={est.semana} />
            <div className="field max-w-xs">
              <label htmlFor="diaManutencao">Dia da manutenção</label>
              <input id="diaManutencao" name="diaManutencao" type="date" defaultValue={est.manutencaoDia} className="h-11" />
            </div>
          </FormularioUsina>
        </div>

      </section>

      )}

      {/* ── Geração de trilho ──────────────────────────────────────── */}
      {setor === 'geracao' && (
      <section className="space-y-4" aria-labelledby="geracao">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="geracao" className="section-title">Geração de trilho</h2>
          <a href="/admin/relatorios/geracao/venda-direta" className="btn btn-secondary h-11">Venda direta</a>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {ger.porLider.map((l) => (
            <div className="card space-y-2" key={l.valor}>
              <p className="font-semibold">{l.rotulo}</p>
              <p className="text-sm">Corte: {fmtMetros(l.periodo.corteM)} m · Carregamento: {fmtMetros(l.periodo.carregamentoM)} m</p>
              <p className="text-sm">Barras: {l.periodo.quantidade} · Deixadas na via: {fmtMetros(l.periodo.deixadaViaM)} m</p>
              <p className="text-xs text-ink-muted">
                Mês: {fmtMetros(l.mes.totalM)} m de {fmtMetros(l.mes.metaM)} m da meta, somando carregado e deixado
              </p>
              <div className="meta-mes-barra" role="progressbar" aria-label={`${l.rotulo}: meta do mês`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(100, (l.mes.totalM / Math.max(1, l.mes.metaM)) * 100))}>
                <span className={l.mes.metaAlcancada ? 'meta-mes-ok' : ''} style={{ width: `${Math.min(100, (l.mes.totalM / Math.max(1, l.mes.metaM)) * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
        <div className="card space-y-3">
          <p className="text-sm font-semibold">Quem está em cada equipe</p>
          <p className="text-xs text-ink-muted">A equipe fica a mesma. Se alguém sair, troque só o nome aqui.</p>
          <FormularioUsina acao={salvarNomesEquipesAction} rotuloBotao="Salvar nomes">
            <div className="grid gap-3 sm:grid-cols-3">
              {LIDERES.map((l) => (
                <label key={l.valor} className="space-y-1 text-sm">
                  <span className="text-ink-muted">{l.rotulo}</span>
                  <input name={`nome_${l.valor}`} defaultValue={nomesEquipes[l.valor]} maxLength={60} placeholder="Nome" className="h-11 w-full" />
                </label>
              ))}
            </div>
          </FormularioUsina>
        </div>
        <div className="lan-grade">
          {LIDERES.map((l) => {
            const x = geracaoDoDia?.lideres[l.valor] as { local: string | null; corteM: number | null; observacao: string | null; carretas: unknown[]; carregamentoM: number; quantidade: number } | undefined;
            const lancado = !!(x && (x.local || x.corteM != null || x.observacao || x.carretas.length));
            const ativa = (params.lider ?? LIDERES[0].valor) === l.valor;
            return (
              <div key={l.valor} className={`lan-cartao${ativa ? ' sujo' : ''}`} style={ativa ? { borderColor: 'var(--primary)' } : undefined}>
                <div className="lan-topo">
                  <div>
                    <p className="lan-titulo">{l.rotulo}</p>
                    {nomesEquipes[l.valor] && <p className="lan-detalhe">{nomesEquipes[l.valor]}</p>}
                  </div>
                  <span className={`lan-status${lancado ? ' ok' : ''}`}>{lancado ? 'Lançado' : 'Não lançado'}</span>
                </div>
                <p className="lan-totais">
                  <span>Local: <b>{x?.local || '—'}</b></span>
                  <span>Carretas: <b>{x?.carretas.length ?? 0}</b></span>
                  <span>Barras: <b>{x?.quantidade ?? 0}</b></span>
                  <span>Carregado: <b>{fmtMetros(x?.carregamentoM ?? 0)} m</b></span>
                </p>
                {x?.observacao && <p className="lan-detalhe">{x.observacao}</p>}
                <div className="lan-acoes">
                  <a className={`btn h-11 ${ativa ? 'btn-primary' : 'btn-secondary'}`} href={`/admin/usina?setor=geracao&data=${data}&lider=${l.valor}#editor-geracao`}>
                    {ativa ? 'Editando abaixo' : lancado ? 'Editar' : 'Lançar'}
                  </a>
                </div>
              </div>
            );
          })}
        </div>
        <div className="card space-y-3" id="editor-geracao">
          <CabecalhoSemana semana={est.semana} ajuda="Escolha a equipe e o dia, lance as carretas com os perfis e salve." />
          <FormularioUsina acao={salvarGeracaoSemanaAction} rotuloBotao="Salvar a semana">
            <input type="hidden" name="semana" value={est.semana} />
            <GeracaoSemana
              dias={geracaoSemana.map((d, i) => ({ data: d.data, rotulo: `${NOME_DIA[i]} ${br(d.data)}`, lideres: d.lideres }))}
              lideres={LIDERES.map((l) => ({ ...l, rotulo: nomesEquipes[l.valor] ? `${l.rotulo} · ${nomesEquipes[l.valor]}` : l.rotulo }))}
              opcoesPerfis={PERFIS_ESCOLHA}
              diaInicial={data}
              liderInicial={params.lider}
            />
          </FormularioUsina>
        </div>
      </section>

      )}

      {/* ── Recolhimento serra ─────────────────────────────────────── */}
      {setor === 'composicoes' && (
      <section className="space-y-4" aria-labelledby="composicoes">
        <h2 id="composicoes" className="section-title scroll-mt-24">Recolhimento serra</h2>
        <div className="lan-grade">
          {doDia.serra.map((w) => (
            <CartaoLancamento
              key={`${w.ativo}|${data}`}
              titulo={w.ativo}
              ocultos={{ data, item: w.ativo }}
              campos={[
                { nome: 'barras', rotulo: 'Barras', tipo: 'inteiro', valor: w.hoje.barras, ontem: w.ontem.barras, producao: true, naoRepetir: true },
                { nome: 'jacares', rotulo: 'Jacarés', tipo: 'inteiro', valor: w.hoje.jacares, ontem: w.ontem.jacares, producao: true, naoRepetir: true },
              ]}
              observacao={{ setor: 'recolhimento', valor: w.hoje.observacao, ontem: w.ontem.observacao }}
              situacoes={[{ rotulo: 'Recolhimento', observacao: 'Recolhimento realizado' }, { rotulo: 'Sem recolhimento', observacao: 'Sem recolhimento', semProducao: true }, { rotulo: 'Folga', observacao: 'Folga', semProducao: true }, { rotulo: 'Deslocamento', observacao: 'Deslocamento', semProducao: true }]}
              totais={[{ rotulo: 'Barras no mês', valor: String(w.mes.barras) }]}
              lancado={w.lancado}
              acao={salvarSerraDoDiaAction}
            />
          ))}
        </div>
        <div className="card space-y-3" aria-labelledby="trilho-infra" style={{ borderTop: '3px solid #2563eb' }}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="trilho-infra" className="text-base font-semibold" style={{ color: '#3b82f6' }}>Trilho infra</h3>
            <p className="text-sm text-ink-muted">{barrasInfraAno.toLocaleString('pt-BR')} barras no ano</p>
          </div>
          <p className="text-sm text-ink-muted">Trilho que a via pediu para deixar na serra. Conta na meta de recolhimento e não entra nas barras da W61 e W62. O que as equipes da geração deixam na via é marcado como infra na própria linha da geração; lance aqui só o que não passou por ela.</p>
          <FormularioUsina acao={lancarTrilhoInfraAction} rotuloBotao="Lançar trilho infra">
            <div className="grid gap-3 sm:grid-cols-5">
              <label className="flex flex-col gap-1"><span className="field-label">Data</span><input type="date" name="data" defaultValue={data} key={data} className="h-11" required /></label>
              <label className="flex flex-col gap-1"><span className="field-label">Composição</span><select name="ativo" className="h-11" defaultValue=""><option value="">Não informada</option>{COMPOSICOES.map((a) => <option key={a} value={a}>{a}</option>)}</select></label>
              <label className="flex flex-col gap-1"><span className="field-label">Local ou km</span><input name="trecho" maxLength={60} className="h-11" placeholder="070+600" /></label>
              <label className="flex flex-col gap-1"><span className="field-label">Barras</span><input name="barras" inputMode="numeric" className="h-11" required /></label>
              <label className="flex flex-col gap-1"><span className="field-label">Metros</span><input name="metros" inputMode="decimal" className="h-11" placeholder="Opcional" /></label>
            </div>
            <label className="flex flex-col gap-1"><span className="field-label">Observação</span><input name="observacao" maxLength={300} className="h-11" placeholder="Muro de contenção" /></label>
          </FormularioUsina>
          {infraDoAno.length > 0 && (
            <ul className="divide-y divide-line">
              {infraDoAno.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span>
                    <strong>{br(i.data)}</strong>{i.ativo ? ` · ${i.ativo}` : ''} · {i.barras} barras{i.metros ? ` · ${i.metros.toLocaleString('pt-BR')} m` : ''}{i.trecho ? ` · ${i.trecho}` : ''}
                    {i.observacao && <span className="block text-ink-muted">{i.observacao}</span>}
                  </span>
                  <BotaoApagarRegistro acao={apagarTrilhoInfraAction} campos={{ id: i.id }} />
                </li>
              ))}
            </ul>
          )}
        </div>
        <details className="card lan-semana-tabela">
          <summary>Ver a semana em tabela</summary>
          <div className="space-y-3 pt-2">
          <CabecalhoSemana semana={est.semana} ajuda="Lance cada dia e salve tudo de uma vez." />
          <FormularioUsina acao={salvarSerraSemanaAction} rotuloBotao="Salvar a semana">
            <input type="hidden" name="semana" value={est.semana} />
            <div className="tbl-wrap">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-ink-muted">
                    <th className="py-2">Dia</th>
                    <th className="py-2 text-right">W61 barras</th>
                    <th className="py-2 text-right">W61 jacarés</th>
                    <th className="py-2">Observação W61</th>
                    <th className="py-2 text-right">W62 barras</th>
                    <th className="py-2 text-right">W62 jacarés</th>
                    <th className="py-2">Observação W62</th>
                  </tr>
                </thead>
                <tbody>
                  {serraSemana.map((d, i) => (
                    <tr key={d.data} className="border-t border-line" data-dia={d.data}>
                      <td className="py-2 font-medium">{NOME_DIA[i]} {br(d.data)}</td>
                      {COMPOSICOES.map((a) => (
                        <Fragment key={a}>
                          <td className="py-2 text-right">
                            <input name={`barras_${a}_${d.data}`} inputMode="numeric" defaultValue={d.ativos[a].barras ?? ''} className="h-11 w-24 text-right" aria-label={`Barras ${a} ${br(d.data)}`} />
                          </td>
                          <td className="py-2 text-right">
                            <input name={`jacares_${a}_${d.data}`} inputMode="numeric" defaultValue={d.ativos[a].jacares ?? ''} className="h-11 w-24 text-right" aria-label={`Jacarés ${a} ${br(d.data)}`} />
                          </td>
                          <td className="py-2">
                            <CampoObservacaoPadrao setor="recolhimento" name={`obs_${a}_${d.data}`} valorInicial={d.ativos[a].observacao} rotulo={`Observação ${a} ${br(d.data)}`} />
                          </td>
                        </Fragment>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
                      {temObservacaoAntiga('serra') && <ObservacoesDoSetor setor="serra" dias={diasObservacao} obs={observacoesSemana} antigas />}
          </FormularioUsina>
          </div>
        </details>
      </section>

      )}

      {/* ── Caminhão de solda ──────────────────────────────────────── */}
      {setor === 'caminhao' && (
      <section className="space-y-4" aria-labelledby="caminhao">
        <h2 id="caminhao" className="section-title scroll-mt-24">Caminhão de solda</h2>
        <div className="lan-grade">
          {doDia.caminhoes.filter((c) => (CAMINHOES_NA_TELA as readonly string[]).includes(c.caminhao)).map((c) => (
            <CartaoLancamento
              key={`${c.caminhao}|${data}`}
              titulo={ROTULO_CAMINHAO[c.caminhao] ?? c.caminhao}
              ocultos={{ data, item: c.caminhao }}
              campos={[
                { nome: 'producao', rotulo: 'Soldas', tipo: 'inteiro', valor: c.hoje.producao, ontem: c.ontem.producao, producao: true, naoRepetir: true },
                { nome: 'perda', rotulo: 'Soldas reprovadas', tipo: 'inteiro', valor: c.hoje.perda, ontem: c.ontem.perda, producao: true, naoRepetir: true },
                { nome: 'local', rotulo: 'Local', tipo: 'estacao', valor: c.hoje.local, ontem: c.ontem.local, placeholder: 'ZRX' },
                { nome: 'sub', rotulo: 'Sub', tipo: 'texto', valor: c.hoje.sub, ontem: c.ontem.sub, placeholder: '170' },
                { nome: 'inicio', rotulo: 'Início, macro 1', tipo: 'hora', valor: c.hoje.inicio, ontem: c.ontem.inicio, placeholder: '07:00', producao: true },
                { nome: 'termino', rotulo: 'Término, macro 9', tipo: 'hora', valor: c.hoje.termino, ontem: c.ontem.termino, placeholder: '17:00', producao: true },
            ]}
              observacao={{ setor: 'caminhao', valor: c.hoje.observacao, ontem: c.ontem.observacao }}
              situacoes={[{ rotulo: 'Operação', observacao: 'Operação Rumo' }, { rotulo: 'Folga', observacao: 'Folga', semProducao: true }, { rotulo: 'Deslocamento', observacao: 'Deslocamento', semProducao: true }, { rotulo: 'Faixa negada', observacao: 'Faixa negada', semProducao: true }]}
              totais={[{ rotulo: 'Soldas no mês', valor: String(c.mes.soldas) }, { rotulo: 'Reprovadas no mês', valor: String(c.mes.reprovadas) }]}
              lancado={c.lancado}
              acao={salvarCaminhaoDoDiaAction}
            />
          ))}
        </div>
        <details className="card lan-semana-tabela">
          <summary>Ver a semana em tabela</summary>
          <div className="space-y-3 pt-2">
          <CabecalhoSemana semana={est.semana} ajuda="Lance cada dia e salve tudo de uma vez." />
          <FormularioUsina acao={salvarCaminhoesSemanaAction} rotuloBotao="Salvar a semana">
            <input type="hidden" name="semana" value={est.semana} />
            {CAMINHOES_NA_TELA.map((c) => (
              <div key={c} className="space-y-2">
                <p className="text-sm font-semibold">{c}</p>
                <div className="tbl-wrap">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-ink-muted">
                        <th className="py-2">Dia</th>
                        <th className="py-2 text-right">Produção</th>
                        <th className="py-2 text-right">Solda reprovada</th>
                        <th className="py-2">Local</th>
                        <th className="py-2">Sub</th>
                        <th className="py-2">Início, macro 1</th>
                        <th className="py-2">Término, macro 9</th>
                        <th className="py-2">Observação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {caminhoesSemana.map((d, i) => (
                        <tr key={d.data} className="border-t border-line" data-dia={d.data}>
                          <td className="py-2 font-medium">{NOME_DIA[i]} {br(d.data)}</td>
                          <td className="py-2 text-right">
                            <input name={`producao_${c}_${d.data}`} inputMode="numeric" defaultValue={d.caminhoes[c].producaoDiaria ?? ''} className="h-11 w-24 text-right" aria-label={`Produção ${c} ${br(d.data)}`} />
                          </td>
                          <td className="py-2 text-right">
                            <input name={`perda_${c}_${d.data}`} inputMode="numeric" defaultValue={d.caminhoes[c].perdaDiaria ?? ''} className="h-11 w-24 text-right" aria-label={`Perda ${c} ${br(d.data)}`} />
                          </td>
                          <td className="py-2">
                            <CampoEstacao id={`local_${c}_${d.data}`} name={`local_${c}_${d.data}`} defaultValue={d.caminhoes[c].local ?? ''} className="h-11 w-36" placeholder="Sigla" ariaLabel={`Local ${c} ${br(d.data)}`} />
                          </td>
                          <td className="py-2">
                            <input name={`sub_${c}_${d.data}`} inputMode="numeric" maxLength={20} defaultValue={d.caminhoes[c].sub ?? ''} className="h-11 w-24" placeholder="170" aria-label={`Sub ${c} ${br(d.data)}`} />
                          </td>
                          <td className="py-2">
                            <input inputMode="numeric" maxLength={5} name={`inicio_${c}_${d.data}`} defaultValue={d.caminhoes[c].inicioMacro1 ?? ''} className="h-11 w-24" placeholder="07:00" aria-label={`Início ${c} ${br(d.data)}`} />
                          </td>
                          <td className="py-2">
                            <input inputMode="numeric" maxLength={5} name={`termino_${c}_${d.data}`} defaultValue={d.caminhoes[c].terminoMacro9 ?? ''} className="h-11 w-24" placeholder="17:00" aria-label={`Término ${c} ${br(d.data)}`} />
                          </td>
                          <td className="py-2">
                            <CampoObservacaoPadrao setor="caminhao" name={`obs_${c}_${d.data}`} valorInicial={d.caminhoes[c].observacao} rotulo={`Observação ${c} ${br(d.data)}`} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
                      {temObservacaoAntiga('caminhao') && <ObservacoesDoSetor setor="caminhao" dias={diasObservacao} obs={observacoesSemana} antigas />}
          </FormularioUsina>
          </div>
        </details>
      </section>

      )}

      {/* ── Trilheiros ─────────────────────────────────────────────── */}
      {setor === 'trilheiros' && (
      <section className="space-y-4" aria-labelledby="trilheiros">
        <h2 id="trilheiros" className="section-title scroll-mt-24">Trilheiros</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Cartao rotulo="Média de dias úteis na usina" valor={tril.mediaDiasUteisNaUsina ?? '—'} />
          <Cartao rotulo="Giros com tempo medido" valor={tril.girosComTempo} />
          <Cartao rotulo="Manutenções no período" valor={tril.manutencoes.length} />
        </div>

        <PainelTrilheiros trilheiros={painel} data={data} acao={salvarTrilheiroDoDiaAction} />

        <GirosDoBo giros={girosTela} />

        <details className="card lan-semana-tabela">
          <summary>Ver a semana em tabela</summary>
          <div className="space-y-3 pt-2">
          <CabecalhoSemana semana={est.semana} ajuda="Para cada trilheiro: a chegada na usina abre um giro novo; depois o B.O. e a partida. Em cada dia, lance só as barras descarregadas naquele dia: o sistema soma no giro." />
          <FormularioUsina acao={salvarTrilheirosSemanaAction} rotuloBotao="Salvar a semana">
            <input type="hidden" name="semana" value={est.semana} />
            {TRILHEIROS.map((t) => (
              <div key={t} className="space-y-2 rounded-lg border border-line p-3">
                <p className="text-sm font-semibold">{t}</p>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                  <div className="field">
                    <label htmlFor={`chegada_${t}`}>Chegada na usina</label>
                    <input id={`chegada_${t}`} type="date" name={`chegada_${t}`} defaultValue={chegadaSemana[t] ?? ''} className="h-11" />
                  </div>
                  <div className="field">
                    <label htmlFor={`bo_${t}`}>Data do B.O.</label>
                    <input id={`bo_${t}`} type="date" name={`bo_${t}`} defaultValue={boSemana[t] ?? ''} className="h-11" />
                  </div>
                  <div className="field">
                    <label htmlFor={`partida_${t}`}>Partida da usina</label>
                    <input id={`partida_${t}`} type="date" name={`partida_${t}`} defaultValue={partidaSemana[t] ?? ''} className="h-11" />
                  </div>
                  <div className="field">
                    <label htmlFor={`local_${t}`}>Local atual</label>
                    <CampoEstacao id={`local_${t}`} name={`local_${t}`} defaultValue={localSemana[t] ?? ''} placeholder="Ex.: ZTP ou Triagem" deslocamento />
                  </div>
                  <div className="field">
                    <label htmlFor={`carregado_${t}`}>Barras carregadas</label>
                    <input id={`carregado_${t}`} name={`carregado_${t}`} inputMode="numeric" defaultValue={carregadoSemana[t] === '' ? '' : String(carregadoSemana[t])} className="h-11" placeholder="40" />
                  </div>
                </div>
                <div className="tbl-wrap">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-ink-muted">
                        <th className="py-2">Dia</th>
                        <th className="py-2 text-right">Descarregadas no dia</th>
                        <th className="py-2 text-right">No giro</th>
                        <th className="py-2 pl-3 text-left">Observação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {trilheirosSemana.map((d, i) => (
                        <tr key={d.data} className="border-t border-line" data-dia={d.data}>
                          <td className="py-2 font-medium">{NOME_DIA[i]} {br(d.data)}</td>
                          <td className="py-2 text-right">
                            <input name={`desc_${t}_${d.data}`} inputMode="numeric" defaultValue={d.trilheiros[t].noDia ?? ''} className="h-11 w-24 text-right" aria-label={`Barras descarregadas no dia ${t} ${br(d.data)}`} />
                          </td>
                          <td className="py-2 text-right tabular-nums text-ink-muted">
                            {d.trilheiros[t].boEm && d.trilheiros[t].descarregadas != null
                              ? `${d.trilheiros[t].descarregadas} de ${d.trilheiros[t].total ?? 40}`
                              : '—'}
                          </td>
                          <td className="py-2 pl-3">
                            <CampoObservacaoPadrao setor="trilheiro" name={`obs_${t}_${d.data}`} valorInicial={d.trilheiros[t].observacao} rotulo={`Observação ${t} ${br(d.data)}`} largura="w-full min-w-[14rem]" />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </FormularioUsina>
          </div>
        </details>

        <details className="card">
          <summary className="cursor-pointer font-semibold">Registrar manutenção do trilheiro</summary>
          <div className="mt-3">
            <FormularioUsina acao={salvarManutencaoTrilheiroAction} rotuloBotao="Registrar">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="field"><label>Data</label><input name="data" type="date" defaultValue={data} className="h-11" /></div>
                <div className="field"><label>Trilheiro</label>
                  <select name="trilheiro" className="h-11">{TRILHEIROS.map((t) => <option key={t} value={t}>{t}</option>)}</select>
                </div>
                <div className="field"><label htmlFor="manut-local">Local</label><CampoEstacao id="manut-local" name="local" /></div>
                <div className="field"><label>Tipo</label><input name="tipo" className="h-11" placeholder="Comporta, Gerador…" /></div>
              </div>
              <div className="field"><label>Detalhamento</label><textarea name="detalhamento" rows={3} className="w-full" /></div>
            </FormularioUsina>
          </div>
        </details>

        {tril.manutencoes.length > 0 && (
          <ul className="card space-y-2 text-sm">
            {tril.manutencoes.map((m) => (
              <li key={m.id} className="flex flex-wrap items-baseline justify-between gap-2">
                <span><span className="font-mono">{br(m.data.toISOString().slice(0, 10))}</span> · {m.trilheiro} · {m.tipo ?? 'Manutenção'}{m.local ? ` · ${m.local}` : ''}{m.detalhamento ? ` — ${m.detalhamento}` : ''}</span>
                <BotaoApagarRegistro acao={apagarManutencaoTrilheiroAction} campos={{ id: m.id }} />
              </li>
            ))}
          </ul>
        )}
      </section>
      )}
      </div>
      </FocoDia>
      </TravaDeData>
      </FrasesProvider>
    </main>
  );
}

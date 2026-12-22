import { requireAdmin } from '@/lib/services/requireAdmin';
import { ObservacoesSetorRelatorio, CHAVE_SETOR } from '@/components/usina/ObservacoesSetorRelatorio';
import { montarDadosRelatorio, montarTrilheirosRelatorio, CORES_SETOR } from '@/lib/services/onePageUsina';
import { Setor, Resumo, TrilheirosBloco, EquipesGeracao } from '@/components/usina/RelatorioSetores';
import { ehIsoValido, modoValido, linksModo, rotuloPeriodo, colunasValidas, TODAS_COLUNAS, type Coluna } from '@/lib/usina/periodo';

const NOME_COLUNA_IMPRIMIR: Record<Coluna, string> = { dia: 'Dia', semana: 'Semana', mes: 'No mês' };
import { ImprimirBotao } from '@/components/usina/ImprimirBotao';
import { BotaoCompartilharPdf } from '@/components/usina/BotaoCompartilharPdf';

export const dynamic = 'force-dynamic';

const SETORES = ['todos', 'estaleiro', 'geracao', 'composicoes', 'caminhao', 'trilheiros'] as const;
type ChaveSetor = (typeof SETORES)[number];

/** Titulo do setor no relatorio (igual ao usado em montarDadosRelatorio). */
const TITULO_SETOR: Record<Exclude<ChaveSetor, 'todos'>, string> = {
  estaleiro: 'Estaleiro de solda',
  geracao: 'Geração de trilho',
  composicoes: 'Recolhimento serra',
  caminhao: 'Caminhão de solda',
  trilheiros: 'Trilheiros',
};

/** Nome do relatorio de cada setor, como aparece no titulo da pagina. */
const TITULO_RELATORIO: Record<Exclude<ChaveSetor, 'todos'>, string> = {
  estaleiro: 'Relatório do estaleiro de solda',
  geracao: 'Relatório da geração de trilho',
  composicoes: 'Relatório do recolhimento serra',
  caminhao: 'Relatório do caminhão de solda',
  trilheiros: 'Relatório dos trilheiros',
};

const br = (iso: string) => iso.split('-').reverse().join('/');

export default async function ImprimirUsina({
  searchParams,
}: {
  searchParams: Promise<{ data?: string; setor?: string; modo?: string; col?: string | string[] }>;
}) {
  await requireAdmin(); // a trava do layout não cobre pedidos só do miolo da página
  const params = await searchParams;
  // O mensal é só do relatório gerencial; aqui, qualquer formato que não seja diário vira semanal.
  const modo = modoValido(params.modo) === 'diario' ? 'diario' : 'semanal';
  const colunas = colunasValidas(params.col);
  const data = ehIsoValido(params.data) ? params.data : new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const setor: ChaveSetor = (SETORES as readonly string[]).includes(params.setor ?? '') ? (params.setor as ChaveSetor) : 'todos';

  const dados = await montarDadosRelatorio(data);
  const tril = await montarTrilheirosRelatorio(data);
  const setores = dados.setores.filter((s) => s.titulo !== 'Trilheiros' && (setor === 'todos' || s.titulo === TITULO_SETOR[setor]));
  const mostraTril = setor === 'todos' || setor === 'trilheiros';
  const resumo = dados.resumo.filter((r) => setor === 'todos' || r.grupo === TITULO_SETOR[setor]);
  const titulo = setor === 'todos' ? 'Relatório da usina' : TITULO_RELATORIO[setor];

  return (
    <main className="mx-auto w-full max-w-6xl space-y-4">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #relatorio-usina, #relatorio-usina * { visibility: visible; }
          #relatorio-usina { position: absolute; left: 0; top: 0; width: 100%; }
          .sem-impressao { display: none !important; }
          section { break-inside: avoid-page; }
        }
      `}</style>

      <div className="sem-impressao flex flex-wrap items-center gap-3">
        {setor !== 'todos' && (
          <>
            <BotaoCompartilharPdf
              url={`/api/usina/imprimir/pdf?data=${data}&setor=${setor}&modo=${modo}&formato=svg&col=${colunas.join(',')}`}
              nomeArquivo={`${setor}-usina-${data}.png`}
              titulo={titulo}
              rotulo="Imagem do setor"
              png
            />
            <BotaoCompartilharPdf
              url={`/api/usina/imprimir/pdf?data=${data}&setor=${setor}&modo=${modo}&col=${colunas.join(',')}`}
              nomeArquivo={`${setor}-usina-${data}.pdf`}
              titulo={titulo}
              rotulo="Baixar PDF"
            />
          </>
        )}
        <div className="flex overflow-hidden rounded-lg border border-line" role="group" aria-label="Formato do relatório">
          {linksModo('/admin/usina/imprimir', modo, { data, setor }).map((l) => (
            <a key={l.modo} href={l.href} aria-current={l.ativo ? 'true' : undefined} className={`h-11 px-4 leading-[2.75rem] text-sm font-semibold ${l.ativo ? 'bg-slate-900 text-white' : 'bg-surface text-ink-muted'}`}>{l.rotulo}</a>
          ))}
        </div>
        <form action="" method="get" className="flex flex-wrap items-center gap-2 text-sm" aria-label="Colunas do relatório">
          <input type="hidden" name="data" value={data} />
          <input type="hidden" name="setor" value={setor} />
          <input type="hidden" name="modo" value={modo} />
          {TODAS_COLUNAS.map((c) => (
            <label key={c} className="flex h-11 items-center gap-2 rounded-lg border border-line px-3">
              <input type="checkbox" name="col" value={c} defaultChecked={colunas.includes(c)} />
              {NOME_COLUNA_IMPRIMIR[c]}
            </label>
          ))}
          <button className="btn btn-ghost h-11" type="submit">Aplicar colunas</button>
        </form>
        <ImprimirBotao rotulo="Imprimir" />
        <a className="btn btn-ghost h-11" href={`/admin/usina?data=${data}`}>Voltar</a>
        <a className="btn btn-ghost h-11" href={`/admin/usina/relatorio-gerencial?data=${data}`}>Relatório gerencial</a>
      </div>

      <article id="relatorio-usina" className="space-y-4 rounded-2xl bg-slate-50 p-5 text-slate-900">
        <header className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-slate-900 pb-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">Controle de Trilhos</p>
            <h1 className="text-2xl font-extrabold tracking-tight">{titulo}</h1>
          </div>
          <div className="text-right">
            <p className="text-[11px] uppercase tracking-wide text-slate-500">{rotuloPeriodo(data, modo).titulo}</p>
            <p className="text-lg font-bold tabular-nums">{rotuloPeriodo(data, modo).valor}</p>
          </div>
        </header>

        {resumo.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {resumo.map((r) => (
              <Resumo key={r.rotulo} rotulo={r.rotulo} cor={r.cor} dia={r.dia} semana={r.semana} mes={r.mes} linhas={r.linhas} legenda={r.legenda} colunas={colunas} rotuloDia={modo === 'diario' ? 'Do dia' : dados.rotuloDia} />
            ))}
          </div>
        )}

        {setor === 'todos' ? (
          <>
            <div className="grid gap-4">
              {setores.map((s) => (
                <div key={s.titulo}>
                  <Setor s={s} rotulosDias={dados.rotulosDias} largo colunas={colunas} />
                  {CHAVE_SETOR[s.titulo] !== 'caminhao' && <ObservacoesSetorRelatorio titulo={s.titulo} observacoes={dados.observacoes} />}
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="grid gap-4">
            {setores.map((s) => (
              <div key={s.titulo}>
                <Setor s={s} rotulosDias={dados.rotulosDias} largo colunas={colunas} />
                {CHAVE_SETOR[s.titulo] !== 'caminhao' && <ObservacoesSetorRelatorio titulo={s.titulo} observacoes={dados.observacoes} />}
              </div>
            ))}
          </div>
        )}
        {(setor === 'todos' || setor === 'geracao') && <EquipesGeracao equipes={dados.equipesGeracao} cor={CORES_SETOR.geracao} />}
        {mostraTril && <TrilheirosBloco t={tril} />}
      </article>
    </main>
  );
}

'use client';

import { useActionState, useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  SIGLA_DIA,
  diaDaSemana,
  ehFimDeSemana,
  somarDias,
  contarDia,
  estiloSituacao,
  CODIGO_OPERACAO,
  versaoMaisNova,
  type VersaoEscala,
  type Celulas,
  type Codigo,
  type EscalaMes,
  type Situacao,
  type SugestaoMes,
  type GrupoNoMes,
  type LinhasEscala as Linhas,
} from '@/lib/usina/escala';
import { SituacoesEscala } from '@/components/usina/SituacoesEscala';
import { LinhasEscala } from '@/components/usina/LinhasEscala';
import { IconeEditar } from '@/components/icones/Icones';

interface Resultado {
  ok: boolean;
  erro?: string;
  versao?: string;
  conflito?: boolean;
}

/** De quanto em quanto tempo a tela confere se alguém salvou a escala. */
const INTERVALO_CONFERIR = 30_000;

function quando(iso: string, hoje: string): string {
  const d = new Date(iso);
  const dia = d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const hora = d.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
  return dia === hoje ? `hoje às ${hora}` : `${dia.slice(8)}/${dia.slice(5, 7)} às ${hora}`;
}

const copiar = (c: Celulas): Celulas => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, { ...v }]));
const juntar = (salvas: Celulas, extra?: Celulas): Celulas => {
  const r = copiar(salvas);
  for (const [id, porDia] of Object.entries(extra ?? {})) r[id] = { ...(r[id] ?? {}), ...porDia };
  return r;
};
const chavesDe = (c?: Celulas) => new Set(Object.entries(c ?? {}).flatMap(([id, porDia]) => Object.keys(porDia).map((iso) => `${id}|${iso}`)));

/**
 * Escala do mês. Escolha uma situação e toque nos dias; com o mouse dá para arrastar.
 * Tocar no número do dia marca todos naquele dia. Mês com dias vazios abre montado pelo ritmo das últimas semanas
 * (sugestao): só aparece na tela, e vai para o banco quando a pessoa salva.
 */
export function EscalaMesGrade({
  escala,
  versao,
  sugestao,
  hoje,
  acao,
  situacoes,
  emUso,
  acoesSituacoes,
  grupos,
  linhas,
  linhasUsadas,
  acaoLinhas,
}: {
  escala: EscalaMes;
  /** Versão do mês que veio do servidor (quem salvou por último e quando). */
  versao: VersaoEscala;
  sugestao?: SugestaoMes;
  hoje: string;
  acao: (anterior: Resultado | undefined, formData: FormData) => Promise<Resultado>;
  situacoes: Situacao[];
  emUso: string[];
  acoesSituacoes: React.ComponentProps<typeof SituacoesEscala>['acoes'];
  /** Grupos e linhas que aparecem neste mês, na ordem. */
  grupos: GrupoNoMes[];
  /** Todos os grupos e linhas, para o painel de edição. */
  linhas: Linhas;
  linhasUsadas: string[];
  acaoLinhas: React.ComponentProps<typeof LinhasEscala>['acao'];
}) {
  const itens = useMemo(() => grupos.flatMap((g) => g.itens), [grupos]);
  const ids = useMemo(() => itens.map((i) => i.id), [itens]);
  const porCodigo = useMemo(() => new Map(situacoes.map((x) => [x.codigo, x])), [situacoes]);
  const ativas = situacoes.filter((x) => x.ativa);
  const estiloDe = (c: Codigo) => (c ? estiloSituacao(porCodigo.get(c) ?? { codigo: c, nome: c, letra: '?', cor: 'grafite', ativa: false, fixa: false, ordem: 0 }) : estiloSituacao(null));
  const nomeDe = (c: Codigo) => (c ? porCodigo.get(c)?.nome ?? 'situação apagada' : 'sem marcação');
  const [editandoSituacoes, setEditandoSituacoes] = useState(false);
  const [editandoLinhas, setEditandoLinhas] = useState(false);
  const [celulas, setCelulas] = useState<Celulas>(() => juntar(escala.celulas, sugestao?.celulas));
  const [responsaveis, setResponsaveis] = useState<Record<string, string>>(() => ({ ...escala.responsaveis, ...(sugestao?.responsaveis ?? {}) }));
  // Células montadas pelo ritmo e ainda não conferidas: aparecem com contorno pontilhado até salvar ou mudar.
  const [sugeridas, setSugeridas] = useState<Set<string>>(() => chavesDe(sugestao?.celulas));
  const [pincelEscolhido, setPincel] = useState<Codigo>(() => (situacoes.some((x) => x.codigo === 'F' && x.ativa) ? 'F' : situacoes.find((x) => x.ativa && !x.fixa)?.codigo ?? CODIGO_OPERACAO));
  // Se a situação escolhida for desativada, o pincel volta para a primeira ativa.
  const pincel: Codigo = pincelEscolhido === '' || ativas.some((x) => x.codigo === pincelEscolhido) ? pincelEscolhido : ativas[0]?.codigo ?? '';
  const [sujo, setSujo] = useState(!!sugestao);
  // A pessoa mexeu na escala nesta tela (a sugestão automática sozinha não conta).
  const [editou, setEditou] = useState(false);
  // Versão que está na tela; vai junto ao salvar para o servidor recusar se alguém salvou no meio do caminho.
  const [versaoTela, setVersaoTela] = useState(versao.versao);
  // Alguém salvou enquanto esta tela tinha mudanças não salvas.
  const [avisoRemoto, setAvisoRemoto] = useState<VersaoEscala | null>(null);
  const [ocultarResultado, setOcultarResultado] = useState(false);
  const router = useRouter();
  const editouRef = useRef(editou);
  const versaoTelaRef = useRef(versaoTela);
  useEffect(() => {
    editouRef.current = editou;
    versaoTelaRef.current = versaoTela;
  }, [editou, versaoTela]);
  const mexer = () => {
    setSujo(true);
    setEditou(true);
  };
  const pintando = useRef(false);
  const tipoPonteiro = useRef('');
  const rolagem = useRef<HTMLDivElement>(null);

  const acaoSegura = async (anterior: Resultado | undefined, fd: FormData): Promise<Resultado> => {
    try {
      return await acao(anterior, fd);
    } catch {
      return { ok: false, erro: 'Não foi salvo: esta tela está desatualizada. Recarregue a página (F5) e marque de novo.' };
    }
  };
  const [estado, acaoForm, salvando] = useActionState(acaoSegura, undefined);

  useEffect(() => {
    if (!estado?.ok) return;
    setSujo(false);
    setEditou(false);
    setSugeridas(new Set());
    setAvisoRemoto(null);
    if (estado.versao) setVersaoTela(estado.versao);
  }, [estado]);

  // Chegou do servidor uma versão mais nova (outra pessoa salvou) e não há nada editado aqui: a tela passa a mostrá-la.
  useEffect(() => {
    if (editou || !versaoMaisNova(versao.versao, versaoTela)) return;
    setCelulas(juntar(escala.celulas, sugestao?.celulas));
    setResponsaveis({ ...escala.responsaveis, ...(sugestao?.responsaveis ?? {}) });
    setSugeridas(chavesDe(sugestao?.celulas));
    setSujo(!!sugestao);
    setVersaoTela(versao.versao);
    setAvisoRemoto(null);
  }, [versao.versao, versaoTela, editou, escala, sugestao]);

  // Confere de tempos em tempos (e ao voltar para a aba) se alguém salvou a escala deste mês.
  const conferir = useCallback(async () => {
    try {
      const r = await fetch(`/api/usina/escala/versao?mes=${escala.mes}`, { cache: 'no-store' });
      if (!r.ok) return;
      const v = (await r.json()) as VersaoEscala;
      if (typeof v?.versao !== 'string' || !versaoMaisNova(v.versao, versaoTelaRef.current)) return;
      if (editouRef.current) setAvisoRemoto(v);
      else router.refresh();
    } catch {
      // Sem internet: confere na próxima vez.
    }
  }, [escala.mes, router]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') conferir();
    }, INTERVALO_CONFERIR);
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') conferir();
    };
    document.addEventListener('visibilitychange', aoVoltar);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', aoVoltar);
    };
  }, [conferir]);

  /** Descarta o que foi mexido aqui e carrega a versão que está salva. */
  function carregarVersaoNova() {
    setEditou(false);
    setAvisoRemoto(null);
    setOcultarResultado(true);
    router.refresh();
  }

  const tirarSugerida = (id: string, iso: string) =>
    setSugeridas((s) => {
      if (!s.has(`${id}|${iso}`)) return s;
      const n = new Set(s);
      n.delete(`${id}|${iso}`);
      return n;
    });

  useEffect(() => {
    if (!sujo) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [sujo]);

  useEffect(() => {
    const parar = () => {
      pintando.current = false;
    };
    window.addEventListener('pointerup', parar);
    window.addEventListener('pointercancel', parar);
    return () => {
      window.removeEventListener('pointerup', parar);
      window.removeEventListener('pointercancel', parar);
    };
  }, []);

  // Abre o mês com o dia de hoje à vista.
  useEffect(() => {
    const el = rolagem.current?.querySelector<HTMLElement>(`[data-dia="${hoje}"]`);
    if (el && rolagem.current) rolagem.current.scrollLeft = Math.max(0, el.offsetLeft - 160);
  }, [hoje, escala.mes]);

  function marcar(id: string, iso: string) {
    setCelulas((atual) => {
      if ((atual[id]?.[iso] ?? '') === pincel) return atual;
      return { ...atual, [id]: { ...atual[id], [iso]: pincel } };
    });
    tirarSugerida(id, iso);
    mexer();
  }

  function marcarDia(iso: string) {
    setCelulas((atual) => {
      const novo = { ...atual };
      for (const id of ids) novo[id] = { ...novo[id], [iso]: pincel };
      return novo;
    });
    for (const id of ids) tirarSugerida(id, iso);
    mexer();
  }

  function completarVazios() {
    setCelulas((atual) => {
      const novo = { ...atual };
      for (const id of ids) {
        const linha = { ...novo[id] };
        for (const iso of escala.dias) if (!linha[iso]) linha[iso] = CODIGO_OPERACAO;
        novo[id] = linha;
      }
      return novo;
    });
    mexer();
  }

  function desfazer() {
    setCelulas(copiar(escala.celulas));
    setResponsaveis(escala.responsaveis);
    setSugeridas(new Set());
    setSujo(false);
    setEditou(false);
  }

  const aoApertar = (id: string, iso: string) => (e: PointerEvent<HTMLButtonElement>) => {
    tipoPonteiro.current = e.pointerType;
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    pintando.current = true;
    marcar(id, iso);
  };
  const aoEntrar = (id: string, iso: string) => () => {
    if (pintando.current) marcar(id, iso);
  };
  // Toque e teclado marcam no clique; o mouse já marcou ao apertar.
  const aoClicar = (id: string, iso: string) => (e: MouseEvent<HTMLButtonElement>) => {
    if (e.detail === 0 || tipoPonteiro.current !== 'mouse') marcar(id, iso);
  };
  const operacao = porCodigo.get(CODIGO_OPERACAO);

  const vazios = useMemo(
    () => ids.reduce((t, id) => t + escala.dias.filter((iso) => !celulas[id]?.[iso]).length, 0),
    [celulas, escala.dias, ids],
  );

  const primeiroEhDomingo = diaDaSemana(escala.dias[0]) === 0;

  return (
    <div className="space-y-4">
      {/* Pincel */}
      <div className="escala-pincel">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">1. Escolha o que marcar</p>
          <span className="flex flex-wrap gap-1">
            {!editandoSituacoes && (
              <button type="button" onClick={() => setEditandoSituacoes(true)} className="btn btn-ghost h-10 px-3 text-sm inline-flex items-center gap-1">
                <IconeEditar /> Situações
              </button>
            )}
            {!editandoLinhas && (
              <button type="button" onClick={() => setEditandoLinhas(true)} className="btn btn-ghost h-10 px-3 text-sm inline-flex items-center gap-1">
                <IconeEditar /> Linhas
              </button>
            )}
          </span>
        </div>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Situação para marcar">
          {ativas.map((s) => {
            const ativo = pincel === s.codigo;
            const est = estiloSituacao(s);
            return (
              <button
                key={s.codigo}
                type="button"
                role="radio"
                aria-checked={ativo}
                onClick={() => setPincel(s.codigo)}
                className="escala-opcao"
                data-ativo={ativo ? 'true' : undefined}
              >
                <span className="escala-amostra" style={est.style}>{est.letra}</span>
                {s.nome}
              </button>
            );
          })}
          <button
            type="button"
            role="radio"
            aria-checked={pincel === ''}
            onClick={() => setPincel('')}
            className="escala-opcao"
            data-ativo={pincel === '' ? 'true' : undefined}
          >
            <span className="escala-amostra" style={estiloSituacao(null).style} />
            Apagar
          </button>
        </div>
        <p className="text-sm font-semibold">2. Toque nos dias</p>
        <p className="hint">
          Com o mouse, arraste para marcar vários dias seguidos. Toque no número do dia para marcar todo mundo naquele dia.
        </p>
      </div>

      {editandoLinhas && <LinhasEscala linhas={linhas} usadas={linhasUsadas} acao={acaoLinhas} onFechar={() => setEditandoLinhas(false)} />}

      {editandoSituacoes && <SituacoesEscala situacoes={situacoes} emUso={emUso} acoes={acoesSituacoes} onFechar={() => setEditandoSituacoes(false)} />}

      <form action={acaoForm} onSubmit={() => setOcultarResultado(false)} className="space-y-4">
      <input type="hidden" name="mes" value={escala.mes} />
      <input type="hidden" name="versao" value={versaoTela} />

      {(avisoRemoto || (estado?.conflito && !ocultarResultado)) && (
        <div className="escala-auto" role="alert">
          <p>
            <strong>
              {avisoRemoto
                ? `${avisoRemoto.por || 'Outra pessoa'} salvou a escala ${quando(avisoRemoto.versao, hoje)}.`
                : estado?.erro}
            </strong>{' '}
            {avisoRemoto && 'Suas mudanças desta tela ainda não foram salvas. Para não gravar por cima, carregue a versão nova e refaça a sua parte.'}
          </p>
          <button type="button" onClick={carregarVersaoNova} className="btn btn-secondary h-11">
            Carregar a versão nova
          </button>
        </div>
      )}
      <input type="hidden" name="dados" value={JSON.stringify({ celulas, responsaveis })} />

      {sugeridas.size > 0 && (
        <div className="escala-auto" role="status">
          <p>
            <strong>Montei {sugeridas.size} {sugeridas.size === 1 ? 'dia' : 'dias'} pelo ritmo das últimas semanas.</strong> Cada dia repete o de 2
            semanas antes e o fim de semana segue o rodízio. Os pontilhados ainda não estão salvos: confira feriados e clique em Salvar escala.
          </p>
          <button type="button" onClick={desfazer} className="btn btn-ghost h-11">
            Deixar o mês vazio
          </button>
        </div>
      )}

      {/* Grade */}
      <div ref={rolagem} className="escala-rolagem">
        <table className="escala-tabela">
          <thead>
            <tr>
              <th className="escala-nome escala-topo" scope="col">
                <span className="sr-only">Quem</span>
              </th>
              {escala.dias.map((iso) => (
                <th
                  key={iso}
                  scope="col"
                  data-dia={iso}
                  className="escala-cab"
                  data-fds={ehFimDeSemana(iso) ? 'true' : undefined}
                  data-hoje={iso === hoje ? 'true' : undefined}
                >
                  <span className="escala-sigla">{SIGLA_DIA[diaDaSemana(iso)]}</span>
                  <button
                    type="button"
                    onClick={() => marcarDia(iso)}
                    className="escala-numero"
                    title={`Marcar todos no dia ${iso.slice(8)}`}
                    aria-label={`Marcar todos no dia ${iso.slice(8)}`}
                  >
                    {Number(iso.slice(8))}
                  </button>
                </th>
              ))}
            </tr>
            <tr>
              <th scope="row" className="escala-nome escala-rotulo-linha">Fim de semana</th>
              {escala.dias.map((iso, i) => {
                const dow = diaDaSemana(iso);
                if (dow === 0 && !(i === 0 && primeiroEhDomingo)) return null;
                if (dow !== 6 && dow !== 0) return <td key={iso} className="escala-resp-vazio" />;
                const sab = dow === 6 ? iso : somarDias(iso, -1);
                const span = dow === 6 && i + 1 < escala.dias.length ? 2 : 1;
                return (
                  <td key={iso} colSpan={span} className="escala-resp">
                    <input
                      value={responsaveis[sab] ?? ''}
                      onChange={(e) => {
                        setResponsaveis((r) => ({ ...r, [sab]: e.target.value }));
                        mexer();
                      }}
                      maxLength={40}
                      size={1}
                      placeholder="Nome"
                      aria-label={`Responsável do fim de semana de ${sab.slice(8)}/${sab.slice(5, 7)}`}
                      list="escala-responsaveis"
                    />
                  </td>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {grupos.map(({ grupo, itens: doGrupo }) => (
              <GrupoEscala key={grupo.id} grupo={grupo.nome} colunas={escala.dias.length}>
                {doGrupo.map((item) => (
                  <tr key={item.id}>
                    <th scope="row" className="escala-nome">
                      <span className="escala-item">{item.rotulo}</span>
                      {item.detalhe && <span className="escala-detalhe">{item.detalhe}</span>}
                    </th>
                    {escala.dias.map((iso) => {
                      const c = celulas[item.id]?.[iso] ?? '';
                      const est = estiloDe(c);
                      return (
                        <td
                          key={iso}
                          className="escala-celula"
                          data-fds={ehFimDeSemana(iso) ? 'true' : undefined}
                          data-hoje={iso === hoje ? 'true' : undefined}
                          data-sugerida={sugeridas.has(`${item.id}|${iso}`) ? 'true' : undefined}
                        >
                          <button
                            type="button"
                            style={est.style}
                            onPointerDown={aoApertar(item.id, iso)}
                            onPointerEnter={aoEntrar(item.id, iso)}
                            onClick={aoClicar(item.id, iso)}
                            aria-label={`${item.rotulo}, dia ${Number(iso.slice(8))}: ${nomeDe(c)}`}
                          >
                            {est.letra}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </GrupoEscala>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="escala-nome escala-rotulo-linha">Em {(operacao?.nome ?? 'operação').toLowerCase()}</th>
              {escala.dias.map((iso) => (
                <td key={iso} className="escala-total" data-fds={ehFimDeSemana(iso) ? 'true' : undefined}>
                  {contarDia(celulas, iso, ids)[CODIGO_OPERACAO] ?? 0}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      <datalist id="escala-responsaveis">
        {[...new Set(Object.values(responsaveis).filter(Boolean))].map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>

      {/* Ações */}
      <div className="escala-acoes">
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn btn-primary h-11" disabled={salvando}>
            {salvando ? 'Salvando...' : 'Salvar escala'}
          </button>
          {sujo && (
            <button type="button" onClick={desfazer} className="btn btn-ghost h-11">
              Desfazer alterações
            </button>
          )}
          {vazios > 0 && (
            <button type="button" onClick={completarVazios} className="btn btn-ghost h-11" title={`Os dias sem marcação viram ${operacao?.nome ?? 'Operação'}`}>
              Completar {vazios} {vazios === 1 ? 'dia vazio' : 'dias vazios'} com {operacao?.nome ?? 'Operação'}
            </button>
          )}
        </div>
        <div aria-live="polite">
          {sujo && !salvando && <span className="form-sujo">Alterações ainda não salvas</span>}
          {estado?.ok && !sujo && <span className="text-sm text-ok">Escala salva.</span>}
          {estado && !estado.ok && !estado.conflito && <span role="alert" className="text-sm text-bad">{estado.erro}</span>}
          {versao.versao && (
            <span className="block text-xs text-ink-muted">
              Última alteração: {versao.por ? `${versao.por}, ` : ''}
              {quando(versao.versao, hoje)}
            </span>
          )}
        </div>
      </div>
      </form>
    </div>
  );
}

function GrupoEscala({ grupo, colunas, children }: { grupo: string; colunas: number; children: React.ReactNode }) {
  return (
    <>
      <tr className="escala-grupo">
        <th scope="rowgroup" className="escala-nome">{grupo}</th>
        <td colSpan={colunas} />
      </tr>
      {children}
    </>
  );
}

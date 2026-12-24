'use client';

// Geração da semana: escolhe a equipe, depois o dia, e lança as carretas daquele dia em linhas curtas.
// Cada carreta tem perfis (vários), barras e metragens. Local, corte e observação são do dia.
// Tudo vai para o servidor num único campo oculto "dados" (mesmo formato de antes), que o salvamento da semana lê.
import { SeletorObservacao } from '@/components/usina/CampoObservacaoPadrao';
import { lerMotivoGeracao, rotuloMotivoGeracao } from '@/lib/domain/geracaoMotivos';
import { rotuloPerfil } from '@/lib/domain/perfil';
import { useMemo, useRef, useState } from 'react';
import { IconeFechar, IconeMais } from '@/components/icones/Icones';
import { CampoEstacao } from '@/components/ui/CampoEstacao';

export interface CarretaSemana {
  perfis: string[];
  quantidade: number | null;
  carregamentoM: number | null;
  deixadaViaM: number | null;
  sub: string | null;
  km: string | null;
  infra?: boolean;
}

export interface LiderSemana {
  local: string | null;
  corteM: number | null;
  sub?: string | null;
  km?: string | null;
  observacao: string | null;
  carretas: CarretaSemana[];
}

export interface DiaGeracaoSemana {
  data: string;
  rotulo: string;
  lideres: Record<string, LiderSemana>;
}

interface CarretaEditavel {
  chave: number;
  perfis: string[];
  quantidade: string;
  carregamentoM: string;
  deixadaViaM: string;
  /** De onde os trilhos foram carregados: subdivisão e km (papel "Dados do carregamento"). */
  sub: string;
  km: string;
  /** Trilho infra: deixado no trecho a pedido da via; não conta na geração. */
  infra: boolean;
}

interface DiaEditavel {
  local: string;
  corte: string;
  /** Sub e km do dia: aparecem sempre, mesmo sem carreta nem corte. */
  sub: string;
  km: string;
  observacao: string;
  carretas: CarretaEditavel[];
}

type Estado = Record<string, Record<string, DiaEditavel>>;

const texto = (v: number | null) => (v != null ? String(v).replace('.', ',') : '');

/** Soma os números de uma lista de campos de texto (aceita vírgula). */
function somar(valores: string[]): number {
  return valores.reduce((acc, v) => {
    const n = Number(v.trim().replace(',', '.'));
    return acc + (Number.isFinite(n) ? n : 0);
  }, 0);
}

const fmt = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtInt = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
const SIGLA_DIA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

function hojeLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const ehInfra = (c: CarretaEditavel) => c.infra && c.deixadaViaM.trim() !== '';

/** Dia sem nada lançado (nem local, nem corte, nem carreta com algum valor). */
function diaVazio(x: DiaEditavel): boolean {
  const carretaComValor = x.carretas.some((c) => c.perfis.length > 0 || c.quantidade.trim() || c.carregamentoM.trim() || c.deixadaViaM.trim());
  return !x.local.trim() && !x.corte.trim() && !x.sub.trim() && !x.km.trim() && !x.observacao.trim() && !carretaComValor;
}

export function GeracaoSemana({
  dias,
  lideres,
  opcoesPerfis,
  diaInicial,
  liderInicial,
}: {
  dias: DiaGeracaoSemana[];
  lideres: readonly { valor: string; rotulo: string }[];
  opcoesPerfis: readonly string[];
  /** Dia escolhido na página (?data=); se não estiver na semana, abre em hoje ou na segunda. */
  diaInicial?: string;
  /** Equipe que abre selecionada (?lider=), vinda do cartão da equipe no lançamento do dia. */
  liderInicial?: string;
}) {
  const proximo = useRef(0);
  const novaChave = () => ++proximo.current;

  const [estado, setEstado] = useState<Estado>(() => {
    const inicial: Estado = {};
    for (const dia of dias) {
      inicial[dia.data] = {};
      for (const l of lideres) {
        const s = dia.lideres[l.valor];
        inicial[dia.data][l.valor] = {
          local: s?.local ?? '',
          corte: texto(s?.corteM ?? null),
          sub: s?.sub ?? '',
          km: s?.km ?? '',
          observacao: s?.observacao ?? '',
          carretas: (s?.carretas ?? []).map((c) => ({
            chave: novaChave(),
            perfis: c.perfis,
            quantidade: texto(c.quantidade),
            carregamentoM: texto(c.carregamentoM),
            deixadaViaM: texto(c.deixadaViaM),
            sub: c.sub ?? '',
            km: c.km ?? '',
            infra: c.infra ?? false,
          })),
        };
      }
    }
    return inicial;
  });

  const [lider, setLider] = useState<string>(liderInicial && lideres.some((l) => l.valor === liderInicial) ? liderInicial : (lideres[0]?.valor ?? ''));
  const [dataSel, setDataSel] = useState<string>(() => {
    if (diaInicial && dias.some((d) => d.data === diaInicial)) return diaInicial;
    const hoje = hojeLocal();
    return dias.some((d) => d.data === hoje) ? hoje : dias[0]?.data ?? '';
  });
  const [perfisAbertos, setPerfisAbertos] = useState<number | null>(null);

  function alterarDia(data: string, l: string, patch: Partial<Pick<DiaEditavel, 'local' | 'corte' | 'sub' | 'km' | 'observacao'>>) {
    setEstado((atual) => ({ ...atual, [data]: { ...atual[data], [l]: { ...atual[data][l], ...patch } } }));
  }

  function alterarCarreta(data: string, l: string, chave: number, mudanca: Partial<Omit<CarretaEditavel, 'chave'>>) {
    setEstado((atual) => {
      const d = atual[data][l];
      const carretas = d.carretas.map((c) => (c.chave === chave ? { ...c, ...mudanca } : c));
      return { ...atual, [data]: { ...atual[data], [l]: { ...d, carretas } } };
    });
  }

  function alternarPerfil(data: string, l: string, carreta: CarretaEditavel, perfil: string) {
    const perfis = carreta.perfis.includes(perfil) ? carreta.perfis.filter((p) => p !== perfil) : [...carreta.perfis, perfil];
    alterarCarreta(data, l, carreta.chave, { perfis });
  }

  function adicionarCarreta(data: string, l: string) {
    const chave = novaChave();
    setEstado((atual) => {
      const d = atual[data][l];
      // A carreta nova já vem com os perfis da de cima: quase sempre são os mesmos.
      const perfis = d.carretas.length > 0 ? [...d.carretas[d.carretas.length - 1].perfis] : [];
      // A carreta nova costuma vir da mesma subdivisão da anterior; o km muda.
      const sub = d.carretas.length > 0 ? d.carretas[d.carretas.length - 1].sub : d.sub;
      const nova: CarretaEditavel = { chave, perfis, quantidade: '', carregamentoM: '', deixadaViaM: '', sub, km: '', infra: false };
      return { ...atual, [data]: { ...atual[data], [l]: { ...d, carretas: [...d.carretas, nova] } } };
    });
  }

  function removerCarreta(data: string, l: string, chave: number) {
    setEstado((atual) => {
      const d = atual[data][l];
      return { ...atual, [data]: { ...atual[data], [l]: { ...d, carretas: d.carretas.filter((c) => c.chave !== chave) } } };
    });
    if (perfisAbertos === chave) setPerfisAbertos(null);
  }

  /** Traz local e perfis do dia anterior (os números ficam vazios). Só cria carretas se o dia ainda não tem. */
  function copiarDoDiaAnterior(data: string, l: string) {
    const i = dias.findIndex((d) => d.data === data);
    if (i <= 0) return;
    setEstado((atual) => {
      const anterior = atual[dias[i - 1].data][l];
      const d = atual[data][l];
      const carretas =
        d.carretas.length > 0
          ? d.carretas
          : anterior.carretas.map((c) => ({ chave: novaChave(), perfis: [...c.perfis], quantidade: '', carregamentoM: '', deixadaViaM: '', sub: c.sub, km: '', infra: false }));
      return { ...atual, [data]: { ...atual[data], [l]: { ...d, local: d.local.trim() ? d.local : anterior.local, sub: d.sub.trim() ? d.sub : anterior.sub, carretas } } };
    });
  }

  // Valor que vai no formulário: só texto e listas, sem as chaves internas da tela.
  const dados = Object.fromEntries(
    dias.map((d) => [
      d.data,
      Object.fromEntries(
        lideres.map((l) => {
          const x = estado[d.data][l.valor];
          return [
            l.valor,
            {
              local: x.local,
              corte: x.corte,
              sub: x.sub,
              km: x.km,
              observacao: x.observacao,
              carretas: x.carretas.map(({ perfis, quantidade, carregamentoM, deixadaViaM, sub, km, infra }) => ({
                perfis, quantidade, carregamentoM, deixadaViaM, sub, km,
                infra: infra && deixadaViaM.trim() !== '',
              })),
            },
          ];
        }),
      ),
    ]),
  );

  // Perfis mais usados na semana (todas as equipes) vêm primeiro na escolha.
  const maisUsados = useMemo(() => {
    const conta = new Map<string, number>();
    for (const d of dias) for (const l of lideres) for (const c of estado[d.data][l.valor].carretas) for (const p of c.perfis) conta.set(p, (conta.get(p) ?? 0) + 1);
    return [...conta.entries()].sort((a, b) => b[1] - a[1]).map(([p]) => p).filter((p) => opcoesPerfis.includes(p)).slice(0, 4);
  }, [estado, dias, lideres, opcoesPerfis]);
  const outrosPerfis = opcoesPerfis.filter((p) => !maisUsados.includes(p));

  const totaisDia = (x: DiaEditavel) => {
    const conta = x.carretas.filter((c) => !ehInfra(c));
    const infra = x.carretas.filter(ehInfra);
    return {
      carretas: conta.length,
      barras: somar(conta.map((c) => c.quantidade)),
      carregado: somar(conta.map((c) => c.carregamentoM)),
      deixado: somar(conta.map((c) => c.deixadaViaM)),
      infraM: somar(infra.map((c) => c.deixadaViaM)),
      infraBarras: somar(infra.map((c) => c.quantidade)),
    };
  };

  const totaisSemana = (l: string) =>
    dias.reduce(
      (t, d) => {
        const x = totaisDia(estado[d.data][l]);
        return { barras: t.barras + x.barras, metros: t.metros + x.carregado + x.deixado };
      },
      { barras: 0, metros: 0 },
    );

  const diaAtual = dias.find((d) => d.data === dataSel) ?? dias[0];
  const liderAtual = lideres.find((l) => l.valor === lider) ?? lideres[0];
  if (!diaAtual || !liderAtual) return null;
  const x = estado[diaAtual.data][liderAtual.valor];
  const motivoLido = diaVazio(x)
    ? null
    : lerMotivoGeracao({ corteM: somar([x.corte]), carregadoM: somar(x.carretas.map((c) => c.carregamentoM)), viaM: somar(x.carretas.map((c) => c.deixadaViaM)), observacao: x.observacao });
  const tot = totaisDia(x);
  const indiceDia = dias.findIndex((d) => d.data === diaAtual.data);
  const rotuloCurto = `${liderAtual.rotulo} ${diaAtual.rotulo}`;

  return (
    <div className="ger-semana">
      <input type="hidden" name="dados" value={JSON.stringify(dados)} />

      <div className="ger-equipes" role="tablist" aria-label="Equipe">
        {lideres.map((l) => {
          const t = totaisSemana(l.valor);
          return (
            <button
              key={l.valor}
              type="button"
              role="tab"
              aria-selected={l.valor === liderAtual.valor}
              className={`ger-equipe${l.valor === liderAtual.valor ? ' ativo' : ''}`}
              onClick={() => { setLider(l.valor); setPerfisAbertos(null); }}
            >
              <span className="ger-equipe-nome">{l.rotulo}</span>
              <span className="ger-equipe-tot">Semana: {fmt(t.metros)} m · {fmtInt(t.barras)} barras</span>
            </button>
          );
        })}
      </div>

      <div className="ger-dias" role="tablist" aria-label="Dia da semana">
        {dias.map((d, i) => {
          const dx = estado[d.data][liderAtual.valor];
          const vazio = diaVazio(dx);
          const t = totaisDia(dx);
          return (
            <button
              key={d.data}
              type="button"
              role="tab"
              aria-selected={d.data === diaAtual.data}
              aria-label={d.rotulo}
              className={`ger-dia${d.data === diaAtual.data ? ' ativo' : ''}${vazio ? '' : ' feito'}`}
              onClick={() => { setDataSel(d.data); setPerfisAbertos(null); }}
            >
              <span className="ger-dia-sigla">{SIGLA_DIA[i] ?? ''}</span>
              <span className="ger-dia-num">{d.data.slice(8, 10)}</span>
              <span className="ger-dia-tot">{vazio ? 'Vazio' : t.carregado + t.deixado === 0 && t.infraM > 0 ? 'Infra' : `${fmtInt(t.carregado + t.deixado)} m`}</span>
            </button>
          );
        })}
      </div>

      <div className="ger-painel" role="tabpanel" aria-label={rotuloCurto}>
        <p className="ger-painel-titulo">{liderAtual.rotulo} · {diaAtual.rotulo}</p>

        <div className="ger-dia-campos">
          <div className="field">
            <label htmlFor="ger-local">Local</label>
            <CampoEstacao id="ger-local" value={x.local} onChange={(v) => alterarDia(diaAtual.data, liderAtual.valor, { local: v })} placeholder="Ex.: ZEV ou Evangelista" />
          </div>
          <div className="field">
            <label htmlFor="ger-corte">Corte (m)</label>
            <input id="ger-corte" inputMode="decimal" value={x.corte} onChange={(e) => alterarDia(diaAtual.data, liderAtual.valor, { corte: e.target.value })} className="h-11 w-full text-right" />
          </div>
          <div className="field">
            <label htmlFor="ger-sub">Sub</label>
            <input id="ger-sub" value={x.sub} onChange={(e) => alterarDia(diaAtual.data, liderAtual.valor, { sub: e.target.value })} inputMode="numeric" maxLength={20} placeholder="71" className="h-11 w-full" />
          </div>
          <div className="field">
            <label htmlFor="ger-km">Km</label>
            <input id="ger-km" value={x.km} onChange={(e) => alterarDia(diaAtual.data, liderAtual.valor, { km: e.target.value })} maxLength={60} placeholder="243+900/244+600" className="h-11 w-full" />
          </div>
          <div className="field ger-obs">
            <span className="text-sm font-medium">Observação do dia</span>
            <SeletorObservacao
              key={`${diaAtual.data}|${liderAtual.valor}`}
              setor="geracao"
              valor={x.observacao}
              aoMudar={(texto) => alterarDia(diaAtual.data, liderAtual.valor, { observacao: texto })}
              rotulo="Observação do dia"
              largura="w-full"
            />
            {motivoLido && <p className="text-xs text-ink-dim">Motivo no relatório: {rotuloMotivoGeracao(motivoLido)}.</p>}
          </div>
        </div>

        <div className="ger-carretas">
          {x.carretas.length > 0 && (
            <div className="ger-car ger-car-cab" aria-hidden="true">
              <span></span><span>Perfis</span><span>Barras</span><span>Carregado (m)</span><span>Deixado na via (m)</span><span></span>
            </div>
          )}
          {x.carretas.map((c, idx) => (
            <div key={c.chave} className="ger-car-bloco">
              <div className="ger-car">
                <span className="ger-car-n" aria-hidden="true">{idx + 1}</span>
                <div className="ger-perfis">
                  {c.perfis.map((p) => (
                    <span key={p} className="ger-tag">{rotuloPerfil(p)}</span>
                  ))}
                  <button
                    type="button"
                    className="ger-tag-add"
                    aria-expanded={perfisAbertos === c.chave}
                    aria-label={`Escolher perfis da carreta ${idx + 1}`}
                    onClick={() => setPerfisAbertos(perfisAbertos === c.chave ? null : c.chave)}
                  >
                    <IconeMais size={14} />
                    {c.perfis.length === 0 && <span>Perfis</span>}
                  </button>
                </div>
                <label className="ger-num">
                  <span>Barras</span>
                  <input inputMode="numeric" value={c.quantidade} onChange={(e) => alterarCarreta(diaAtual.data, liderAtual.valor, c.chave, { quantidade: e.target.value })} className="h-11 w-full text-right" aria-label={`Barras ${rotuloCurto} carreta ${idx + 1}`} />
                </label>
                <label className="ger-num">
                  <span>Carregado (m)</span>
                  <input inputMode="decimal" value={c.carregamentoM} onChange={(e) => alterarCarreta(diaAtual.data, liderAtual.valor, c.chave, { carregamentoM: e.target.value })} className="h-11 w-full text-right" aria-label={`Carregado ${rotuloCurto} carreta ${idx + 1}`} />
                </label>
                <label className="ger-num">
                  <span>Deixado na via (m)</span>
                  <input inputMode="decimal" value={c.deixadaViaM} onChange={(e) => alterarCarreta(diaAtual.data, liderAtual.valor, c.chave, { deixadaViaM: e.target.value })} className="h-11 w-full text-right" aria-label={`Deixado ${rotuloCurto} carreta ${idx + 1}`} />
                </label>
                <button type="button" className="ger-remover" aria-label={`Remover carreta ${idx + 1}`} onClick={() => removerCarreta(diaAtual.data, liderAtual.valor, c.chave)}>
                  <IconeFechar size={16} />
                </button>
              </div>
              {c.deixadaViaM.trim() !== '' && c.carregamentoM.trim() === '' && (
                <label className="flex min-h-11 items-center gap-2 px-1 text-sm">
                  <input type="checkbox" className="h-5 w-5" checked={c.infra} onChange={(e) => alterarCarreta(diaAtual.data, liderAtual.valor, c.chave, { infra: e.target.checked })} />
                  <span>É trilho infra (a via pediu para deixar; não conta na geração)</span>
                </label>
              )}
              {(c.carregamentoM.trim() !== '' || ehInfra(c)) && (
                <div className="ger-carga" role="group" aria-label={`Dados do local da carreta ${idx + 1}`}>
                  <span className="ger-carga-tit">{ehInfra(c) ? 'Trilho infra' : 'Carregamento'}</span>
                  <label className="field">
                    <span>Sub</span>
                    <input
                      value={c.sub}
                      onChange={(e) => alterarCarreta(diaAtual.data, liderAtual.valor, c.chave, { sub: e.target.value })}
                      inputMode="numeric"
                      maxLength={20}
                      placeholder="71"
                      className="h-11 w-full"
                      aria-label={`Sub do carregamento ${rotuloCurto} carreta ${idx + 1}`}
                    />
                  </label>
                  <label className="field">
                    <span>{ehInfra(c) ? 'Km dos trilhos' : 'Km dos trilhos carregados'}</span>
                    <input
                      value={c.km}
                      onChange={(e) => alterarCarreta(diaAtual.data, liderAtual.valor, c.chave, { km: e.target.value })}
                      maxLength={60}
                      placeholder="243+900/244+600"
                      className="h-11 w-full"
                      aria-label={`Km do carregamento ${rotuloCurto} carreta ${idx + 1}`}
                    />
                  </label>
                </div>
              )}
              {perfisAbertos === c.chave && (
                <div className="ger-escolha" role="group" aria-label={`Perfis da carreta ${idx + 1}`}>
                  {maisUsados.length > 0 && (
                    <>
                      <p className="ger-escolha-rotulo">Mais usados</p>
                      <div className="ger-escolha-grupo">
                        {maisUsados.map((p) => (
                          <button key={p} type="button" aria-pressed={c.perfis.includes(p)} className={`ger-op${c.perfis.includes(p) ? ' ativo' : ''}`} onClick={() => alternarPerfil(diaAtual.data, liderAtual.valor, c, p)}>
                            {rotuloPerfil(p)}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  <p className="ger-escolha-rotulo">{maisUsados.length > 0 ? 'Outros' : 'Perfis'}</p>
                  <div className="ger-escolha-grupo">
                    {/* Um perfil antigo já gravado (TR60) continua aqui para poder ser tirado da carreta. */}
                    {[...outrosPerfis, ...c.perfis.filter((p) => !opcoesPerfis.includes(p))].map((p) => (
                      <button key={p} type="button" aria-pressed={c.perfis.includes(p)} className={`ger-op${c.perfis.includes(p) ? ' ativo' : ''}`} onClick={() => alternarPerfil(diaAtual.data, liderAtual.valor, c, p)}>
                        {rotuloPerfil(p)}
                      </button>
                    ))}
                  </div>
                  <div>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPerfisAbertos(null)}>Pronto</button>
                  </div>
                </div>
              )}
            </div>
          ))}

          <div className="ger-acoes-dia">
            <button type="button" className="btn btn-ghost h-11" onClick={() => adicionarCarreta(diaAtual.data, liderAtual.valor)}>
              <IconeMais size={16} /> Adicionar carreta
            </button>
            {indiceDia > 0 && (
              <button type="button" className="ger-copiar" onClick={() => copiarDoDiaAnterior(diaAtual.data, liderAtual.valor)}>
                Copiar local e perfis do dia anterior
              </button>
            )}
          </div>
        </div>

        <p className="ger-rodape">
          Dia: <b>{tot.carretas} {tot.carretas === 1 ? 'carreta' : 'carretas'} · {fmtInt(tot.barras)} barras · {fmt(tot.carregado)} m carregados · {fmt(tot.deixado)} m na via</b>
          {tot.infraM > 0 && <span className="block">Trilho infra (não conta na geração): {fmtInt(tot.infraBarras)} barras · {fmt(tot.infraM)} m</span>}
        </p>
      </div>
    </div>
  );
}

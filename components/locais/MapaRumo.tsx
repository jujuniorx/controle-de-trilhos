'use client';

import { EM_DESLOCAMENTO } from '@/lib/domain/cicloTrilheiro';
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as EventoPonteiro } from 'react';
import { IconeAlvo, IconeBusca, IconeMais, IconeMenos } from '@/components/icones/Icones';
import { POSICOES_MAPA, MAPA_RUMO } from '@/lib/dados/posicoesMapa';
import { buscarEstacoesOuKm, estacaoPorSigla, nomeDaEstacao, type EstacaoAchada } from '@/lib/domain/estacoes';
import { pedacosVisiveis, pontoNoMapa, tamanhoDoNivel, type VistaMapa } from '@/lib/domain/mapaRumo';
import type { EquipeNoMapa, TipoEquipe, UsoDaSigla } from '@/lib/services/mapaRumo';

const TAM = tamanhoDoNivel(0);
const NIVEL_FUNDO = MAPA_RUMO.niveis - 1;
const ROTULO_TIPO: Record<TipoEquipe, string> = { geracao: 'Geração', caminhao: 'Caminhão de solda', trilheiro: 'Trilheiro' };
const LETRA_TIPO: Record<TipoEquipe, string> = { geracao: 'G', caminhao: 'C', trilheiro: 'T' };
const REGIOES: [string, string | null][] = [
  ['Onde estão as equipes', 'EQUIPES'],
  ['Mapa inteiro', null],
  ['Usina (Triagem Paulista)', 'ZTP'],
  ['Serra · Paratinga e Evangelista', 'ZPT'],
  ['Campinas', 'ZCP'],
  ['Araraquara', 'ZAR'],
  ['Ponta Grossa', 'LUS'],
];
const fmtKm = (k: number) => k.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
/** Km da estação na lista: na busca por km diz também a distância do km digitado. */
const rotuloKm = (x: EstacaoAchada) =>
  x.km !== undefined
    ? `km ${fmtKm(x.km)}${x.distancia ? ` · a ${x.distancia.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km` : ''}`
    : x.estacao.kms[0] !== undefined
      ? `km ${fmtKm(x.estacao.kms[0])}`
      : '';
const br = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const ponto = (sigla: string | null) => {
  const p = sigla ? POSICOES_MAPA[sigla] : undefined;
  return p ? pontoNoMapa(p) : null;
};

/** Pedaços de um nível: o de borda é menor que 512, por isso a largura e a altura vêm do tamanho real do nível. */
function Pedacos({ nivel, lista }: { nivel: number; lista: { col: number; lin: number; x: number; y: number; lado: number }[] }) {
  const { w, h } = tamanhoDoNivel(nivel);
  const f = 2 ** nivel;
  return (
    <>
      {lista.map((p) => (
        <img
          key={`${nivel}-${p.col}-${p.lin}`}
          src={`/mapa-rumo/${nivel}/${p.col}_${p.lin}.webp`}
          alt=""
          draggable={false}
          className="mapa-rumo-pedaco"
          style={{ left: p.x, top: p.y, width: Math.min(MAPA_RUMO.pedaco, w - p.col * MAPA_RUMO.pedaco) * f, height: Math.min(MAPA_RUMO.pedaco, h - p.lin * MAPA_RUMO.pedaco) * f }}
        />
      ))}
    </>
  );
}

/**
 * Mapa geral da Rumo com zoom (pedaços nítidos conforme o zoom), busca de estação que leva até ela, e onde está cada
 * equipe pelo último local lançado. Arrastar, roda do mouse, pinça no celular e botões + e −.
 */
export function MapaRumo({ equipes, uso }: { equipes: EquipeNoMapa[]; uso: Record<string, UsoDaSigla[]> }) {
  const tela = useRef<HTMLDivElement>(null);
  const [caixa, setCaixa] = useState({ w: 0, h: 0 });
  const [vista, setVista] = useState<VistaMapa>({ s: 0.1, tx: 0, ty: 0 });
  const vistaRef = useRef(vista);
  vistaRef.current = vista;
  const [selecionada, setSelecionada] = useState<string | null>(null);
  const [verEquipes, setVerEquipes] = useState(true);
  const [busca, setBusca] = useState('');
  const [listaAberta, setListaAberta] = useState(false);
  const [ativo, setAtivo] = useState(0);
  const animacao = useRef<number | null>(null);

  const noMapa = useMemo(() => equipes.filter((e) => ponto(e.sigla)), [equipes]);
  const foraDoMapa = useMemo(() => equipes.filter((e) => !ponto(e.sigla)), [equipes]);
  const resultados = useMemo(() => (busca.trim() ? buscarEstacoesOuKm(busca, 8).filter((x) => POSICOES_MAPA[x.estacao.sigla]) : []), [busca]);

  const parar = () => {
    if (animacao.current) cancelAnimationFrame(animacao.current);
    animacao.current = null;
  };
  const voar = useCallback((alvo: VistaMapa) => {
    parar();
    const de = vistaRef.current;
    const t0 = performance.now();
    const passo = (t: number) => {
      const k = Math.min(1, (t - t0) / 650);
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      setVista({ s: de.s + (alvo.s - de.s) * e, tx: de.tx + (alvo.tx - de.tx) * e, ty: de.ty + (alvo.ty - de.ty) * e });
      animacao.current = k < 1 ? requestAnimationFrame(passo) : null;
    };
    animacao.current = requestAnimationFrame(passo);
  }, []);
  const centrar = useCallback((x: number, y: number, s: number) => ({ s, tx: caixa.w / 2 - x * s, ty: caixa.h / 2 - y * s }), [caixa]);
  const caber = useCallback(
    (x0: number, y0: number, x1: number, y1: number) => {
      const s = Math.min(caixa.w / (x1 - x0), caixa.h / (y1 - y0));
      return centrar((x0 + x1) / 2, (y0 + y1) / 2, s);
    },
    [caixa, centrar],
  );
  const vistaEquipes = useCallback(() => {
    const ps = noMapa.map((e) => ponto(e.sigla)!);
    if (!ps.length) return caber(0, 0, TAM.w, TAM.h);
    const xs = ps.map((p) => p.x);
    const ys = ps.map((p) => p.y);
    return caber(Math.min(...xs) - 500, Math.min(...ys) - 500, Math.max(...xs) + 500, Math.max(...ys) + 350);
  }, [noMapa, caber]);

  // Tamanho da tela do mapa; a primeira vista mostra onde estão as equipes.
  useEffect(() => {
    const el = tela.current;
    if (!el) return;
    const obs = new ResizeObserver(([e]) => setCaixa({ w: e!.contentRect.width, h: e!.contentRect.height }));
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  const iniciado = useRef(false);
  useEffect(() => {
    if (!caixa.w || iniciado.current) return;
    iniciado.current = true;
    setVista(vistaEquipes());
  }, [caixa, vistaEquipes]);

  const zoomEm = (cx: number, cy: number, fator: number) => {
    parar();
    setVista((v) => {
      const s = Math.min(3, Math.max(0.02, v.s * fator));
      return { s, tx: cx - (cx - v.tx) * (s / v.s), ty: cy - (cy - v.ty) * (s / v.s) };
    });
  };

  // Arrastar e pinça (dois dedos).
  const toques = useRef(new Map<number, { x: number; y: number }>());
  const distancia = useRef(0);
  const [arrastando, setArrastando] = useState(false);
  const aoApertar = (e: EventoPonteiro) => {
    if ((e.target as HTMLElement).closest('button')) return;
    parar();
    e.currentTarget.setPointerCapture(e.pointerId);
    toques.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setArrastando(true);
    if (toques.current.size === 2) {
      const [a, b] = [...toques.current.values()];
      distancia.current = Math.hypot(a!.x - b!.x, a!.y - b!.y);
    }
  };
  const aoMover = (e: EventoPonteiro) => {
    const antes = toques.current.get(e.pointerId);
    if (!antes) return;
    toques.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (toques.current.size === 2) {
      const [a, b] = [...toques.current.values()];
      const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      const r = tela.current!.getBoundingClientRect();
      if (distancia.current) zoomEm((a!.x + b!.x) / 2 - r.left, (a!.y + b!.y) / 2 - r.top, d / distancia.current);
      distancia.current = d;
      return;
    }
    setVista((v) => ({ ...v, tx: v.tx + e.clientX - antes.x, ty: v.ty + e.clientY - antes.y }));
  };
  const aoSoltar = (e: EventoPonteiro) => {
    toques.current.delete(e.pointerId);
    if (toques.current.size < 2) distancia.current = 0;
    if (!toques.current.size) setArrastando(false);
  };
  useEffect(() => {
    const el = tela.current;
    if (!el) return;
    // Roda do mouse: precisa ser não passivo para não rolar a página junto.
    const roda = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomEm(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015));
    };
    el.addEventListener('wheel', roda, { passive: false });
    return () => el.removeEventListener('wheel', roda);
  }, []);

  const escolher = (sigla: string) => {
    const p = ponto(sigla);
    if (!p) return;
    setSelecionada(sigla);
    setBusca('');
    setListaAberta(false);
    voar(centrar(p.x, p.y, 0.9));
  };
  const irPara = (sigla: string | null) => {
    if (sigla === 'EQUIPES') return voar(vistaEquipes());
    if (!sigla) return voar(caber(0, 0, TAM.w, TAM.h));
    const p = ponto(sigla);
    if (p) voar(centrar(p.x, p.y, 0.35));
  };

  const { nivel, pedacos } = caixa.w ? pedacosVisiveis(vista, caixa.w, caixa.h) : { nivel: NIVEL_FUNDO, pedacos: [] };
  const fundo = useMemo(() => pedacosVisiveis({ s: 1 / 2 ** NIVEL_FUNDO, tx: 0, ty: 0 }, TAM.w, TAM.h).pedacos, []);
  const estacao = selecionada ? estacaoPorSigla(selecionada) : null;
  const pSel = ponto(selecionada);
  const aqui = selecionada ? equipes.filter((e) => e.sigla === selecionada) : [];

  return (
    <div className="mapa-rumo">
      <div className="mapa-rumo-barra">
        <div className="mapa-rumo-busca local-campo">
          <IconeBusca size={18} aria-hidden="true" />
          <input
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
              setListaAberta(true);
              setAtivo(0);
            }}
            onFocus={() => setListaAberta(true)}
            onBlur={() => setTimeout(() => setListaAberta(false), 150)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && resultados[ativo]) escolher(resultados[ativo]!.estacao.sigla);
              if (e.key === 'Escape') setListaAberta(false);
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                setAtivo((a) => (a + (e.key === 'ArrowDown' ? 1 : resultados.length - 1)) % Math.max(1, resultados.length));
              }
            }}
            className="h-12 w-full"
            placeholder="Buscar por sigla, nome ou km (ex.: rio claro, ZOI, 243+900)"
            aria-label="Buscar estação no mapa"
            role="combobox"
            aria-expanded={listaAberta && resultados.length > 0}
            aria-controls="mapa-rumo-resultados"
            autoComplete="off"
          />
          {listaAberta && busca.trim() && (
            <ul id="mapa-rumo-resultados" role="listbox" className="local-opcoes estacao-opcoes">
              {resultados.length === 0 && <li className="local-aviso px-3 py-2">Nenhuma estação com esse nome ou perto desse km.</li>}
              {resultados.map((x, i) => (
                <li key={x.estacao.sigla} role="option" aria-selected={i === ativo}>
                  <button type="button" className="estacao-opcao" onMouseDown={(ev) => ev.preventDefault()} onClick={() => escolher(x.estacao.sigla)}>
                    <b>{x.estacao.sigla}</b>
                    <span>{nomeDaEstacao(x.estacao)}</span>
                    <small>{rotuloKm(x)}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button type="button" role="switch" aria-checked={verEquipes} className="mapa-rumo-chave" onClick={() => setVerEquipes((v) => !v)}>
          <i aria-hidden="true" />
          Equipes hoje
        </button>
      </div>
      <div className="mapa-rumo-regioes">
        {REGIOES.map(([rotulo, sigla]) => (
          <button key={rotulo} type="button" className="mapa-rumo-regiao" onClick={() => irPara(sigla)}>
            {rotulo}
          </button>
        ))}
      </div>

      <div className="mapa-rumo-corpo">
        <div
          ref={tela}
          className={`mapa-rumo-tela${arrastando ? ' arrastando' : ''}${vista.s < 0.14 ? ' longe' : ''}`}
          onPointerDown={aoApertar}
          onPointerMove={aoMover}
          onPointerUp={aoSoltar}
          onPointerCancel={aoSoltar}
          aria-label="Mapa geral da Rumo"
          role="application"
        >
          <div className="mapa-rumo-camada" style={{ transform: `translate(${vista.tx}px, ${vista.ty}px) scale(${vista.s})`, ['--inv' as string]: 1 / vista.s }}>
            <div className="mapa-rumo-folha" style={{ width: TAM.w, height: TAM.h }} />
            <Pedacos nivel={NIVEL_FUNDO} lista={fundo} />
            {nivel < NIVEL_FUNDO && <Pedacos nivel={nivel} lista={pedacos} />}
            {pSel && <div className="mapa-rumo-alvo" style={{ left: pSel.x, top: pSel.y }} />}
            {verEquipes &&
              noMapa.map((e) => {
                const p = ponto(e.sigla)!;
                return (
                  <button key={`${e.tipo}-${e.nome}`} type="button" className={`mapa-rumo-marca ${e.tipo}`} style={{ left: p.x, top: p.y }} onClick={() => escolher(e.sigla!)}>
                    <span className="mapa-rumo-pino">
                      <b>{LETRA_TIPO[e.tipo]}</b>
                      <span>
                        {e.nome} <em>{e.sigla}</em>
                      </span>
                    </span>
                  </button>
                );
              })}
          </div>
          <div className="mapa-rumo-zoom">
            <button type="button" aria-label="Aproximar" onClick={() => zoomEm(caixa.w / 2, caixa.h / 2, 1.5)}>
              <IconeMais size={20} aria-hidden="true" />
            </button>
            <button type="button" aria-label="Afastar" onClick={() => zoomEm(caixa.w / 2, caixa.h / 2, 1 / 1.5)}>
              <IconeMenos size={20} aria-hidden="true" />
            </button>
          </div>
          <div className="mapa-rumo-legenda" aria-hidden="true">
            <span><i className="geracao" />Geração</span>
            <span><i className="caminhao" />Caminhões de solda</span>
            <span><i className="trilheiro" />Trilheiros</span>
          </div>
        </div>

        <aside className="mapa-rumo-lado">
          <section className="card">
            <h2 className="mapa-rumo-titulo">Estação</h2>
            {!estacao && <p className="text-sm text-ink-muted">Busque uma estação ou toque numa equipe para ver onde fica.</p>}
            {estacao && (
              <>
                <p className="mapa-rumo-sigla">{estacao.sigla}</p>
                <p className="mapa-rumo-nome">{nomeDaEstacao(estacao)}</p>
                <p className="text-sm text-ink-muted">
                  {estacao.kms.length ? estacao.kms.map((k) => `km ${fmtKm(k)}`).join(' · ') : 'km não informado no mapa'}
                  {estacao.kms.length > 1 ? ' (junção: um km por ramal)' : ''}
                </p>
                {aqui.length > 0 && <p className="mt-2 text-sm">Agora: {aqui.map((e) => `${e.nome} (${ROTULO_TIPO[e.tipo]})`).join(', ')}</p>}
                <h3 className="mapa-rumo-titulo mt-4">Últimas vezes no sistema</h3>
                {(uso[estacao.sigla] ?? []).length === 0 && <p className="text-sm text-ink-muted">Nenhum lançamento com esta sigla nos últimos 120 dias.</p>}
                <ul className="mapa-rumo-uso">
                  {(uso[estacao.sigla] ?? []).map((u, i) => (
                    <li key={i}>
                      <b>{br(u.data)}</b>
                      {u.quem}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
          <section className="card">
            <h2 className="mapa-rumo-titulo">Onde está cada um</h2>
            <div className="mapa-rumo-equipes">
              {noMapa.map((e) => (
                <button key={`${e.tipo}-${e.nome}`} type="button" onClick={() => escolher(e.sigla!)}>
                  <i className={e.tipo} aria-hidden="true" />
                  <span>
                    <b>{e.nome}</b> · {ROTULO_TIPO[e.tipo]}
                  </span>
                  <small>
                    {e.sigla} · {br(e.data)}
                  </small>
                </button>
              ))}
              {foraDoMapa.map((e) => (
                <p key={`${e.tipo}-${e.nome}`} className="mapa-rumo-fora">
                  <IconeAlvo size={14} aria-hidden="true" /> <b>{e.nome}</b> · {e.local === EM_DESLOCAMENTO ? `em deslocamento (${br(e.data)})` : `local "${e.local}" (${br(e.data)}) não está no mapa da Rumo`}
                </p>
              ))}
              {equipes.length === 0 && <p className="text-sm text-ink-muted">Nenhum local lançado nos últimos 45 dias.</p>}
            </div>
          </section>
        </aside>
      </div>
      <p className="mapa-rumo-nota">Mapa geral da Rumo (PCM-DVP-GR001 rev. 04, atualizado em dez/2023). Documento interno: só aparece para quem entrou no sistema.</p>
    </div>
  );
}

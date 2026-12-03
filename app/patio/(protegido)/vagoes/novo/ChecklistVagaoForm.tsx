'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { IconeAlerta, IconeCheck, IconeFechar, IconeMais } from '@/components/icones/Icones';
import { MARCAS, MARCA_LABEL, PERFIS } from '@/lib/validation/recebimento';
import { COMPRIMENTOS_VAGAO, METROS_BARRA_VAGAO, ORIGENS_VAGAO } from '@/lib/validation/vagao';
import { criarChecklistVagaoAction } from '../actions';

type Marca = (typeof MARCAS)[number];
type Origem = (typeof ORIGENS_VAGAO)[number];

interface Linha {
  id: number;
  perfil: string;
  marca: Marca | '';
  fabricanteOutro: string;
  lisa: string;
  tala: string;
  /** Comprimento da barra em metros, como texto ("24", "22,5"); vazio só quando escolheu "Outro" e não digitou. */
  comprimento?: string;
  /** Escolheu "Outro": mostra o campo para digitar. */
  comprOutro?: boolean;
}
interface Vagao {
  id: number;
  placa: string;
  linhas: Linha[];
}
interface Carga {
  id: number;
  vagoes: Vagao[];
}
interface Rascunho {
  data: string;
  origem: Origem | '';
  nf: string;
  responsavel: string;
  observacao: string;
  cargas: Carga[];
}

/** Os dois perfis da folha ficam à vista; os outros ficam no "Outro". */
const PERFIS_FOLHA = ['TR60', 'TR68'] as const;
const OUTROS_PERFIS = PERFIS.filter((p) => !(PERFIS_FOLHA as readonly string[]).includes(p));
const CHAVE_RASCUNHO = 'patio-checklist-vagao-rascunho';

const fmt = (n: number) => n.toLocaleString('pt-BR');
const ordinal = (n: number) => `${n}ª carga`;
const num = (v: string) => {
  const n = parseInt(v.replace(/\D/g, '') || '0', 10);
  return Number.isFinite(n) ? Math.min(999, n) : 0;
};
const barrasLinha = (l: Linha) => num(l.lisa) + num(l.tala);
/** Comprimento da barra da linha (rascunhos antigos não têm o campo: 24 m). */
const comprLinha = (l: Linha): number => {
  if (l.comprimento === undefined) return METROS_BARRA_VAGAO;
  const n = Number(l.comprimento.trim().replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
const metrosLinha = (l: Linha) => barrasLinha(l) * comprLinha(l);
const metrosVagao = (v: Vagao) => v.linhas.reduce((a, l) => a + metrosLinha(l), 0);
const metrosCarga = (c: Carga) => c.vagoes.reduce((a, v) => a + metrosVagao(v), 0);
const fmtM = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const barrasVagao = (v: Vagao) => v.linhas.reduce((a, l) => a + barrasLinha(l), 0);
const barrasCarga = (c: Carga) => c.vagoes.reduce((a, v) => a + barrasVagao(v), 0);
const nomeMarca = (l: Linha) => (l.marca === 'OUTROS' ? l.fabricanteOutro.trim() || 'Outros' : l.marca ? MARCA_LABEL[l.marca] : '—');

function hojeLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function dataBr(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

/** Erros da folha, cada um dizendo onde está ("1ª carga, vagão 2: ..."). */
function validar(r: Rascunho): string[] {
  const erros: string[] = [];
  if (!r.data) erros.push('Informe a data.');
  if (!r.origem) erros.push('Escolha a origem (ZSO ou LSE).');
  if (r.responsavel.trim().length < 3) erros.push('Informe quem está preenchendo.');
  const placas = new Map<string, string>();
  r.cargas.forEach((c, ci) => {
    if (c.vagoes.length === 0) erros.push(`${ordinal(ci + 1)}: adicione ao menos um vagão.`);
    c.vagoes.forEach((v, vi) => {
      const onde = `${ordinal(ci + 1)}, vagão ${vi + 1}`;
      const placa = v.placa.trim().replace(/\s+/g, ' ').toLocaleUpperCase('pt-BR');
      if (!placa) erros.push(`${onde}: informe a placa do vagão.`);
      else if (placas.has(placa)) erros.push(`${onde}: o vagão ${placa} já foi lançado (${placas.get(placa)}).`);
      else placas.set(placa, onde);
      if (v.linhas.length === 0) erros.push(`${onde}: adicione ao menos uma linha.`);
      v.linhas.forEach((l, li) => {
        const ondeL = `${onde}, linha ${li + 1}`;
        if (!l.perfil) erros.push(`${ondeL}: escolha o perfil.`);
        if (!l.marca) erros.push(`${ondeL}: escolha a marca.`);
        if (l.marca === 'OUTROS' && !l.fabricanteOutro.trim()) erros.push(`${ondeL}: informe o nome do fabricante.`);
        if (barrasLinha(l) < 1) erros.push(`${ondeL}: informe as barras lisas ou as talas.`);
        const cm = comprLinha(l);
        if (!(cm >= 1 && cm <= 30)) erros.push(`${ondeL}: informe o comprimento da barra (entre 1 e 30 m).`);
      });
    });
  });
  return erros;
}

export function ChecklistVagaoForm() {
  const proximo = useRef(1);
  const novoId = () => ++proximo.current;
  const linhaNova = (base?: Linha): Linha => ({ id: novoId(), perfil: base?.perfil ?? 'TR68', marca: base?.marca ?? '', fabricanteOutro: base?.fabricanteOutro ?? '', lisa: '', tala: '', comprimento: base?.comprimento ?? '24', comprOutro: base?.comprOutro ?? false });
  const vagaoNovo = (base?: Linha): Vagao => ({ id: novoId(), placa: '', linhas: [linhaNova(base)] });

  const [r, setR] = useState<Rascunho>(() => ({ data: '', origem: '', nf: '', responsavel: '', observacao: '', cargas: [{ id: 1, vagoes: [{ id: 2, placa: '', linhas: [{ id: 3, perfil: 'TR68', marca: '', fabricanteOutro: '', lisa: '', tala: '', comprimento: '24' }] }] }] }));
  const [cargaAberta, setCargaAberta] = useState<number>(1);
  const [etapa, setEtapa] = useState<'editar' | 'revisar' | 'enviado'>('editar');
  const [erros, setErros] = useState<string[]>([]);
  const [erroEnvio, setErroEnvio] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [vagoesEnviados, setVagoesEnviados] = useState(0);
  const carregado = useRef(false);

  // Rascunho no aparelho: se a tela fechar no meio, nada se perde.
  useEffect(() => {
    proximo.current = 10;
    try {
      const salvo = localStorage.getItem(CHAVE_RASCUNHO);
      if (salvo) {
        const x = JSON.parse(salvo) as Rascunho;
        if (Array.isArray(x.cargas) && x.cargas.length > 0) {
          const maiorId = Math.max(...x.cargas.flatMap((c) => [c.id, ...c.vagoes.flatMap((v) => [v.id, ...v.linhas.map((l) => l.id)])]));
          proximo.current = maiorId + 1;
          setR({ ...x, data: x.data || hojeLocal() });
          setCargaAberta(x.cargas[x.cargas.length - 1].id);
          carregado.current = true;
          return;
        }
      }
    } catch {
      // sem rascunho
    }
    setR((a) => ({ ...a, data: a.data || hojeLocal() }));
    carregado.current = true;
  }, []);
  useEffect(() => {
    if (!carregado.current || etapa === 'enviado') return;
    try {
      localStorage.setItem(CHAVE_RASCUNHO, JSON.stringify(r));
    } catch {
      // armazenamento indisponível: segue sem rascunho
    }
  }, [r, etapa]);

  const mudarCabecalho = (patch: Partial<Omit<Rascunho, 'cargas'>>) => setR((a) => ({ ...a, ...patch }));
  const mudarCargas = (fn: (cs: Carga[]) => Carga[]) => setR((a) => ({ ...a, cargas: fn(a.cargas) }));
  const mudarVagao = (cargaId: number, vagaoId: number, fn: (v: Vagao) => Vagao) =>
    mudarCargas((cs) => cs.map((c) => (c.id === cargaId ? { ...c, vagoes: c.vagoes.map((v) => (v.id === vagaoId ? fn(v) : v)) } : c)));
  const mudarLinha = (cargaId: number, vagaoId: number, linhaId: number, patch: Partial<Linha>) =>
    mudarVagao(cargaId, vagaoId, (v) => ({ ...v, linhas: v.linhas.map((l) => (l.id === linhaId ? { ...l, ...patch } : l)) }));

  const ultimaLinha = (): Linha | undefined => {
    const c = r.cargas[r.cargas.length - 1];
    const v = c?.vagoes[c.vagoes.length - 1];
    return v?.linhas[v.linhas.length - 1];
  };

  function adicionarCarga() {
    const nova: Carga = { id: novoId(), vagoes: [vagaoNovo(ultimaLinha())] };
    mudarCargas((cs) => [...cs, nova]);
    setCargaAberta(nova.id);
  }

  const totalBarras = r.cargas.reduce((a, c) => a + barrasCarga(c), 0);
  const totalLisas = r.cargas.reduce((a, c) => a + c.vagoes.reduce((b, v) => b + v.linhas.reduce((x, l) => x + num(l.lisa), 0), 0), 0);
  const totalTalas = totalBarras - totalLisas;
  const totalVagoes = r.cargas.reduce((a, c) => a + c.vagoes.length, 0);
  const totalMetros = r.cargas.reduce((a, c) => a + metrosCarga(c), 0);

  function revisar() {
    const e = validar(r);
    setErros(e);
    setErroEnvio('');
    if (e.length === 0) {
      setEtapa('revisar');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  async function enviar() {
    setErroEnvio('');
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setErroEnvio('Sem conexão. O checklist continua salvo no aparelho. Tente de novo quando o sinal voltar.');
      return;
    }
    setEnviando(true);
    try {
      const res = await criarChecklistVagaoAction({
        data: r.data,
        origem: r.origem,
        numeroDocumento: r.nf.trim() || undefined,
        responsavelPatio: r.responsavel,
        observacao: r.observacao.trim() || undefined,
        cargas: r.cargas.map((c) => ({
          vagoes: c.vagoes.map((v) => ({
            vagao: v.placa,
            linhas: v.linhas.map((l) => ({
              perfil: l.perfil,
              marca: l.marca,
              ...(l.marca === 'OUTROS' ? { fabricanteOutro: l.fabricanteOutro.trim() } : {}),
              lisa: num(l.lisa),
              tala: num(l.tala),
              comprimento: comprLinha(l),
            })),
          })),
        })),
      });
      if (!res.ok) {
        setErroEnvio(res.erro ?? 'Não foi possível registrar o checklist.');
        return;
      }
      try {
        localStorage.removeItem(CHAVE_RASCUNHO);
      } catch {
        // nada
      }
      setVagoesEnviados(res.vagoes ?? totalVagoes);
      setEtapa('enviado');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setErroEnvio('Sem conexão. O checklist continua salvo no aparelho. Tente de novo quando o sinal voltar.');
    } finally {
      setEnviando(false);
    }
  }

  function novoChecklist() {
    const l: Linha = { id: novoId(), perfil: 'TR68', marca: '', fabricanteOutro: '', lisa: '', tala: '', comprimento: '24' };
    const c: Carga = { id: novoId(), vagoes: [{ id: novoId(), placa: '', linhas: [l] }] };
    setR({ data: hojeLocal(), origem: r.origem, nf: '', responsavel: r.responsavel, observacao: '', cargas: [c] });
    setCargaAberta(c.id);
    setErros([]);
    setEtapa('editar');
  }

  if (etapa === 'enviado') {
    return (
      <div className="chk-enviado card mt-4" role="status">
        <span className="chk-enviado-ico" aria-hidden="true"><IconeCheck size={28} /></span>
        <p className="chk-enviado-titulo">Checklist enviado</p>
        <p className="text-ink-muted">
          {vagoesEnviados} {vagoesEnviados === 1 ? 'vagão foi registrado' : 'vagões foram registrados'} e {vagoesEnviados === 1 ? 'está' : 'estão'} na conferência do Administrativo.
        </p>
        <div className="chk-enviado-acoes">
          <button type="button" className="btn btn-primary" onClick={novoChecklist}>Novo checklist</button>
          <Link href="/patio" className="btn btn-secondary">Voltar ao início</Link>
        </div>
      </div>
    );
  }

  if (etapa === 'revisar') {
    return (
      <div className="mt-4 space-y-4">
        <div>
          <h2 className="chk-titulo">Confira o checklist</h2>
          <p className="text-sm text-ink-muted">
            {dataBr(r.data)} · Origem {r.origem} · {r.responsavel.trim()}
            {r.nf.trim() ? ` · NF ${r.nf.trim()}` : ''}
          </p>
        </div>
        <div className="card chk-folha">
          <table>
            <thead>
              <tr>
                <th>Carga</th>
                <th>Vagão</th>
                <th>Perfil</th>
                <th>Marca</th>
                <th className="n">Barra</th>
                <th className="n">Lisa</th>
                <th className="n">Tala</th>
                <th className="n">Metros</th>
              </tr>
            </thead>
            <tbody>
              {r.cargas.map((c, ci) => {
                const linhasCarga = c.vagoes.reduce((a, v) => a + v.linhas.length, 0);
                let primeiraDaCarga = true;
                return c.vagoes.map((v, vi) =>
                  v.linhas.map((l, li) => {
                    const celulaCarga = primeiraDaCarga ? (
                      <td className="chk-folha-carga" rowSpan={linhasCarga}>{ordinal(ci + 1)}</td>
                    ) : null;
                    primeiraDaCarga = false;
                    const fimVagao = li === v.linhas.length - 1;
                    const fimCarga = fimVagao && vi === c.vagoes.length - 1;
                    return (
                      <tr key={`${c.id}-${v.id}-${l.id}`} className={fimCarga ? 'fim-carga' : fimVagao ? 'fim-vagao' : undefined}>
                        {celulaCarga}
                        <td>{li === 0 ? <span className="chk-placa">{v.placa.trim().toLocaleUpperCase('pt-BR')}</span> : null}</td>
                        <td>{l.perfil}</td>
                        <td>{nomeMarca(l)}</td>
                        <td className="n">{fmtM(comprLinha(l))} m</td>
                        <td className="n">{num(l.lisa)}</td>
                        <td className="n">{num(l.tala)}</td>
                        <td className="n">{fmtM(metrosLinha(l))}</td>
                      </tr>
                    );
                  }),
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={5}>
                  Total · {r.cargas.length} {r.cargas.length === 1 ? 'carga' : 'cargas'} · {totalVagoes} {totalVagoes === 1 ? 'vagão' : 'vagões'}
                </td>
                <td className="n">{fmt(totalLisas)}</td>
                <td className="n">{fmt(totalTalas)}</td>
                <td className="n">{fmtM(totalMetros)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        {r.observacao.trim() && <p className="text-sm text-ink-muted">Observação: {r.observacao.trim()}</p>}
        {erroEnvio && (
          <p className="erro-campo" role="alert">
            <IconeAlerta size={18} aria-hidden="true" />
            {erroEnvio}
          </p>
        )}
        <div className="chk-revisar-acoes">
          <button type="button" className="btn btn-secondary" onClick={() => setEtapa('editar')} disabled={enviando}>Voltar e corrigir</button>
          <button type="button" className="btn btn-primary" onClick={enviar} disabled={enviando}>
            {enviando ? 'Enviando…' : 'Enviar para conferência'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-4 chk">
      <section className="card chk-cab" aria-label="Dados da folha">
        <div className="field">
          <label htmlFor="chk-data">Data</label>
          <input id="chk-data" type="date" className="h-11" value={r.data} onChange={(e) => mudarCabecalho({ data: e.target.value })} />
        </div>
        <div className="field">
          <span className="field-label" id="chk-origem-rotulo">Origem</span>
          <div className="chk-seg" role="radiogroup" aria-labelledby="chk-origem-rotulo">
            {ORIGENS_VAGAO.map((o) => (
              <button key={o} type="button" role="radio" aria-checked={r.origem === o} className={r.origem === o ? 'ativo' : undefined} onClick={() => mudarCabecalho({ origem: o })}>
                {o}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label htmlFor="chk-resp">Quem está preenchendo</label>
          <input id="chk-resp" className="h-11" value={r.responsavel} onChange={(e) => mudarCabecalho({ responsavel: e.target.value })} autoComplete="name" />
        </div>
        <div className="field">
          <label htmlFor="chk-nf">Nota fiscal (opcional)</label>
          <input id="chk-nf" className="h-11" inputMode="numeric" value={r.nf} onChange={(e) => mudarCabecalho({ nf: e.target.value })} />
        </div>
      </section>

      {r.cargas.map((c, ci) => {
        const aberta = c.id === cargaAberta;
        const barras = barrasCarga(c);
        const resumo = `${c.vagoes.length} ${c.vagoes.length === 1 ? 'vagão' : 'vagões'} · ${fmt(barras)} barras · ${fmtM(metrosCarga(c))} m`;
        if (!aberta) {
          return (
            <section key={c.id} className="card chk-carga-fechada" aria-label={ordinal(ci + 1)}>
              <div className="chk-carga-fechada-info">
                <span className="chk-carga-nome">{ordinal(ci + 1)}</span>
                <span className="chk-placas">
                  {c.vagoes.map((v) => (
                    <span key={v.id} className="chk-placa">{v.placa.trim().toLocaleUpperCase('pt-BR') || 'Sem placa'}</span>
                  ))}
                </span>
              </div>
              <span className="chk-carga-tot">{resumo}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCargaAberta(c.id)}>Abrir</button>
            </section>
          );
        }
        return (
          <section key={c.id} className="card chk-carga" aria-label={ordinal(ci + 1)}>
            <div className="chk-carga-cab">
              <span className="chk-carga-nome">{ordinal(ci + 1)}</span>
              <span className="chk-carga-tot">{resumo}</span>
              {r.cargas.length > 1 && (
                <button
                  type="button"
                  className="chk-remover-texto"
                  onClick={() => {
                    const resto = r.cargas.filter((x) => x.id !== c.id);
                    mudarCargas(() => resto);
                    setCargaAberta(resto[resto.length - 1].id);
                  }}
                >
                  Remover carga
                </button>
              )}
            </div>

            {c.vagoes.map((v, vi) => (
              <div key={v.id} className="chk-vagao">
                <div className="chk-vagao-cab">
                  <div className="field">
                    <label htmlFor={`chk-placa-${v.id}`}>Vagão {vi + 1}</label>
                    <input
                      id={`chk-placa-${v.id}`}
                      className="h-11 chk-input-placa"
                      placeholder="Ex.: PER-355073-7"
                      autoCapitalize="characters"
                      autoCorrect="off"
                      spellCheck={false}
                      value={v.placa}
                      onChange={(e) => mudarVagao(c.id, v.id, (x) => ({ ...x, placa: e.target.value.toLocaleUpperCase('pt-BR') }))}
                    />
                  </div>
                  <span className="chk-vagao-tot">{fmt(barrasVagao(v))} barras · {fmtM(metrosVagao(v))} m</span>
                  {c.vagoes.length > 1 && (
                    <button
                      type="button"
                      className="chk-remover-texto"
                      onClick={() => mudarCargas((cs) => cs.map((x) => (x.id === c.id ? { ...x, vagoes: x.vagoes.filter((y) => y.id !== v.id) } : x)))}
                    >
                      Remover vagão
                    </button>
                  )}
                </div>

                <div className="chk-linhas">
                  <div className="chk-linha chk-linha-cab" aria-hidden="true">
                    <span>Perfil</span>
                    <span>Marca</span>
                    <span>Lisa</span>
                    <span>Tala</span>
                    <span></span>
                  </div>
                  {v.linhas.map((l, li) => {
                    const ehOutro = Boolean(l.perfil) && !(PERFIS_FOLHA as readonly string[]).includes(l.perfil);
                    const rotulo = `vagão ${vi + 1}, linha ${li + 1}`;
                    return (
                      <div key={l.id} className="chk-linha">
                        <div className="chk-perfil">
                          <div className="chk-seg" role="radiogroup" aria-label={`Perfil, ${rotulo}`}>
                            {PERFIS_FOLHA.map((p) => (
                              <button key={p} type="button" role="radio" aria-checked={l.perfil === p} className={l.perfil === p ? 'ativo' : undefined} onClick={() => mudarLinha(c.id, v.id, l.id, { perfil: p })}>
                                {p}
                              </button>
                            ))}
                            <button type="button" role="radio" aria-checked={ehOutro} className={ehOutro ? 'ativo' : undefined} onClick={() => mudarLinha(c.id, v.id, l.id, { perfil: ehOutro ? l.perfil : OUTROS_PERFIS[OUTROS_PERFIS.length - 1] })}>
                              {ehOutro ? l.perfil : 'Outro'}
                            </button>
                          </div>
                          {ehOutro && (
                            <select aria-label={`Outro perfil, ${rotulo}`} className="h-11" value={l.perfil} onChange={(e) => mudarLinha(c.id, v.id, l.id, { perfil: e.target.value })}>
                              {OUTROS_PERFIS.map((p) => (
                                <option key={p} value={p}>{p}</option>
                              ))}
                            </select>
                          )}
                        </div>
                        <div className="chk-marca">
                          <select aria-label={`Marca, ${rotulo}`} className="h-11" value={l.marca} onChange={(e) => mudarLinha(c.id, v.id, l.id, { marca: e.target.value as Marca })}>
                            <option value="" disabled>Marca</option>
                            {MARCAS.map((m) => (
                              <option key={m} value={m}>{m === 'OUTROS' ? 'Outros' : MARCA_LABEL[m]}</option>
                            ))}
                          </select>
                          {l.marca === 'OUTROS' && (
                            <input className="h-11" placeholder="Nome do fabricante" aria-label={`Fabricante, ${rotulo}`} value={l.fabricanteOutro} onChange={(e) => mudarLinha(c.id, v.id, l.id, { fabricanteOutro: e.target.value })} />
                          )}
                        </div>
                        <label className="chk-num">
                          <span>Lisa</span>
                          <input inputMode="numeric" pattern="[0-9]*" placeholder="0" className="h-11" aria-label={`Barras lisas, ${rotulo}`} value={l.lisa} onChange={(e) => mudarLinha(c.id, v.id, l.id, { lisa: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
                        </label>
                        <label className="chk-num">
                          <span>Tala</span>
                          <input inputMode="numeric" pattern="[0-9]*" placeholder="0" className="h-11" aria-label={`Talas, ${rotulo}`} value={l.tala} onChange={(e) => mudarLinha(c.id, v.id, l.id, { tala: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
                        </label>
                        {v.linhas.length > 1 ? (
                          <button type="button" className="chk-remover" aria-label={`Remover linha ${li + 1} do vagão ${vi + 1}`} onClick={() => mudarVagao(c.id, v.id, (x) => ({ ...x, linhas: x.linhas.filter((y) => y.id !== l.id) }))}>
                            <IconeFechar size={16} />
                          </button>
                        ) : (
                          <span aria-hidden="true"></span>
                        )}
                        <div className="chk-compr" role="radiogroup" aria-label={`Comprimento da barra, ${rotulo}`}>
                          <span className="chk-compr-rotulo">Barra de</span>
                          {COMPRIMENTOS_VAGAO.map((m) => {
                            const ativo = !l.comprOutro && comprLinha(l) === m;
                            return (
                              <button key={m} type="button" role="radio" aria-checked={ativo} className={ativo ? 'ativo' : undefined} onClick={() => mudarLinha(c.id, v.id, l.id, { comprimento: String(m), comprOutro: false })}>
                                {m} m
                              </button>
                            );
                          })}
                          <button type="button" role="radio" aria-checked={Boolean(l.comprOutro)} className={l.comprOutro ? 'ativo' : undefined} onClick={() => mudarLinha(c.id, v.id, l.id, { comprOutro: true, comprimento: '' })}>
                            Outro
                          </button>
                          {l.comprOutro && (
                            <input inputMode="decimal" placeholder="Ex.: 18" className="h-11 chk-compr-outro" aria-label={`Outro comprimento em metros, ${rotulo}`} value={l.comprimento ?? ''} onChange={(e) => mudarLinha(c.id, v.id, l.id, { comprimento: e.target.value.replace(/[^\d,.]/g, '').slice(0, 5) })} />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <button type="button" className="chk-add" onClick={() => mudarVagao(c.id, v.id, (x) => ({ ...x, linhas: [...x.linhas, linhaNova(x.linhas[x.linhas.length - 1])] }))}>
                  <IconeMais size={16} /> Adicionar perfil ou marca
                </button>
              </div>
            ))}

            <button
              type="button"
              className="btn btn-ghost w-full"
              onClick={() => {
                const ult = c.vagoes[c.vagoes.length - 1];
                mudarCargas((cs) => cs.map((x) => (x.id === c.id ? { ...x, vagoes: [...x.vagoes, vagaoNovo(ult?.linhas[ult.linhas.length - 1])] } : x)));
              }}
            >
              <IconeMais size={18} /> Adicionar vagão nesta carga
            </button>
          </section>
        );
      })}

      <button type="button" className="btn btn-ghost w-full" onClick={adicionarCarga}>
        <IconeMais size={18} /> Nova carga
      </button>

      <div className="field">
        <label htmlFor="chk-obs">Observação (opcional)</label>
        <input id="chk-obs" className="h-11" maxLength={500} value={r.observacao} onChange={(e) => mudarCabecalho({ observacao: e.target.value })} />
      </div>

      {erros.length > 0 && (
        <div className="chk-erros" role="alert">
          <p className="erro-campo">
            <IconeAlerta size={18} aria-hidden="true" />
            Falta arrumar {erros.length === 1 ? '1 item' : `${erros.length} itens`}:
          </p>
          <ul>
            {erros.slice(0, 8).map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="chk-base">
        <div className="chk-base-tots" aria-live="polite">
          <div><b>{fmt(totalBarras)}</b><small>Barras</small></div>
          <div><b>{fmt(totalLisas)}</b><small>Lisas</small></div>
          <div><b>{fmt(totalTalas)}</b><small>Talas</small></div>
          <div><b>{fmtM(totalMetros)} m</b><small>Total</small></div>
        </div>
        <button type="button" className="btn btn-primary" onClick={revisar}>Revisar e enviar</button>
      </div>
    </div>
  );
}

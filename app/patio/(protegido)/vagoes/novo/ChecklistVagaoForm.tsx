'use client';

// Checklist de descarregamento (a folha do Pátio): várias cargas; cada carga são dois vagões engatados
// (um abre, o outro fecha) com os mesmos trilhos. Por isso a carga tem os dois códigos e uma lista de barras só.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { DesenhoCabeceiraVagao, DesenhoTruqueVagao, IconeAlerta, IconeCheck, IconeFechar, IconeMais } from '@/components/icones/Icones';
import { MARCAS, MARCA_LABEL, PERFIS_ESCOLHA, rotuloPerfil } from '@/lib/validation/recebimento';
import { COMPRIMENTOS_VAGAO, METROS_BARRA_VAGAO, ORIGENS_VAGAO } from '@/lib/validation/vagao';
import { CODIGO_VAGAO_RE, formatarCodigoVagao } from '@/lib/domain/checklistVagao';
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
  /** Comprimento da barra em metros, como texto ("24", "22,5"). */
  comprimento: string;
  /** Escolheu "Outro" no comprimento: mostra o campo para digitar. */
  comprOutro: boolean;
}
interface Carga {
  id: number;
  /** Códigos dos dois vagões da carga. */
  vagoes: [string, string];
  linhas: Linha[];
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
// O 60 é sempre UIC 60 ou GB 60: ficam à vista, com o TR68. Os outros perfis ficam em "Outro".
const PERFIS_FOLHA = ['UIC60', 'GB60', 'TR68'] as const;
const OUTROS_PERFIS = PERFIS_ESCOLHA.filter((p) => !(PERFIS_FOLHA as readonly string[]).includes(p));
const CHAVE_RASCUNHO = 'patio-checklist-vagao-rascunho-v2';

const fmt = (n: number) => n.toLocaleString('pt-BR');
const fmtM = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const ordinal = (n: number) => `${n}ª carga`;
const codigo = (v: string) => v.trim().replace(/\s+/g, ' ').toLocaleUpperCase('pt-BR');
const num = (v: string) => {
  const n = parseInt(v.replace(/\D/g, '') || '0', 10);
  return Number.isFinite(n) ? Math.min(999, n) : 0;
};
const comprLinha = (l: Linha): number => {
  const n = Number(l.comprimento.trim().replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
const barrasLinha = (l: Linha) => num(l.lisa) + num(l.tala);
const metrosLinha = (l: Linha) => barrasLinha(l) * comprLinha(l);
const barrasCarga = (c: Carga) => c.linhas.reduce((a, l) => a + barrasLinha(l), 0);
const metrosCarga = (c: Carga) => c.linhas.reduce((a, l) => a + metrosLinha(l), 0);
const nomeMarca = (l: Linha) => (l.marca === 'OUTROS' ? l.fabricanteOutro.trim() || 'Outros' : l.marca ? MARCA_LABEL[l.marca] : '—');

function hojeLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function dataBr(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

/** Erros da folha, cada um dizendo onde está ("1ª carga, linha 2: ..."). */
function validar(r: Rascunho): string[] {
  const erros: string[] = [];
  if (!r.data) erros.push('Informe a data.');
  if (!r.origem) erros.push('Escolha a origem (ZSO ou LSE).');
  if (r.responsavel.trim().length < 3) erros.push('Informe quem está preenchendo.');
  const vistos = new Map<string, string>();
  r.cargas.forEach((c, ci) => {
    const onde = ordinal(ci + 1);
    c.vagoes.forEach((v, vi) => {
      const cod = codigo(v);
      if (!cod) erros.push(`${onde}: informe o código do vagão ${vi + 1}.`);
      else if (!CODIGO_VAGAO_RE.test(cod)) erros.push(`${onde}: o código do vagão ${vi + 1} está incompleto (3 letras, 6 números e 1 dígito, ex.: PER-355358-2).`);
      else if (vistos.has(cod)) erros.push(`${onde}: o vagão ${cod} já foi lançado (${vistos.get(cod)}).`);
      else vistos.set(cod, onde);
    });
    if (c.linhas.length === 0) erros.push(`${onde}: adicione ao menos uma linha de barras.`);
    c.linhas.forEach((l, li) => {
      const ondeL = `${onde}, linha ${li + 1}`;
      if (!l.perfil) erros.push(`${ondeL}: escolha o perfil.`);
      if (!l.marca) erros.push(`${ondeL}: escolha a marca.`);
      if (l.marca === 'OUTROS' && !l.fabricanteOutro.trim()) erros.push(`${ondeL}: informe o nome do fabricante.`);
      if (barrasLinha(l) < 1) erros.push(`${ondeL}: informe as barras lisas ou as talas.`);
      const cm = comprLinha(l);
      if (!(cm >= 1 && cm <= 30)) erros.push(`${ondeL}: informe o comprimento da barra (entre 1 e 30 m).`);
    });
  });
  return erros;
}

export function ChecklistVagaoForm() {
  const proximo = useRef(10);
  const novoId = () => ++proximo.current;
  const linhaNova = (base?: Linha): Linha => ({
    id: novoId(),
    perfil: base?.perfil ?? 'TR68',
    marca: base?.marca ?? '',
    fabricanteOutro: base?.fabricanteOutro ?? '',
    lisa: '',
    tala: '',
    comprimento: base?.comprimento ?? String(METROS_BARRA_VAGAO),
    comprOutro: base?.comprOutro ?? false,
  });
  const cargaNova = (base?: Linha): Carga => ({ id: novoId(), vagoes: ['', ''], linhas: [linhaNova(base)] });

  const [r, setR] = useState<Rascunho>(() => ({
    data: '',
    origem: '',
    nf: '',
    responsavel: '',
    observacao: '',
    cargas: [{ id: 1, vagoes: ['', ''], linhas: [{ id: 2, perfil: 'TR68', marca: '', fabricanteOutro: '', lisa: '', tala: '', comprimento: String(METROS_BARRA_VAGAO), comprOutro: false }] }],
  }));
  const [cargaAberta, setCargaAberta] = useState<number>(1);
  const [etapa, setEtapa] = useState<'editar' | 'revisar' | 'enviado'>('editar');
  const [erros, setErros] = useState<string[]>([]);
  const [erroEnvio, setErroEnvio] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [cargasEnviadas, setCargasEnviadas] = useState(0);
  const carregado = useRef(false);

  // Rascunho no aparelho: se a tela fechar no meio, nada se perde.
  useEffect(() => {
    try {
      const salvo = localStorage.getItem(CHAVE_RASCUNHO);
      if (salvo) {
        const x = JSON.parse(salvo) as Rascunho;
        if (Array.isArray(x.cargas) && x.cargas.length > 0) {
          proximo.current = Math.max(10, ...x.cargas.flatMap((c) => [c.id, ...c.linhas.map((l) => l.id)])) + 1;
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
  const mudarCarga = (cargaId: number, fn: (c: Carga) => Carga) => setR((a) => ({ ...a, cargas: a.cargas.map((c) => (c.id === cargaId ? fn(c) : c)) }));
  const mudarLinha = (cargaId: number, linhaId: number, patch: Partial<Linha>) =>
    mudarCarga(cargaId, (c) => ({ ...c, linhas: c.linhas.map((l) => (l.id === linhaId ? { ...l, ...patch } : l)) }));

  function adicionarCarga() {
    const ultima = r.cargas[r.cargas.length - 1];
    const nova = cargaNova(ultima?.linhas[ultima.linhas.length - 1]);
    setR((a) => ({ ...a, cargas: [...a.cargas, nova] }));
    setCargaAberta(nova.id);
  }

  const totalBarras = r.cargas.reduce((a, c) => a + barrasCarga(c), 0);
  const totalLisas = r.cargas.reduce((a, c) => a + c.linhas.reduce((x, l) => x + num(l.lisa), 0), 0);
  const totalTalas = totalBarras - totalLisas;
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
          vagoes: c.vagoes.map(codigo),
          linhas: c.linhas.map((l) => ({
            perfil: l.perfil,
            marca: l.marca,
            ...(l.marca === 'OUTROS' ? { fabricanteOutro: l.fabricanteOutro.trim() } : {}),
            lisa: num(l.lisa),
            tala: num(l.tala),
            comprimento: comprLinha(l),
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
      setCargasEnviadas(res.vagoes ?? r.cargas.length);
      setEtapa('enviado');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setErroEnvio('Sem conexão. O checklist continua salvo no aparelho. Tente de novo quando o sinal voltar.');
    } finally {
      setEnviando(false);
    }
  }

  function novoChecklist() {
    const c = cargaNova();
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
          {cargasEnviadas} {cargasEnviadas === 1 ? 'carga foi registrada' : 'cargas foram registradas'} e {cargasEnviadas === 1 ? 'está' : 'estão'} na conferência do Administrativo.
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
                <th>Vagões</th>
                <th>Perfil</th>
                <th>Marca</th>
                <th className="n">Barra</th>
                <th className="n">Lisa</th>
                <th className="n">Tala</th>
                <th className="n">Metros</th>
              </tr>
            </thead>
            <tbody>
              {r.cargas.map((c, ci) =>
                c.linhas.map((l, li) => (
                  <tr key={`${c.id}-${l.id}`} className={li === c.linhas.length - 1 ? 'fim-carga' : undefined}>
                    {li === 0 && (
                      <>
                        <td className="chk-folha-carga" rowSpan={c.linhas.length}>{ordinal(ci + 1)}</td>
                        <td rowSpan={c.linhas.length}>
                          <span className="chk-placas">
                            {c.vagoes.map((v, vi) => (
                              <span key={vi} className="chk-placa">{codigo(v)}</span>
                            ))}
                          </span>
                        </td>
                      </>
                    )}
                    <td>{rotuloPerfil(l.perfil)}</td>
                    <td>{nomeMarca(l)}</td>
                    <td className="n">{fmtM(comprLinha(l))} m</td>
                    <td className="n">{num(l.lisa)}</td>
                    <td className="n">{num(l.tala)}</td>
                    <td className="n">{fmtM(metrosLinha(l))}</td>
                  </tr>
                )),
              )}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={5}>
                  Total · {r.cargas.length} {r.cargas.length === 1 ? 'carga' : 'cargas'} · {r.cargas.length * 2} vagões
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
        const resumo = `${fmt(barrasCarga(c))} barras · ${fmtM(metrosCarga(c))} m`;
        if (!aberta) {
          return (
            <section key={c.id} className="card chk-carga-fechada" aria-label={ordinal(ci + 1)}>
              <div className="chk-carga-fechada-info">
                <span className="chk-carga-nome">{ordinal(ci + 1)}</span>
                <span className="chk-placas">
                  {c.vagoes.map((v, vi) => (
                    <span key={vi} className="chk-placa">{codigo(v) || `Vagão ${vi + 1} sem código`}</span>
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
                    setR((a) => ({ ...a, cargas: resto }));
                    setCargaAberta(resto[resto.length - 1].id);
                  }}
                >
                  Remover carga
                </button>
              )}
            </div>

            <div className="vgn-par" role="group" aria-label={`Vagões da ${ordinal(ci + 1)}`}>
              {c.vagoes.map((v, vi) => (
                <div key={vi} className={`vgn ${vi === 0 ? 'vgn-1' : 'vgn-2'}`}>
                  <div className="vgn-topo" aria-hidden="true">
                    <DesenhoCabeceiraVagao className="vgn-cabeceira" />
                    <span className="vgn-plataforma" />
                  </div>
                  <label className="vgn-longarina" htmlFor={`chk-vagao-${c.id}-${vi}`}>
                    <span className="vgn-rotulo">Vagão {vi + 1}</span>
                    <input
                      id={`chk-vagao-${c.id}-${vi}`}
                      className="vgn-codigo"
                      placeholder="PER-000000-0"
                      autoCapitalize="characters"
                      autoCorrect="off"
                      spellCheck={false}
                      maxLength={12}
                      value={v}
                      onChange={(e) => {
                        // Os hífens entram sozinhos: quem digita "per3553582" vê "PER-355358-2".
                        const valor = formatarCodigoVagao(e.target.value);
                        mudarCarga(c.id, (x) => ({ ...x, vagoes: (vi === 0 ? [valor, x.vagoes[1]] : [x.vagoes[0], valor]) as [string, string] }));
                      }}
                    />
                  </label>
                  <div className="vgn-rodas" aria-hidden="true">
                    <DesenhoTruqueVagao className="vgn-truque" />
                    <DesenhoTruqueVagao className="vgn-truque" />
                  </div>
                </div>
              ))}
              <span className="vgn-engate" aria-hidden="true" />
            </div>
            <p className="chk-dica">Digite o código pintado em cada vagão. Os dois levam os mesmos trilhos: as barras são lançadas uma vez só, para a carga.</p>

            <div className="chk-vagao">
              <div className="chk-linhas">
                <div className="chk-linha chk-linha-cab" aria-hidden="true">
                  <span>Perfil</span>
                  <span>Marca</span>
                  <span>Lisa</span>
                  <span>Tala</span>
                  <span></span>
                </div>
                {c.linhas.map((l, li) => {
                  const ehOutro = Boolean(l.perfil) && !(PERFIS_FOLHA as readonly string[]).includes(l.perfil);
                  const rotulo = `${ordinal(ci + 1)}, linha ${li + 1}`;
                  return (
                    <div key={l.id} className="chk-linha">
                      <div className="chk-perfil">
                        <div className="chk-seg" role="radiogroup" aria-label={`Perfil, ${rotulo}`}>
                          {PERFIS_FOLHA.map((p) => (
                            <button key={p} type="button" role="radio" aria-checked={l.perfil === p} className={l.perfil === p ? 'ativo' : undefined} onClick={() => mudarLinha(c.id, l.id, { perfil: p })}>
                              {rotuloPerfil(p)}
                            </button>
                          ))}
                          <button type="button" role="radio" aria-checked={ehOutro} className={ehOutro ? 'ativo' : undefined} onClick={() => mudarLinha(c.id, l.id, { perfil: ehOutro ? l.perfil : OUTROS_PERFIS[OUTROS_PERFIS.length - 1] })}>
                            {ehOutro ? rotuloPerfil(l.perfil) : 'Outro'}
                          </button>
                        </div>
                        {ehOutro && (
                          <select aria-label={`Outro perfil, ${rotulo}`} className="h-11" value={l.perfil} onChange={(e) => mudarLinha(c.id, l.id, { perfil: e.target.value })}>
                            {OUTROS_PERFIS.map((p) => (
                              <option key={p} value={p}>{rotuloPerfil(p)}</option>
                            ))}
                          </select>
                        )}
                      </div>
                      <div className="chk-marca">
                        <select aria-label={`Marca, ${rotulo}`} className="h-11" value={l.marca} onChange={(e) => mudarLinha(c.id, l.id, { marca: e.target.value as Marca })}>
                          <option value="" disabled>Marca</option>
                          {MARCAS.map((m) => (
                            <option key={m} value={m}>{m === 'OUTROS' ? 'Outros' : MARCA_LABEL[m]}</option>
                          ))}
                        </select>
                        {l.marca === 'OUTROS' && (
                          <input className="h-11" placeholder="Nome do fabricante" aria-label={`Fabricante, ${rotulo}`} value={l.fabricanteOutro} onChange={(e) => mudarLinha(c.id, l.id, { fabricanteOutro: e.target.value })} />
                        )}
                      </div>
                      <label className="chk-num">
                        <span>Lisa</span>
                        <input inputMode="numeric" pattern="[0-9]*" placeholder="0" className="h-11" aria-label={`Barras lisas, ${rotulo}`} value={l.lisa} onChange={(e) => mudarLinha(c.id, l.id, { lisa: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
                      </label>
                      <label className="chk-num">
                        <span>Tala</span>
                        <input inputMode="numeric" pattern="[0-9]*" placeholder="0" className="h-11" aria-label={`Talas, ${rotulo}`} value={l.tala} onChange={(e) => mudarLinha(c.id, l.id, { tala: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
                      </label>
                      {c.linhas.length > 1 ? (
                        <button type="button" className="chk-remover" aria-label={`Remover linha ${li + 1} da ${ordinal(ci + 1)}`} onClick={() => mudarCarga(c.id, (x) => ({ ...x, linhas: x.linhas.filter((y) => y.id !== l.id) }))}>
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
                            <button key={m} type="button" role="radio" aria-checked={ativo} className={ativo ? 'ativo' : undefined} onClick={() => mudarLinha(c.id, l.id, { comprimento: String(m), comprOutro: false })}>
                              {m} m
                            </button>
                          );
                        })}
                        <button type="button" role="radio" aria-checked={l.comprOutro} className={l.comprOutro ? 'ativo' : undefined} onClick={() => mudarLinha(c.id, l.id, { comprOutro: true, comprimento: '' })}>
                          Outro
                        </button>
                        {l.comprOutro && (
                          <input inputMode="decimal" placeholder="Ex.: 18" className="h-11 chk-compr-outro" aria-label={`Outro comprimento em metros, ${rotulo}`} value={l.comprimento} onChange={(e) => mudarLinha(c.id, l.id, { comprimento: e.target.value.replace(/[^\d,.]/g, '').slice(0, 5) })} />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <button type="button" className="chk-add" onClick={() => mudarCarga(c.id, (x) => ({ ...x, linhas: [...x.linhas, linhaNova(x.linhas[x.linhas.length - 1])] }))}>
                <IconeMais size={16} /> Adicionar outro perfil, marca ou comprimento
              </button>
            </div>
          </section>
        );
      })}

      <button type="button" className="btn btn-ghost w-full" onClick={adicionarCarga}>
        <IconeMais size={18} /> Começar a {ordinal(r.cargas.length + 1)}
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
          <div><b>{fmt(r.cargas.length)}</b><small>Cargas</small></div>
          <div><b>{fmt(totalLisas)}</b><small>Lisas</small></div>
          <div><b>{fmt(totalTalas)}</b><small>Talas</small></div>
          <div><b>{fmtM(totalMetros)} m</b><small>Total</small></div>
        </div>
        <button type="button" className="btn btn-primary" onClick={revisar}>Revisar e enviar</button>
      </div>
    </div>
  );
}

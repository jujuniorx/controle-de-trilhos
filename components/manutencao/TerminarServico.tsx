'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { concluirDefeitoAction, type ResultadoManut } from '@/app/manutencao/(protegido)/actions';
import { IconeCamera, IconeFechar, IconeMais } from '@/components/icones/Icones';
import { CAUSAS, ORIGENS_PECA, RESULTADOS, UNIDADES, juntarPessoas, servicosRapidos } from '@/lib/domain/manutencaoTrilheiro';
import { GravarAudio } from './GravarAudio';
import { reduzirFoto } from './foto';

interface LinhaPeca {
  chave: number;
  nome: string;
  quantidade: string;
  unidade: string;
  origem: string;
}

let proxima = 1;
const novaPeca = (): LinhaPeca => ({ chave: proxima++, nome: '', quantidade: '1', unidade: 'un', origem: 'ESTOQUE' });

const ENVIAR: Record<string, string> = { RESOLVIDO: 'Fechar o defeito', PARCIAL: 'Salvar, continua aberto', AGUARDANDO_PECA: 'Salvar, esperando peça' };
const PERGUNTA_FEZ: Record<string, string> = {
  RESOLVIDO: 'O que você fez?',
  PARCIAL: 'O que você fez e o que falta?',
  AGUARDANDO_PECA: 'O que você viu e qual peça falta?',
};

/**
 * "Terminei": registro do serviço em 3 passos curtos (como ficou, o que fez, peças e conferir).
 * Quem fez e o tempo já vêm preenchidos; causa, foto e preventiva ficam em "Mais detalhes".
 */
export function TerminarServico({
  id,
  parte,
  item,
  nome,
  assumidoPor,
  pessoas,
  pecasSugeridas,
  tempo: tempoInicial,
}: {
  id: string;
  parte: string;
  item: string | null;
  nome: string;
  assumidoPor: string | null;
  pessoas: string[];
  pecasSugeridas: string[];
  tempo: string;
}) {
  const [estado, acao, enviando] = useActionState<ResultadoManut | null, FormData>(concluirDefeitoAction, null);
  const [aberto, setAberto] = useState(false);
  const [passo, setPasso] = useState(1);
  const [resultado, setResultado] = useState('');
  const [servico, setServico] = useState('');
  const [audio, setAudio] = useState('');
  const [segundos, setSegundos] = useState(0);
  const [usouPeca, setUsouPeca] = useState<boolean | null>(null);
  const [pecas, setPecas] = useState<LinhaPeca[]>([]);
  const [quem, setQuem] = useState<string[]>(juntarPessoas(assumidoPor ? [assumidoPor] : [], [nome]));
  const [outra, setOutra] = useState('');
  const [tempo, setTempo] = useState(tempoInicial);
  const [causa, setCausa] = useState('');
  const [foto, setFoto] = useState('');
  const [erroFoto, setErroFoto] = useState('');
  const [prev, setPrev] = useState(false);
  const [prevNome, setPrevNome] = useState('');
  const [prevDias, setPrevDias] = useState('30');
  const arquivo = useRef<HTMLInputElement>(null);
  const topo = useRef<HTMLDivElement>(null);
  const listaId = `pecas-${id}`;

  // "Falta terminar" deixa o defeito aberto: o formulário volta limpo para o próximo registro.
  useEffect(() => {
    if (estado?.ok) {
      setPasso(1);
      setResultado('');
      setServico('');
      setAudio('');
      setSegundos(0);
      setUsouPeca(null);
      setPecas([]);
      setCausa('');
      setFoto('');
      setPrev(false);
      setAberto(false);
    }
  }, [estado]);

  useEffect(() => {
    if (aberto) topo.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [aberto, passo]);

  const rapidos = servicosRapidos(parte, item);
  const todasPessoas = juntarPessoas(pessoas, quem);
  const pecasValidas = usouPeca ? pecas.filter((p) => p.nome.trim()) : [];
  const pecaSemQtd = pecasValidas.some((p) => !(Number(p.quantidade.replace(',', '.')) > 0));
  const contouOQueFez = servico.trim().length >= 3 || !!audio;

  const falta3 =
    usouPeca === null
      ? 'Diga se usou peça.'
      : usouPeca && pecasValidas.length === 0
        ? 'Escreva o nome da peça, ou marque que não usou.'
        : pecaSemQtd
          ? 'Confira a quantidade das peças.'
          : quem.length === 0
            ? 'Marque quem fez o serviço.'
            : prev && (prevNome.trim().length < 3 || !(Number(prevDias) >= 1))
              ? 'Complete a preventiva: nome e de quantos em quantos dias.'
              : null;

  function usarRapido(t: string) {
    setServico((s) => (s.trim() ? `${s.trim().replace(/[.;,]$/, '')}; ${t.toLowerCase()}` : `${t}.`));
    if (!prevNome) setPrevNome(t);
  }
  function mudarPeca(chave: number, campo: keyof LinhaPeca, valor: string) {
    setPecas((ps) => ps.map((p) => (p.chave === chave ? { ...p, [campo]: valor } : p)));
  }
  function escolherPeca(sim: boolean) {
    setUsouPeca(sim);
    if (sim && pecas.length === 0) setPecas([novaPeca()]);
  }
  function alternarPessoa(p: string) {
    setQuem((q) => (q.includes(p) ? q.filter((x) => x !== p) : [...q, p]));
  }
  function adicionarOutra() {
    const n = outra.trim();
    if (n.length < 2) return;
    setQuem((q) => juntarPessoas(q, [n]));
    setOutra('');
  }
  async function escolherFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setErroFoto('');
    try {
      setFoto(await reduzirFoto(f));
    } catch {
      setErroFoto('Não consegui abrir essa foto. Tente outra.');
    }
  }

  if (!aberto) {
    return (
      <div className="mt-proximo">
        {estado?.ok && (
          <p role="status" className="mt-ok">
            {estado.mensagem}
          </p>
        )}
        <button type="button" className="mt-btn mt-btn--cheio" onClick={() => setAberto(true)}>
          Terminei / registrar o que fiz
        </button>
        <span className="mt-meta" style={{ textAlign: 'center' }}>
          Também serve se faltou peça ou se ainda falta terminar.
        </span>
      </div>
    );
  }

  return (
    <div ref={topo} className="mt-card mt-form" style={{ scrollMarginTop: 80 }}>
      <div className="mt-passos-topo">
        <span className="mt-h2">Registrar o serviço</span>
        <span className="mt-passos-barra" aria-label={`Passo ${passo} de 3`}>
          {[1, 2, 3].map((n) => (
            <span key={n} data-feito={n <= passo ? '1' : '0'} />
          ))}
        </span>
      </div>

      {passo === 1 && (
        <>
          <p className="mt-passo">Como ficou?</p>
          <div className="mt-grande">
            {RESULTADOS.map((r) => (
              <button
                key={r.id}
                type="button"
                className={`mt-grande--${r.id}`}
                aria-pressed={resultado === r.id}
                onClick={() => {
                  setResultado(r.id);
                  setPasso(2);
                }}
              >
                <b>{r.nome}</b>
                <span>{r.sub}</span>
              </button>
            ))}
          </div>
          <button type="button" className="mt-btn mt-btn--sec mt-btn--pequeno" onClick={() => setAberto(false)}>
            Cancelar
          </button>
        </>
      )}

      {passo === 2 && (
        <>
          <p className="mt-passo">{PERGUNTA_FEZ[resultado] ?? 'O que você fez?'}</p>
          <div className="mt-chips-botoes">
            {rapidos.map((t) => (
              <button key={t} type="button" className="mt-chip-btn" onClick={() => usarRapido(t)}>
                <IconeMais size={14} strokeWidth={2.6} /> {t}
              </button>
            ))}
          </div>
          <textarea
            aria-label="O que foi feito"
            className="mt-entrada"
            rows={3}
            maxLength={1000}
            value={servico}
            onChange={(e) => setServico(e.target.value)}
            placeholder={resultado === 'AGUARDANDO_PECA' ? 'Ex.: retentor do lado direito vazando; falta o retentor novo.' : 'Ex.: troquei o retentor e reapertei as conexões. Testei, ok.'}
          />
          <GravarAudio
            audio={audio}
            onPronto={(dataUrl, s) => {
              setAudio(dataUrl);
              setSegundos(s);
            }}
            onApagar={() => {
              setAudio('');
              setSegundos(0);
            }}
          />
          <div className="mt-botoes-passo">
            <button type="button" className="mt-btn mt-btn--sec" onClick={() => setPasso(1)}>
              Voltar
            </button>
            <button type="button" className="mt-btn" disabled={!contouOQueFez} onClick={() => setPasso(3)}>
              Próximo
            </button>
          </div>
          {!contouOQueFez && (
            <p className="mt-meta" style={{ textAlign: 'center', margin: 0 }}>
              Escreva, toque numa opção ou grave um áudio.
            </p>
          )}
        </>
      )}

      {passo === 3 && (
        <form action={acao} className="mt-form" style={{ gap: 14 }}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="resultado" value={resultado} />
          <input type="hidden" name="servico" value={servico} />
          <input type="hidden" name="audio" value={audio} />
          <input type="hidden" name="segundos" value={String(segundos)} />
          <input type="hidden" name="causa" value={causa} />
          <input type="hidden" name="foto" value={foto} />
          <input type="hidden" name="inicio" value="" />
          <input type="hidden" name="fim" value="" />
          <input type="hidden" name="pessoas" value={JSON.stringify(quem)} />
          <input
            type="hidden"
            name="pecas"
            value={JSON.stringify(pecasValidas.map((p) => ({ nome: p.nome.trim(), quantidade: p.quantidade.replace(',', '.'), unidade: p.unidade, origem: p.origem })))}
          />
          <input type="hidden" name="prev" value={prev ? '1' : ''} />
          <input type="hidden" name="prevNome" value={prev ? prevNome : ''} />
          <input type="hidden" name="prevDias" value={prev ? prevDias : ''} />

          <div>
            <p className="mt-passo">Usou alguma peça?</p>
            <div className="mt-sim-nao">
              <button type="button" className="mt-opcao" aria-pressed={usouPeca === false} onClick={() => escolherPeca(false)}>
                <b>Não</b>
              </button>
              <button type="button" className="mt-opcao" aria-pressed={usouPeca === true} onClick={() => escolherPeca(true)}>
                <b>Sim</b>
              </button>
            </div>
          </div>

          {usouPeca && (
            <div className="mt-secao-form">
              <datalist id={listaId}>
                {pecasSugeridas.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
              {pecas.map((p, i) => (
                <div key={p.chave} className="mt-peca">
                  <div className="mt-peca-nome">
                    <input
                      className="mt-entrada"
                      list={listaId}
                      aria-label={`Peça ${i + 1}`}
                      placeholder="Nome da peça"
                      maxLength={80}
                      value={p.nome}
                      onChange={(e) => mudarPeca(p.chave, 'nome', e.target.value)}
                    />
                    <button type="button" className="mt-icone-btn" aria-label={`Tirar a peça ${i + 1}`} onClick={() => setPecas((ps) => ps.filter((x) => x.chave !== p.chave))}>
                      <IconeFechar size={18} strokeWidth={2.4} />
                    </button>
                  </div>
                  <input className="mt-entrada" inputMode="decimal" aria-label={`Quantidade da peça ${i + 1}`} value={p.quantidade} onChange={(e) => mudarPeca(p.chave, 'quantidade', e.target.value)} />
                  <select className="mt-entrada" aria-label={`Unidade da peça ${i + 1}`} value={p.unidade} onChange={(e) => mudarPeca(p.chave, 'unidade', e.target.value)}>
                    {UNIDADES.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                  <select className="mt-entrada" aria-label={`De onde veio a peça ${i + 1}`} value={p.origem} onChange={(e) => mudarPeca(p.chave, 'origem', e.target.value)}>
                    {ORIGENS_PECA.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.nome}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
              <button type="button" className="mt-btn mt-btn--sec mt-btn--pequeno" onClick={() => setPecas((ps) => [...ps, novaPeca()])}>
                <IconeMais size={16} strokeWidth={2.6} /> Outra peça
              </button>
            </div>
          )}

          <div className="mt-secao-form">
            <span className="mt-rotulo">Quem fez</span>
            <div className="mt-chips-botoes">
              {todasPessoas.map((p) => (
                <button key={p} type="button" className="mt-chip-btn" aria-pressed={quem.includes(p)} onClick={() => alternarPessoa(p)}>
                  {p}
                </button>
              ))}
            </div>
            <div className="mt-linha-adicionar">
              <input
                className="mt-entrada"
                aria-label="Outra pessoa ou empresa"
                placeholder="Outra pessoa ou empresa"
                maxLength={60}
                value={outra}
                onChange={(e) => setOutra(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    adicionarOutra();
                  }
                }}
              />
              <button type="button" className="mt-btn mt-btn--sec mt-btn--pequeno" onClick={adicionarOutra}>
                Adicionar
              </button>
            </div>
          </div>

          <div className="mt-campo">
            <label htmlFor={`tempo-${id}`}>Tempo do serviço {tempoInicial ? '(contado de quando você pegou)' : ''}</label>
            <input id={`tempo-${id}`} name="tempo" maxLength={20} placeholder="Ex.: 2h30 ou 45 min" value={tempo} onChange={(e) => setTempo(e.target.value)} />
          </div>

          <details className="mt-abrir">
            <summary>
              <span className="mt-rotulo">Mais detalhes (opcional): causa, foto, preventiva</span>
            </summary>
            <div className="mt-form" style={{ gap: 14, marginTop: 10 }}>
              <div className="mt-secao-form">
                <span className="mt-rotulo">Causa</span>
                <div className="mt-chips-botoes">
                  {CAUSAS.map((c) => (
                    <button key={c.id} type="button" className="mt-chip-btn" aria-pressed={causa === c.id} onClick={() => setCausa(causa === c.id ? '' : c.id)}>
                      {c.nome}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-secao-form">
                <span className="mt-rotulo">Foto do depois</span>
                <input ref={arquivo} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void escolherFoto(e)} />
                {foto ? (
                  <div className="mt-foto-previa">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={foto} alt="Foto do serviço feito" />
                    <button type="button" className="mt-btn mt-btn--sec mt-btn--pequeno" onClick={() => setFoto('')}>
                      Remover foto
                    </button>
                  </div>
                ) : (
                  <button type="button" className="mt-foto-botao" onClick={() => arquivo.current?.click()}>
                    <IconeCamera size={18} /> Tirar foto
                  </button>
                )}
                {erroFoto && <p className="mt-erro">{erroFoto}</p>}
              </div>
              <div className="mt-secao-form">
                <label className="mt-marcar">
                  <input type="checkbox" checked={prev} onChange={(e) => setPrev(e.target.checked)} />
                  Fazer isso de novo de tempos em tempos (vira preventiva deste trilheiro)
                </label>
                {prev && (
                  <div className="mt-linha-campos">
                    <div className="mt-campo">
                      <label htmlFor={`prevNome-${id}`}>Nome da preventiva</label>
                      <input id={`prevNome-${id}`} maxLength={80} value={prevNome} onChange={(e) => setPrevNome(e.target.value)} placeholder="Ex.: Troca dos filtros" />
                    </div>
                    <div className="mt-campo">
                      <label htmlFor={`prevDias-${id}`}>A cada quantos dias</label>
                      <input id={`prevDias-${id}`} inputMode="numeric" maxLength={3} value={prevDias} onChange={(e) => setPrevDias(e.target.value.replace(/\D/g, ''))} />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </details>

          {estado?.erro && (
            <p role="alert" className="mt-erro">
              {estado.erro}
            </p>
          )}
          <div className="mt-botoes-passo">
            <button type="button" className="mt-btn mt-btn--sec" onClick={() => setPasso(2)}>
              Voltar
            </button>
            <button type="submit" className="mt-btn" disabled={enviando || !!falta3}>
              {enviando ? 'Salvando...' : ENVIAR[resultado]}
            </button>
          </div>
          {falta3 && (
            <p className="mt-meta" style={{ textAlign: 'center', margin: 0 }}>
              {falta3}
            </p>
          )}
        </form>
      )}
    </div>
  );
}

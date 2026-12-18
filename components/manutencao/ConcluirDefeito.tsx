'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { concluirDefeitoAction, type ResultadoManut } from '@/app/manutencao/(protegido)/actions';
import { IconeCamera, IconeFechar, IconeMais } from '@/components/icones/Icones';
import { CAUSAS, ORIGENS_PECA, RESULTADOS, UNIDADES, juntarPessoas, servicosRapidos } from '@/lib/domain/manutencaoTrilheiro';
import { reduzirFoto } from './foto';

interface LinhaPeca {
  chave: number;
  nome: string;
  quantidade: string;
  unidade: string;
  origem: string;
}

const TEMPOS = [
  ['30 min', '30'],
  ['1h', '1h'],
  ['2h', '2h'],
  ['4h', '4h'],
] as const;

const COR_RESULTADO: Record<string, string> = { RESOLVIDO: '', PARCIAL: 'mt-opcao--RESTRICAO', AGUARDANDO_PECA: 'mt-opcao--AVISO' };
const BOTAO: Record<string, string> = { RESOLVIDO: 'Concluir defeito', PARCIAL: 'Registrar o que foi feito', AGUARDANDO_PECA: 'Registrar: aguardando peça' };

let proxima = 1;
const novaPeca = (): LinhaPeca => ({ chave: proxima++, nome: '', quantidade: '1', unidade: 'un', origem: 'ESTOQUE' });

/**
 * Registro do serviço: como ficou, o que foi feito, peças (em lista), quem fez, tempo, causa, foto do depois
 * e, se quiser, virar preventiva. "Resolvido" fecha o defeito e avisa a equipe do trilheiro.
 */
export function ConcluirDefeito({
  id,
  parte,
  item,
  nome,
  assumidoPor,
  pessoas,
  pecasSugeridas,
  jaTemServico,
}: {
  id: string;
  parte: string;
  item: string | null;
  nome: string;
  assumidoPor: string | null;
  pessoas: string[];
  pecasSugeridas: string[];
  jaTemServico: boolean;
}) {
  const [estado, acao, enviando] = useActionState<ResultadoManut | null, FormData>(concluirDefeitoAction, null);
  const [resultado, setResultado] = useState<string>('RESOLVIDO');
  const [servico, setServico] = useState('');
  const [pecas, setPecas] = useState<LinhaPeca[]>([]);
  const [quem, setQuem] = useState<string[]>(juntarPessoas(assumidoPor ? [assumidoPor] : [], [nome]));
  const [outra, setOutra] = useState('');
  const [tempo, setTempo] = useState('');
  const [causa, setCausa] = useState('');
  const [foto, setFoto] = useState('');
  const [erroFoto, setErroFoto] = useState('');
  const [prev, setPrev] = useState(false);
  const [prevNome, setPrevNome] = useState('');
  const [prevDias, setPrevDias] = useState('30');
  const arquivo = useRef<HTMLInputElement>(null);
  const listaId = `pecas-${id}`;

  // Depois de um registro que não fecha o defeito, o formulário volta limpo para o próximo.
  useEffect(() => {
    if (estado?.ok) {
      setServico('');
      setPecas([]);
      setTempo('');
      setCausa('');
      setFoto('');
      setPrev(false);
    }
  }, [estado]);

  const rapidos = servicosRapidos(parte, item);
  const todasPessoas = juntarPessoas(pessoas, quem);

  function usarRapido(t: string) {
    setServico((s) => (s.trim() ? `${s.trim().replace(/[.;,]$/, '')}; ${t.toLowerCase()}` : `${t}.`));
    if (!prevNome) setPrevNome(t);
  }
  function mudarPeca(chave: number, campo: keyof LinhaPeca, valor: string) {
    setPecas((ps) => ps.map((p) => (p.chave === chave ? { ...p, [campo]: valor } : p)));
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

  const pecasValidas = pecas.filter((p) => p.nome.trim());
  const pecaSemQtd = pecasValidas.some((p) => !(Number(p.quantidade.replace(',', '.')) > 0));
  const falta =
    servico.trim().length < 3
      ? 'Escreva ou escolha o que foi feito.'
      : quem.length === 0
        ? 'Marque quem fez o serviço.'
        : pecaSemQtd
          ? 'Confira a quantidade das peças.'
          : prev && (prevNome.trim().length < 3 || !(Number(prevDias) >= 1))
            ? 'Complete a preventiva: nome e de quantos em quantos dias.'
            : null;

  return (
    <details className="mt-card mt-abrir" open={!!assumidoPor || jaTemServico}>
      <summary>
        <span className="mt-h2">{jaTemServico ? 'Registrar mais um serviço' : 'Registrar o serviço'}</span>
      </summary>
      <form action={acao} className="mt-form">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="resultado" value={resultado} />
        <input type="hidden" name="causa" value={causa} />
        <input type="hidden" name="foto" value={foto} />
        <input type="hidden" name="pessoas" value={JSON.stringify(quem)} />
        <input
          type="hidden"
          name="pecas"
          value={JSON.stringify(pecasValidas.map((p) => ({ nome: p.nome.trim(), quantidade: p.quantidade.replace(',', '.'), unidade: p.unidade, origem: p.origem })))}
        />
        <input type="hidden" name="prev" value={prev ? '1' : ''} />

        <div>
          <p className="mt-passo">Como ficou?</p>
          <div className="mt-opcoes mt-opcoes--3">
            {RESULTADOS.map((r) => (
              <button key={r.id} type="button" className={`mt-opcao ${COR_RESULTADO[r.id]}`} aria-pressed={resultado === r.id} onClick={() => setResultado(r.id)}>
                <b>{r.nome}</b>
                <span>{r.sub}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-campo">
          <label htmlFor={`servico-${id}`}>O que foi feito</label>
          <div className="mt-chips-botoes">
            {rapidos.map((t) => (
              <button key={t} type="button" className="mt-chip-btn" onClick={() => usarRapido(t)}>
                <IconeMais size={14} strokeWidth={2.6} /> {t}
              </button>
            ))}
          </div>
          <textarea
            id={`servico-${id}`}
            name="servico"
            required
            minLength={3}
            maxLength={1000}
            value={servico}
            onChange={(e) => setServico(e.target.value)}
            placeholder={resultado === 'AGUARDANDO_PECA' ? 'Ex.: retentor do lado direito vazando; pedido o retentor novo.' : 'Ex.: troca do retentor e reaperto das conexões. Teste ok.'}
          />
        </div>

        <div className="mt-secao-form">
          <div className="mt-secao-topo">
            <span className="mt-rotulo">Peças usadas</span>
            <span className="mt-meta">{pecasValidas.length ? `${pecasValidas.length} ${pecasValidas.length === 1 ? 'peça' : 'peças'}` : 'Nenhuma'}</span>
          </div>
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
              <input
                className="mt-entrada"
                inputMode="decimal"
                aria-label={`Quantidade da peça ${i + 1}`}
                value={p.quantidade}
                onChange={(e) => mudarPeca(p.chave, 'quantidade', e.target.value)}
              />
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
            <IconeMais size={16} strokeWidth={2.6} /> Adicionar peça
          </button>
        </div>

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
              placeholder="Outra pessoa ou empresa (ex.: MMD)"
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
            <button type="button" className="mt-btn mt-btn--sec mt-btn--pequeno" onClick={adicionarOutra} disabled={outra.trim().length < 2}>
              Adicionar
            </button>
          </div>
        </div>

        <div className="mt-secao-form">
          <span className="mt-rotulo">Tempo do serviço</span>
          <div className="mt-chips-botoes">
            {TEMPOS.map(([rotulo, valor]) => (
              <button key={valor} type="button" className="mt-chip-btn" aria-pressed={tempo === valor} onClick={() => setTempo(tempo === valor ? '' : valor)}>
                {rotulo}
              </button>
            ))}
          </div>
          <div className="mt-linha-campos">
            <div className="mt-campo">
              <label htmlFor={`tempo-${id}`}>Ou escreva</label>
              <input id={`tempo-${id}`} name="tempo" maxLength={20} placeholder="Ex.: 2h30" value={tempo} onChange={(e) => setTempo(e.target.value)} />
            </div>
            <div className="mt-campo">
              <label htmlFor={`inicio-${id}`}>Começou</label>
              <input id={`inicio-${id}`} name="inicio" type="time" />
            </div>
            <div className="mt-campo">
              <label htmlFor={`fim-${id}`}>Terminou</label>
              <input id={`fim-${id}`} name="fim" type="time" />
            </div>
          </div>
        </div>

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
              <IconeCamera size={18} /> Tirar foto (opcional)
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
                <input id={`prevNome-${id}`} name="prevNome" maxLength={80} value={prevNome} onChange={(e) => setPrevNome(e.target.value)} placeholder="Ex.: Troca dos filtros da Lobster" />
              </div>
              <div className="mt-campo">
                <label htmlFor={`prevDias-${id}`}>A cada quantos dias</label>
                <input id={`prevDias-${id}`} name="prevDias" inputMode="numeric" maxLength={3} value={prevDias} onChange={(e) => setPrevDias(e.target.value.replace(/\D/g, ''))} />
              </div>
            </div>
          )}
          {!prev && (
            <>
              <input type="hidden" name="prevNome" value="" />
              <input type="hidden" name="prevDias" value="" />
            </>
          )}
        </div>

        {estado?.erro && (
          <p role="alert" className="mt-erro">
            {estado.erro}
          </p>
        )}
        {estado?.ok && (
          <p role="status" className="mt-ok">
            {estado.mensagem}
          </p>
        )}
        <button type="submit" className="mt-btn mt-btn--cheio" disabled={enviando || !!falta}>
          {enviando ? 'Salvando...' : BOTAO[resultado]}
        </button>
        {falta && <p className="mt-meta" style={{ textAlign: 'center', margin: 0 }}>{falta}</p>}
      </form>
    </details>
  );
}

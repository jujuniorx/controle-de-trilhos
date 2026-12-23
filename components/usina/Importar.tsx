'use client';

import { useRef, useState, useTransition } from 'react';
import { IconeCheck, IconeEnviar, IconeMensagem } from '@/components/icones/Icones';
import { conferirImportacaoAction, gravarImportacaoAction, type Conferencia } from '@/app/admin/(protegido)/usina/importar/actions';
import type { LinhaConferencia } from '@/lib/services/importar';
import type { ItemImportado } from '@/lib/domain/importar/tipos';

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const tituloDia = (iso: string) => `${DIAS[new Date(`${iso}T12:00:00Z`).getUTCDay()]}, ${iso.slice(8)}/${iso.slice(5, 7)}`;
const EQUIPE = { ALECIO: 'Equipe 1', BRUNO: 'Equipe 2', REGINALDO: 'Equipe 3' } as const;

function nomeDe(i: ItemImportado): { setor: string; titulo: string; cor: string } {
  if (i.tipo === 'estaleiro') return { setor: 'Estaleiro', titulo: 'Estaleiro de solda', cor: '#3b82f6' };
  if (i.tipo === 'caminhao') return { setor: 'Caminhão', titulo: i.caminhao, cor: '#f97316' };
  if (i.tipo === 'serra') return { setor: 'Recolhimento', titulo: i.ativo, cor: '#f43f5e' };
  if (i.tipo === 'geracao') return { setor: 'Geração', titulo: EQUIPE[i.lider], cor: '#10b981' };
  return { setor: 'Trilheiro', titulo: i.trilheiro, cor: '#06b6d4' };
}
const SITUACAO = { novo: 'Novo', diferente: 'Muda o que já existe', igual: 'Já está igual' };

export function Importar() {
  const [modo, setModo] = useState<'mensagens' | 'planilha'>('mensagens');
  const [texto, setTexto] = useState('');
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [dias, setDias] = useState('15');
  const [conf, setConf] = useState<Conferencia | null>(null);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [resultado, setResultado] = useState<{ salvos: number; erros: string[] } | null>(null);
  const [verIguais, setVerIguais] = useState(false);
  const [pendente, iniciar] = useTransition();
  const campoArquivo = useRef<HTMLInputElement>(null);

  function limpar() {
    setConf(null);
    setResultado(null);
    setMarcados(new Set());
  }

  function ler() {
    limpar();
    const form = new FormData();
    if (modo === 'mensagens') form.set('texto', texto);
    else if (arquivo) form.set('arquivo', arquivo);
    form.set('dias', dias);
    iniciar(async () => {
      try {
        const r = await conferirImportacaoAction(form);
        setConf(r);
        // Só o que é novo vem marcado: trocar um número que já existe é escolha de quem confere.
        setMarcados(new Set(r.linhas.filter((l) => l.situacao === 'novo').map((l) => l.chave)));
      } catch {
        setConf({ linhas: [], avisos: [], erro: 'Não consegui ler. Recarregue a página e tente de novo.' });
      }
    });
  }

  function salvar() {
    const itens = (conf?.linhas ?? []).filter((l) => marcados.has(l.chave)).map((l) => l.item);
    iniciar(async () => {
      try {
        const r = await gravarImportacaoAction(itens);
        setResultado(r);
        if (r.salvos) {
          setConf(null);
          setTexto('');
          setArquivo(null);
          if (campoArquivo.current) campoArquivo.current.value = '';
        }
      } catch {
        setResultado({ salvos: 0, erros: ['Não foi salvo. Recarregue a página e tente de novo.'] });
      }
    });
  }

  const alternar = (chave: string) =>
    setMarcados((m) => {
      const novo = new Set(m);
      if (!novo.delete(chave)) novo.add(chave);
      return novo;
    });

  const linhas = conf?.linhas ?? [];
  const conta = (s: LinhaConferencia['situacao']) => linhas.filter((l) => l.situacao === s).length;
  const visiveis = linhas.filter((l) => verIguais || l.situacao !== 'igual');
  const datas = [...new Set(visiveis.map((l) => l.item.data))];
  const diferentes = linhas.filter((l) => l.situacao === 'diferente');
  const podeLer = modo === 'mensagens' ? !!texto.trim() : !!arquivo;

  return (
    <div className="imp">
      <div className="imp-modos" role="tablist" aria-label="Como importar">
        {([['mensagens', 'Colar mensagens', 'Do grupo do WhatsApp', IconeMensagem], ['planilha', 'Enviar planilha', 'Geração ou Trilheiros', IconeEnviar]] as const).map(([id, titulo, sub, Icone]) => (
          <button key={id} type="button" role="tab" aria-selected={modo === id} className={`imp-modo${modo === id ? ' ativo' : ''}`} onClick={() => { setModo(id); limpar(); }}>
            <span className="imp-modo-icone"><Icone size={22} /></span>
            <b>{titulo}</b>
            <small>{sub}</small>
          </button>
        ))}
      </div>

      <section className="card space-y-3">
        {modo === 'mensagens' ? (
          <>
            <label className="field-label" htmlFor="imp-texto">Mensagens do estaleiro e dos caminhões</label>
            <textarea id="imp-texto" className="imp-texto" rows={9} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={'22/12/2026\n\nCW02\nProdução: 02 soldas\n...'} />
            <p className="text-sm text-ink-muted">Cole como veio no grupo, pode ser vários dias de uma vez. A data precisa estar na mensagem.</p>
          </>
        ) : (
          <>
            <label className={`imp-soltar${arquivo ? ' com-arquivo' : ''}`} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); setArquivo(e.dataTransfer.files[0] ?? null); limpar(); }}>
              <input ref={campoArquivo} type="file" accept=".xlsx,.xlsm" className="sr-only" onChange={(e) => { setArquivo(e.target.files?.[0] ?? null); limpar(); }} />
              <IconeEnviar size={30} />
              <b>{arquivo ? arquivo.name : 'Escolher a planilha'}</b>
              <small>{arquivo ? 'Toque para trocar' : 'Excel da Geração ou dos Trilheiros (.xlsx ou .xlsm)'}</small>
            </label>
            <label className="imp-dias">
              <span>Conferir os</span>
              <select value={dias} onChange={(e) => { setDias(e.target.value); limpar(); }} className="h-11">
                <option value="7">últimos 7 dias</option>
                <option value="15">últimos 15 dias</option>
                <option value="31">últimos 31 dias</option>
                <option value="62">últimos 2 meses</option>
              </select>
            </label>
          </>
        )}
        <button type="button" className="btn btn-primary h-11 w-full sm:w-auto" disabled={!podeLer || pendente} onClick={ler}>
          {pendente && !conf ? 'Lendo...' : 'Ler e conferir'}
        </button>
        <p className="text-xs text-ink-muted">Nada é gravado antes de você conferir e salvar. Observação que já está escrita no sistema não é trocada.</p>
      </section>

      {conf?.erro && <p className="imp-alerta" role="alert">{conf.erro}</p>}
      {conf?.avisos.map((a) => <p key={a} className="imp-alerta" role="status">{a}</p>)}
      {resultado && (
        <div role="status" className="space-y-2">
          {resultado.salvos > 0 && (
            <p className="imp-sucesso">
              <IconeCheck size={20} />
              {resultado.salvos === 1 ? '1 lançamento salvo.' : `${resultado.salvos} lançamentos salvos.`}
              <a href="/admin/usina">Ver na Usina</a>
            </p>
          )}
          {resultado.erros.map((e) => <p key={e} className="imp-alerta">{e}</p>)}
        </div>
      )}

      {linhas.length > 0 && (
        <>
          <div className="imp-resumo">
            <div className="imp-num novo"><b>{conta('novo')}</b><span>novos</span></div>
            <div className="imp-num diferente"><b>{conta('diferente')}</b><span>mudam</span></div>
            <div className="imp-num igual"><b>{conta('igual')}</b><span>já iguais</span></div>
          </div>
          <div className="imp-filtros">
            {diferentes.length > 0 && (
              <button type="button" className="btn btn-ghost h-11" onClick={() => setMarcados((m) => new Set([...m, ...diferentes.map((l) => l.chave)]))}>
                Marcar também os que mudam
              </button>
            )}
            {conta('igual') > 0 && (
              <button type="button" className="btn btn-ghost h-11" aria-pressed={verIguais} onClick={() => setVerIguais(!verIguais)}>
                {verIguais ? 'Esconder os iguais' : 'Mostrar os iguais'}
              </button>
            )}
          </div>

          {!visiveis.length && <p className="imp-sucesso"><IconeCheck size={20} /> Está tudo igual ao que já está no sistema.</p>}

          {datas.map((d) => (
            <section key={d} className="space-y-2" aria-label={tituloDia(d)}>
              <h2 className="imp-dia">{tituloDia(d)}</h2>
              <div className="imp-grade">
                {visiveis.filter((l) => l.item.data === d).map((l) => {
                  const { setor, titulo, cor } = nomeDe(l.item);
                  const marcado = marcados.has(l.chave);
                  return (
                    <label key={l.chave} className={`imp-item ${l.situacao}${marcado ? ' marcado' : ''}`} style={{ '--setor': cor } as React.CSSProperties}>
                      <span className="imp-item-topo">
                        <input type="checkbox" checked={marcado} disabled={l.situacao === 'igual'} onChange={() => alternar(l.chave)} />
                        <span className="imp-item-titulo"><small>{setor}</small><b>{titulo}</b></span>
                        <span className={`imp-selo ${l.situacao}`}>{SITUACAO[l.situacao]}</span>
                      </span>
                      {l.campos.map((c) => (
                        <span key={c.campo} className="imp-campo">
                          <small>{c.campo}</small>
                          <span>
                            {c.atual !== null && <><s>{c.atual}</s> → </>}
                            <b>{c.novo}</b>
                          </span>
                        </span>
                      ))}
                      {l.frase && (
                        <span className="imp-frase">
                          <small>No relatório</small>
                          {l.frase}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </section>
          ))}

          <div className="imp-barra">
            <span>{marcados.size === 0 ? 'Nada marcado' : marcados.size === 1 ? '1 marcado' : `${marcados.size} marcados`}</span>
            <button type="button" className="btn btn-primary h-11" disabled={!marcados.size || pendente} onClick={salvar}>
              {pendente ? 'Salvando...' : 'Salvar marcados'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

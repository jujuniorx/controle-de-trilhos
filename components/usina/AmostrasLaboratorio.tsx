'use client';

import { useActionState } from 'react';
import { IconeCheck, IconeSeta } from '@/components/icones/Icones';
import { ETAPAS, ROTULO_SERIE, desvioRetirada, estadoEtapas, type EtapaAmostra } from '@/lib/domain/farolAmostras';
import type { AmostraLista } from '@/lib/services/farolAmostras';
import { desfazerRetiradaAmostraAction, marcarEtapaAmostraAction, salvarDadosAmostraAction } from '@/app/admin/(protegido)/usina/actions';

// Escritório: as mesmas informações da planilha "Farol de Amostras", no visual do sistema.
// Cada linha é uma amostra; os cinco status da planilha viram bolinhas (verde feita, amarelo em andamento, cinza pendente).
// Tocar na linha abre o detalhe para marcar a próxima etapa e corrigir os dados.

const n = (v: number | null) => (v == null ? '—' : v.toLocaleString('pt-BR'));
const br = (iso: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '—');

function Desvio({ a }: { a: AmostraLista }) {
  const d = desvioRetirada(a.alvo, a.soldaRetirada);
  if (a.naoRetirada) return <span className="amostra-desvio desvio-nao">não retirada</span>;
  if (!d) return null;
  if (d.quando === 'no ponto') return <span className="amostra-desvio desvio-ok">no ponto</span>;
  return <span className={`amostra-desvio ${d.quando === 'depois' ? 'desvio-depois' : 'desvio-antes'}`}>{n(d.soldas)} {d.quando}</span>;
}

function Status({ a }: { a: AmostraLista }) {
  const etapas = estadoEtapas(a);
  return (
    <span className="amostra-status" aria-label={etapas.map((e) => `${e.rotulo}: ${e.estado === 'feita' ? 'feito' : e.estado === 'andamento' ? 'em andamento' : 'pendente'}`).join(', ')}>
      {etapas.map((e) => (
        <span key={e.chave} className={`amostra-bola bola-${a.naoRetirada ? 'pendente' : e.estado}`} title={`${e.rotulo}${e.data ? ` · ${br(e.data)}` : ''}`}>
          {e.estado === 'feita' && !a.naoRetirada ? <IconeCheck width={11} height={11} /> : null}
        </span>
      ))}
    </span>
  );
}

function MarcarEtapa({ a, etapa, hoje }: { a: AmostraLista; etapa: EtapaAmostra; hoje: string }) {
  const [estado, enviar, enviando] = useActionState(marcarEtapaAmostraAction, null);
  const rotulo = ETAPAS.find((e) => e.etapa === etapa)?.rotulo ?? '';
  return (
    <form action={enviar} className="amostra-marcar">
      <input type="hidden" name="id" value={a.id} />
      <input type="hidden" name="etapa" value={etapa} />
      <input type="date" name="data" defaultValue={hoje} aria-label={`Data: ${rotulo}`} className="h-10" />
      {etapa === 'enviada' && (
        <select name="laboratorio" defaultValue={a.laboratorio ?? 'MIB'} aria-label="Laboratório" className="h-10">
          <option value="MIB">MIB</option>
          <option value="IEME">IEME</option>
        </select>
      )}
      {etapa === 'laudo' && <input name="numeroLaudo" placeholder="Nº do laudo" aria-label="Número do laudo" className="h-10" maxLength={40} />}
      <button type="submit" className="farol-botao" disabled={enviando}>{enviando ? 'Salvando…' : `Marcar: ${rotulo.toLowerCase()}`}</button>
      {estado?.erro && <p role="alert" className="w-full text-sm font-semibold text-bad">{estado.erro}</p>}
    </form>
  );
}

function Dados({ a }: { a: AmostraLista }) {
  const [estado, enviar, enviando] = useActionState(salvarDadosAmostraAction, null);
  return (
    <form action={enviar} className="amostra-dados">
      <input type="hidden" name="id" value={a.id} />
      <label>Código<input name="codigo" defaultValue={a.codigo ?? ''} className="h-10" maxLength={20} /></label>
      <label>Nº do laudo<input name="numeroLaudo" defaultValue={a.numeroLaudo ?? ''} className="h-10" maxLength={40} /></label>
      <label>Perfil<input name="perfil" defaultValue={a.perfil ?? ''} className="h-10" maxLength={40} /></label>
      <label>Baixo relevo<input name="baixoRelevo" defaultValue={a.baixoRelevo ?? ''} className="h-10 uppercase" maxLength={40} /></label>
      <div className="amostra-dados-acoes">
        {estado?.ok && <span className="text-sm text-ink-muted">Salvo.</span>}
        <button type="submit" className="farol-botao secundario" disabled={enviando}>{enviando ? 'Salvando…' : 'Salvar dados'}</button>
      </div>
    </form>
  );
}

function Linha({ a, hoje, aberta }: { a: AmostraLista; hoje: string; aberta: boolean }) {
  const etapas = estadoEtapas(a);
  const prox = a.naoRetirada ? null : (etapas.find((e) => e.estado === 'andamento')?.chave ?? null);
  return (
    <details className="amostra-linha" open={aberta}>
      <summary>
        <span className="amostra-col-cod">
          <b>{a.codigo ?? '—'}</b>
          <small>{a.naoRetirada ? 'sem retirada' : br(a.retiradaEm)}</small>
        </span>
        <span className={`amostra-serie serie-${a.serie}`}>{ROTULO_SERIE[a.serie]}</span>
        <span className="amostra-col-solda">
          <b>{n(a.soldaRetirada)}</b>
          <small>ponto {n(a.alvo)} <Desvio a={a} /></small>
        </span>
        <span className="amostra-col-lab">{a.laboratorio ?? '—'}</span>
        <Status a={a} />
        <span className="amostra-col-laudo">{a.numeroLaudo ?? '—'}</span>
        <span className="amostra-col-perfil">
          <span>{a.perfil ?? '—'}</span>
          <small>{a.baixoRelevo ?? ''}</small>
        </span>
        <span className="amostra-seta" aria-hidden><IconeSeta width={16} height={16} /></span>
      </summary>
      <div className="amostra-detalhe">
        <ol className="amostra-etapas">
          {etapas.map((e) => (
            <li key={e.chave} className={a.naoRetirada ? '' : e.estado === 'feita' ? 'feita' : e.estado === 'andamento' ? 'atual' : ''}>
              <span className="amostra-ponto">{e.estado === 'feita' && !a.naoRetirada ? <IconeCheck width={14} height={14} /> : null}</span>
              <span>{e.rotulo}<small>{e.data ? br(e.data) : e.estado === 'andamento' && !a.naoRetirada ? 'em andamento' : ''}</small></span>
            </li>
          ))}
        </ol>
        {prox && prox !== 'retirada' && <MarcarEtapa a={a} etapa={prox} hoje={hoje} />}
        {prox === 'retirada' && <p className="text-sm text-ink-muted">A retirada é marcada pela equipe na tela de Produção.</p>}
        <Dados a={a} />
        {a.retiradaEm && !a.enviadaEm && (
          <form action={desfazerRetiradaAmostraAction} className="flex justify-end">
            <input type="hidden" name="id" value={a.id} />
            <button type="submit" className="text-sm font-semibold text-ink-muted underline">Desfazer retirada</button>
          </form>
        )}
      </div>
    </details>
  );
}

export function AmostrasLaboratorio({ amostras, hoje }: { amostras: AmostraLista[]; hoje: string }) {
  const emAndamento = amostras.filter((a) => !a.naoRetirada && !a.armazenadaEm);
  const concluidas = amostras.filter((a) => a.naoRetirada || a.armazenadaEm);
  const porAno = new Map<string, AmostraLista[]>();
  for (const a of concluidas) {
    const ano = (a.retiradaEm ?? '—').slice(0, 4);
    porAno.set(ano, [...(porAno.get(ano) ?? []), a]);
  }
  const cabecalho = (
    <div className="amostra-cab" aria-hidden>
      <span>Código · data</span><span>Amostra</span><span>Solda · ponto</span><span>Laboratório</span><span>Status</span><span>Laudo</span><span>Perfil · baixo relevo</span><span />
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h3 className="section-title">Amostras</h3>
        <p className="amostra-legenda">
          <span><i className="amostra-bola bola-feita" />feito</span>
          <span><i className="amostra-bola bola-andamento" />em andamento</span>
          <span><i className="amostra-bola bola-pendente" />pendente</span>
          <span className="text-ink-dim">retirada · envio · laudo · validação · armazenamento</span>
        </p>
      </div>

      <div className="amostra-tabela">
        <p className="amostra-grupo">Em andamento <b>{emAndamento.length}</b></p>
        {cabecalho}
        {emAndamento.length === 0 && <p className="px-4 py-3 text-sm text-ink-muted">Nenhuma amostra em andamento.</p>}
        {emAndamento.map((a, i) => <Linha key={a.id} a={a} hoje={hoje} aberta={i === 0} />)}
      </div>

      {[...porAno.entries()].map(([ano, lista]) => (
        <details key={ano} className="amostra-tabela amostra-ano">
          <summary className="amostra-grupo">{ano === '—' ? 'Sem data' : ano} <b>{lista.length}</b></summary>
          {cabecalho}
          {lista.map((a) => <Linha key={a.id} a={a} hoje={hoje} aberta={false} />)}
        </details>
      ))}
    </div>
  );
}

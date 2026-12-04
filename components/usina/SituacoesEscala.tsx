'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { PALETA, estiloSituacao, limparLetra, sugerirLetra, validarSituacao, type Situacao } from '@/lib/usina/escala';
import { IconeEditar, IconeMais, IconeLixeira } from '@/components/icones/Icones';

type Resultado = { ok: boolean; erro?: string };

interface Acoes {
  salvar: (dados: { codigo?: string; nome: string; letra: string; cor: string }) => Promise<Resultado>;
  mudarAtiva: (codigo: string, ativa: boolean) => Promise<Resultado>;
  apagar: (codigo: string) => Promise<Resultado>;
}

/**
 * Situações da escala: criar, editar nome/letra/cor, desativar, reativar e apagar.
 * A cor sai de uma paleta pronta, para a escala continuar legível.
 */
export function SituacoesEscala({ situacoes, emUso, acoes, onFechar }: { situacoes: Situacao[]; emUso: string[]; acoes: Acoes; onFechar: () => void }) {
  const [editando, setEditando] = useState<string | 'nova' | null>(null);
  const [confirmarApagar, setConfirmarApagar] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [pendente, iniciar] = useTransition();
  const usadas = new Set(emUso);

  function rodar(acao: () => Promise<Resultado>, okTexto: string) {
    setErro('');
    setAviso('');
    iniciar(async () => {
      try {
        const r = await acao();
        if (r.ok) {
          setAviso(okTexto);
          setEditando(null);
          setConfirmarApagar(null);
        } else setErro(r.erro ?? 'Não foi possível salvar.');
      } catch {
        setErro('Não foi salvo: esta tela está desatualizada. Recarregue a página (F5).');
      }
    });
  }

  const ativas = situacoes.filter((s) => s.ativa);
  const inativas = situacoes.filter((s) => !s.ativa);

  return (
    <section className="escala-situacoes" aria-labelledby="titulo-situacoes">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p id="titulo-situacoes" className="font-semibold">Situações da escala</p>
          <p className="hint">Desativar tira a situação dos botões e da legenda. Os dias que já foram marcados com ela continuam na escala.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {editando !== 'nova' && (
            <button type="button" className="btn btn-secondary h-11 inline-flex items-center gap-2" onClick={() => { setEditando('nova'); setErro(''); setAviso(''); }}>
              <IconeMais /> Nova situação
            </button>
          )}
          <button type="button" className="btn btn-ghost h-11" onClick={onFechar}>
            Fechar
          </button>
        </div>
      </div>

      {editando === 'nova' && (
        <FormSituacao situacoes={situacoes} pendente={pendente} onCancelar={() => setEditando(null)} onSalvar={(d) => rodar(() => acoes.salvar(d), `${d.nome} criada.`)} />
      )}

      <ul className="escala-sit-lista">
        {[...ativas, ...inativas].map((s) => {
          const est = estiloSituacao(s);
          if (editando === s.codigo) {
            return (
              <li key={s.codigo}>
                <FormSituacao situacao={s} situacoes={situacoes} pendente={pendente} onCancelar={() => setEditando(null)} onSalvar={(d) => rodar(() => acoes.salvar(d), `${d.nome} salva.`)} />
              </li>
            );
          }
          const podeApagar = !s.fixa && !usadas.has(s.codigo);
          return (
            <li key={s.codigo} className="escala-sit-linha" data-inativa={s.ativa ? undefined : 'true'}>
              <span className="escala-amostra escala-amostra-g" style={est.style}>{est.letra}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{s.nome}</span>
                <span className="block text-xs text-ink-muted">
                  {s.fixa ? 'Fixa: é a que conta no "Em operação"' : s.ativa ? (usadas.has(s.codigo) ? 'Em uso na escala' : 'Ainda não usada') : 'Desativada'}
                </span>
              </span>
              <span className="flex flex-wrap justify-end gap-1">
                <button type="button" className="btn btn-ghost h-10 px-3 text-sm inline-flex items-center gap-1" disabled={pendente} onClick={() => { setEditando(s.codigo); setErro(''); setAviso(''); setConfirmarApagar(null); }}>
                  <IconeEditar /> Editar
                </button>
                {!s.fixa && (
                  <button
                    type="button"
                    className="btn btn-ghost h-10 px-3 text-sm"
                    disabled={pendente}
                    onClick={() => rodar(() => acoes.mudarAtiva(s.codigo, !s.ativa), s.ativa ? `${s.nome} desativada.` : `${s.nome} reativada.`)}
                  >
                    {s.ativa ? 'Desativar' : 'Reativar'}
                  </button>
                )}
                {podeApagar &&
                  (confirmarApagar === s.codigo ? (
                    <>
                      <button type="button" className="btn btn-danger h-10 px-3 text-sm" disabled={pendente} onClick={() => rodar(() => acoes.apagar(s.codigo), `${s.nome} apagada.`)}>
                        Apagar de vez
                      </button>
                      <button type="button" className="btn btn-ghost h-10 px-3 text-sm" onClick={() => setConfirmarApagar(null)}>
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <button type="button" className="btn btn-ghost h-10 px-3 text-sm inline-flex items-center gap-1" disabled={pendente} onClick={() => setConfirmarApagar(s.codigo)} aria-label={`Apagar ${s.nome}`}>
                      <IconeLixeira /> Apagar
                    </button>
                  ))}
              </span>
            </li>
          );
        })}
      </ul>
      <div aria-live="polite">
        {erro && <p role="alert" className="text-sm text-bad">{erro}</p>}
        {aviso && !erro && <p className="text-sm text-ok">{aviso}</p>}
      </div>
    </section>
  );
}

export function FormSituacao({
  situacao,
  situacoes,
  pendente,
  onSalvar,
  onCancelar,
}: {
  situacao?: Situacao;
  situacoes: Situacao[];
  pendente: boolean;
  onSalvar: (d: { codigo?: string; nome: string; letra: string; cor: string }) => void;
  onCancelar: () => void;
}) {
  const outras = situacoes.filter((s) => s.codigo !== situacao?.codigo);
  const corOcupada = (chave: string) => outras.find((o) => o.ativa && o.cor === chave);
  const [nome, setNome] = useState(situacao?.nome ?? '');
  const [letra, setLetra] = useState(situacao?.letra ?? '');
  const [letraMexida, setLetraMexida] = useState(Boolean(situacao));
  const [cor, setCor] = useState(situacao?.cor ?? PALETA.find((c) => !corOcupada(c.chave))?.chave ?? '');
  const [erro, setErro] = useState('');
  const fixa = situacao?.fixa ?? false;
  const ativa = situacao?.ativa ?? true;

  function enviar(e: FormEvent) {
    e.preventDefault();
    const dados = { codigo: situacao?.codigo, nome: nome.trim(), letra: fixa ? '' : limparLetra(letra), cor };
    const msg = validarSituacao(dados, situacoes);
    if (msg) {
      setErro(msg);
      return;
    }
    setErro('');
    onSalvar(dados);
  }

  const previa = estiloSituacao({ codigo: 'previa', nome, letra: fixa ? '' : limparLetra(letra), cor, ativa: true, fixa, ordem: 0 });

  return (
    <form onSubmit={enviar} className="escala-sit-form">
      <p className="font-semibold">{situacao ? `Editar ${situacao.nome}` : 'Nova situação'}</p>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_120px]">
        <div className="field">
          <label htmlFor="sit-nome">Nome</label>
          <input
            id="sit-nome"
            value={nome}
            disabled={fixa}
            maxLength={30}
            autoFocus={!fixa}
            placeholder="Ex.: Treinamento"
            onChange={(e) => {
              setNome(e.target.value);
              if (!letraMexida) setLetra(sugerirLetra(e.target.value, outras));
            }}
            className="h-11"
          />
        </div>
        <div className="field">
          <label htmlFor="sit-letra">Letra</label>
          <input
            id="sit-letra"
            value={fixa ? '' : letra}
            disabled={fixa}
            maxLength={2}
            placeholder={fixa ? 'Sem letra' : 'Ex.: T'}
            onChange={(e) => {
              setLetra(limparLetra(e.target.value));
              setLetraMexida(true);
            }}
            className="h-11 text-center font-bold uppercase"
          />
        </div>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Cor</legend>
        <div className="escala-paleta" role="radiogroup" aria-label="Cor da situação">
          {PALETA.map((c) => {
            const ocupada = ativa ? corOcupada(c.chave) : undefined;
            const est = estiloSituacao({ codigo: c.chave, nome: c.nome, letra: fixa ? '' : limparLetra(letra), cor: c.chave, ativa: true, fixa, ordem: 0 });
            return (
              <button
                key={c.chave}
                type="button"
                role="radio"
                aria-checked={cor === c.chave}
                aria-label={ocupada ? `${c.nome}, já é da situação ${ocupada.nome}` : c.nome}
                title={ocupada ? `Já é da situação ${ocupada.nome}` : c.nome}
                disabled={Boolean(ocupada)}
                onClick={() => setCor(c.chave)}
                className="escala-cor"
                data-ativo={cor === c.chave ? 'true' : undefined}
                style={est.style}
              >
                {est.letra}
              </button>
            );
          })}
        </div>
        <p className="hint mt-1">As cores apagadas já são de outra situação ativa.</p>
      </fieldset>

      <div className="flex items-center gap-3">
        <span className="text-sm text-ink-muted">Como fica:</span>
        <span className="escala-amostra escala-amostra-g" style={previa.style}>{previa.letra}</span>
        <span className="text-sm font-semibold">{nome.trim() || 'Nome da situação'}</span>
      </div>

      {erro && <p role="alert" className="text-sm text-bad">{erro}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary h-11" disabled={pendente}>
          {pendente ? 'Salvando...' : situacao ? 'Salvar' : 'Criar situação'}
        </button>
        <button type="button" className="btn btn-ghost h-11" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

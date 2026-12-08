'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { validarGrupo, validarItem, limparDetalhe, type GrupoEscala, type ItemEscala, type LinhasEscala as Linhas } from '@/lib/usina/escala';
import type { PedidoLinhas } from '@/lib/services/linhasEscala';
import { IconeEditar, IconeMais, IconeLixeira, IconeSeta } from '@/components/icones/Icones';

type Resultado = { ok: boolean; erro?: string };

const porOrdem = <T extends { ordem: number }>(a: T, b: T) => a.ordem - b.ordem;
const BTN = 'btn btn-ghost h-10 px-3 text-sm inline-flex items-center gap-1';

/**
 * Grupos e linhas da escala: criar, renomear, mudar de grupo, subir e descer, desativar e apagar.
 * Desativar tira dos meses novos; os dias já marcados continuam. Só apaga de vez o que nunca foi usado.
 */
export function LinhasEscala({ linhas, usadas, acao, onFechar }: { linhas: Linhas; usadas: string[]; acao: (p: PedidoLinhas) => Promise<Resultado>; onFechar: () => void }) {
  // 'grupo:novo', 'grupo:<id>', 'item:novo:<grupoId>', 'item:<id>'
  const [editando, setEditando] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [pendente, iniciar] = useTransition();
  const emUso = new Set(usadas);
  const grupos = [...linhas.grupos].sort(porOrdem);

  function rodar(pedido: PedidoLinhas, okTexto: string) {
    setErro('');
    setAviso('');
    iniciar(async () => {
      try {
        const r = await acao(pedido);
        if (r.ok) {
          setAviso(okTexto);
          setEditando(null);
          setConfirmar(null);
        } else setErro(r.erro ?? 'Não foi possível salvar.');
      } catch {
        setErro('Não foi salvo: esta tela está desatualizada. Recarregue a página (F5).');
      }
    });
  }

  const abrir = (chave: string) => {
    setEditando(chave);
    setConfirmar(null);
    setErro('');
    setAviso('');
  };

  return (
    <section className="escala-situacoes" aria-labelledby="titulo-linhas">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p id="titulo-linhas" className="font-semibold">Linhas da escala</p>
          <p className="hint">
            Linha nova aparece na hora na escala. A escala automática aprende o ritmo dela depois de 2 semanas preenchidas. Desativar tira dos
            meses novos; os dias já marcados continuam.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {editando !== 'grupo:novo' && (
            <button type="button" className="btn btn-secondary h-11 inline-flex items-center gap-2" onClick={() => abrir('grupo:novo')}>
              <IconeMais /> Novo grupo
            </button>
          )}
          <button type="button" className="btn btn-ghost h-11" onClick={onFechar}>
            Fechar
          </button>
        </div>
      </div>

      {editando === 'grupo:novo' && (
        <FormGrupo grupos={linhas.grupos} pendente={pendente} onCancelar={() => setEditando(null)} onSalvar={(nome) => rodar({ tipo: 'grupo', op: 'salvar', nome }, `Grupo ${nome} criado.`)} />
      )}

      {grupos.map((g, gi) => {
        const itens = linhas.itens.filter((i) => i.grupoId === g.id).sort(porOrdem);
        return (
          <div key={g.id} className="escala-linhas-grupo" data-inativa={g.ativo ? undefined : 'true'}>
            {editando === `grupo:${g.id}` ? (
              <FormGrupo grupo={g} grupos={linhas.grupos} pendente={pendente} onCancelar={() => setEditando(null)} onSalvar={(nome) => rodar({ tipo: 'grupo', op: 'salvar', id: g.id, nome }, `Grupo ${nome} salvo.`)} />
            ) : (
              <div className="escala-linhas-cab">
                <span className="min-w-0 flex-1">
                  <span className="block font-bold uppercase tracking-wide text-sm">{g.nome}</span>
                  <span className="block text-xs text-ink-muted">
                    {g.ativo ? `${itens.filter((i) => i.ativo).length} ${itens.filter((i) => i.ativo).length === 1 ? 'linha ativa' : 'linhas ativas'}` : 'Grupo desativado: as linhas dele não aparecem nos meses novos'}
                  </span>
                </span>
                <Ordem
                  nome={g.nome}
                  primeiro={gi === 0}
                  ultimo={gi === grupos.length - 1}
                  pendente={pendente}
                  onMover={(d) => rodar({ tipo: 'grupo', op: 'mover', id: g.id, direcao: d }, `${g.nome} ${d === -1 ? 'subiu' : 'desceu'}.`)}
                />
                <button type="button" className={BTN} disabled={pendente} onClick={() => abrir(`grupo:${g.id}`)}>
                  <IconeEditar /> Renomear
                </button>
                <button type="button" className={BTN} disabled={pendente} onClick={() => rodar({ tipo: 'grupo', op: 'ativo', id: g.id, ativo: !g.ativo }, g.ativo ? `${g.nome} desativado.` : `${g.nome} reativado.`)}>
                  {g.ativo ? 'Desativar' : 'Reativar'}
                </button>
                {itens.length === 0 && (
                  <Apagar
                    nome={g.nome}
                    confirmando={confirmar === `grupo:${g.id}`}
                    pendente={pendente}
                    onPedir={() => setConfirmar(`grupo:${g.id}`)}
                    onCancelar={() => setConfirmar(null)}
                    onApagar={() => rodar({ tipo: 'grupo', op: 'apagar', id: g.id }, `Grupo ${g.nome} apagado.`)}
                  />
                )}
              </div>
            )}

            <ul className="escala-sit-lista">
              {itens.map((it, ii) => {
                if (editando === `item:${it.id}`) {
                  return (
                    <li key={it.id}>
                      <FormItem
                        item={it}
                        linhas={linhas}
                        pendente={pendente}
                        onCancelar={() => setEditando(null)}
                        onSalvar={(d) => rodar({ tipo: 'item', op: 'salvar', id: it.id, ...d }, `${d.rotulo} salva.`)}
                      />
                    </li>
                  );
                }
                const usada = emUso.has(it.id);
                return (
                  <li key={it.id} className="escala-sit-linha" data-inativa={it.ativo ? undefined : 'true'}>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">
                        {it.rotulo}
                        {it.detalhe && <span className="ml-2 text-xs font-normal text-ink-muted">{it.detalhe}</span>}
                      </span>
                      <span className="block text-xs text-ink-muted">{!it.ativo ? 'Desativada' : usada ? 'Em uso na escala' : 'Ainda sem dias marcados'}</span>
                    </span>
                    <span className="flex flex-wrap justify-end gap-1">
                      <Ordem
                        nome={it.rotulo}
                        primeiro={ii === 0}
                        ultimo={ii === itens.length - 1}
                        pendente={pendente}
                        onMover={(d) => rodar({ tipo: 'item', op: 'mover', id: it.id, direcao: d }, `${it.rotulo} ${d === -1 ? 'subiu' : 'desceu'}.`)}
                      />
                      <button type="button" className={BTN} disabled={pendente} onClick={() => abrir(`item:${it.id}`)}>
                        <IconeEditar /> Editar
                      </button>
                      <button type="button" className={BTN} disabled={pendente} onClick={() => rodar({ tipo: 'item', op: 'ativo', id: it.id, ativo: !it.ativo }, it.ativo ? `${it.rotulo} desativada.` : `${it.rotulo} reativada.`)}>
                        {it.ativo ? 'Desativar' : 'Reativar'}
                      </button>
                      {!usada && (
                        <Apagar
                          nome={it.rotulo}
                          confirmando={confirmar === `item:${it.id}`}
                          pendente={pendente}
                          onPedir={() => setConfirmar(`item:${it.id}`)}
                          onCancelar={() => setConfirmar(null)}
                          onApagar={() => rodar({ tipo: 'item', op: 'apagar', id: it.id }, `${it.rotulo} apagada.`)}
                        />
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>

            {editando === `item:novo:${g.id}` ? (
              <FormItem
                grupoId={g.id}
                linhas={linhas}
                pendente={pendente}
                onCancelar={() => setEditando(null)}
                onSalvar={(d) => rodar({ tipo: 'item', op: 'salvar', ...d }, `${d.rotulo} criada.`)}
              />
            ) : (
              <button type="button" className="btn btn-ghost h-10 px-3 text-sm inline-flex items-center gap-1 justify-self-start" disabled={pendente} onClick={() => abrir(`item:novo:${g.id}`)}>
                <IconeMais /> Nova linha em {g.nome}
              </button>
            )}
          </div>
        );
      })}

      <div aria-live="polite">
        {erro && <p role="alert" className="text-sm text-bad">{erro}</p>}
        {aviso && !erro && <p className="text-sm text-ok">{aviso}</p>}
      </div>
    </section>
  );
}

function Ordem({ nome, primeiro, ultimo, pendente, onMover }: { nome: string; primeiro: boolean; ultimo: boolean; pendente: boolean; onMover: (d: -1 | 1) => void }) {
  return (
    <>
      <button type="button" className="btn btn-ghost h-10 w-10 p-0 inline-flex items-center justify-center" disabled={pendente || primeiro} onClick={() => onMover(-1)} aria-label={`Subir ${nome}`} title="Subir">
        <IconeSeta style={{ transform: 'rotate(180deg)' }} />
      </button>
      <button type="button" className="btn btn-ghost h-10 w-10 p-0 inline-flex items-center justify-center" disabled={pendente || ultimo} onClick={() => onMover(1)} aria-label={`Descer ${nome}`} title="Descer">
        <IconeSeta />
      </button>
    </>
  );
}

function Apagar({ nome, confirmando, pendente, onPedir, onCancelar, onApagar }: { nome: string; confirmando: boolean; pendente: boolean; onPedir: () => void; onCancelar: () => void; onApagar: () => void }) {
  if (confirmando) {
    return (
      <>
        <button type="button" className="btn btn-danger h-10 px-3 text-sm" disabled={pendente} onClick={onApagar}>
          Apagar de vez
        </button>
        <button type="button" className="btn btn-ghost h-10 px-3 text-sm" onClick={onCancelar}>
          Cancelar
        </button>
      </>
    );
  }
  return (
    <button type="button" className={BTN} disabled={pendente} onClick={onPedir} aria-label={`Apagar ${nome}`}>
      <IconeLixeira /> Apagar
    </button>
  );
}

function FormGrupo({ grupo, grupos, pendente, onSalvar, onCancelar }: { grupo?: GrupoEscala; grupos: GrupoEscala[]; pendente: boolean; onSalvar: (nome: string) => void; onCancelar: () => void }) {
  const [nome, setNome] = useState(grupo?.nome ?? '');
  const [erro, setErro] = useState('');
  function enviar(e: FormEvent) {
    e.preventDefault();
    const msg = validarGrupo({ id: grupo?.id, nome }, grupos);
    if (msg) return setErro(msg);
    setErro('');
    onSalvar(nome.trim());
  }
  return (
    <form onSubmit={enviar} className="escala-sit-form">
      <p className="font-semibold">{grupo ? `Renomear ${grupo.nome}` : 'Novo grupo'}</p>
      <div className="field">
        <label htmlFor={`grupo-nome-${grupo?.id ?? 'novo'}`}>Nome do grupo</label>
        <input id={`grupo-nome-${grupo?.id ?? 'novo'}`} value={nome} maxLength={30} autoFocus placeholder="Ex.: Pórticos" onChange={(e) => setNome(e.target.value)} className="h-11" />
      </div>
      {erro && <p role="alert" className="text-sm text-bad">{erro}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary h-11" disabled={pendente}>
          {pendente ? 'Salvando...' : grupo ? 'Salvar' : 'Criar grupo'}
        </button>
        <button type="button" className="btn btn-ghost h-11" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

function FormItem({
  item,
  grupoId,
  linhas,
  pendente,
  onSalvar,
  onCancelar,
}: {
  item?: ItemEscala;
  grupoId?: string;
  linhas: Linhas;
  pendente: boolean;
  onSalvar: (d: { rotulo: string; detalhe: string; grupoId: string }) => void;
  onCancelar: () => void;
}) {
  const [rotulo, setRotulo] = useState(item?.rotulo ?? '');
  const [detalhe, setDetalhe] = useState(item?.detalhe ?? '');
  const [grupo, setGrupo] = useState(item?.grupoId ?? grupoId ?? '');
  const [erro, setErro] = useState('');
  const sufixo = item?.id ?? `novo-${grupoId}`;
  function enviar(e: FormEvent) {
    e.preventDefault();
    const d = { rotulo: rotulo.trim(), detalhe: limparDetalhe(detalhe), grupoId: grupo };
    const msg = validarItem({ id: item?.id, ...d }, linhas);
    if (msg) return setErro(msg);
    setErro('');
    onSalvar(d);
  }
  return (
    <form onSubmit={enviar} className="escala-sit-form">
      <p className="font-semibold">{item ? `Editar ${item.rotulo}` : 'Nova linha'}</p>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_140px_minmax(0,1fr)]">
        <div className="field">
          <label htmlFor={`item-nome-${sufixo}`}>Nome</label>
          <input id={`item-nome-${sufixo}`} value={rotulo} maxLength={30} autoFocus placeholder="Ex.: CW04 ou Marcos" onChange={(e) => setRotulo(e.target.value)} className="h-11" />
        </div>
        <div className="field">
          <label htmlFor={`item-detalhe-${sufixo}`}>Subtítulo (opcional)</label>
          <input id={`item-detalhe-${sufixo}`} value={detalhe} maxLength={12} placeholder="Ex.: E19" onChange={(e) => setDetalhe(e.target.value)} className="h-11" />
        </div>
        <div className="field">
          <label htmlFor={`item-grupo-${sufixo}`}>Grupo</label>
          <select id={`item-grupo-${sufixo}`} value={grupo} onChange={(e) => setGrupo(e.target.value)} className="h-11">
            {[...linhas.grupos].sort(porOrdem).map((g) => (
              <option key={g.id} value={g.id}>
                {g.nome}
                {g.ativo ? '' : ' (desativado)'}
              </option>
            ))}
          </select>
        </div>
      </div>
      <p className="hint">O subtítulo aparece menor, embaixo do nome (como o E17 do CW01).</p>
      {erro && <p role="alert" className="text-sm text-bad">{erro}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary h-11" disabled={pendente}>
          {pendente ? 'Salvando...' : item ? 'Salvar' : 'Criar linha'}
        </button>
        <button type="button" className="btn btn-ghost h-11" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

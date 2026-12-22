'use client';

import { useActionState, useState } from 'react';
import { criarReservaAction, mexerReservaAction, type ResultadoManut } from '@/app/manutencao/(protegido)/actions';
import { IconeMais } from '@/components/icones/Icones';
import { TEXTO_RESERVA, estadoReserva } from '@/lib/domain/manutencaoExtras';
import { UNIDADES, formatarQuantidade } from '@/lib/domain/manutencaoTrilheiro';

export interface ReservaTela {
  id: string;
  nome: string;
  unidade: string;
  minimo: number;
  saldo: number;
  ultima: string | null;
}

const COR: Record<string, string> = { ZERADA: 'PAROU', ABAIXO: 'PAROU', NO_MINIMO: 'RESTRICAO', OK: 'OK' };

/** Cadastro de uma peça que precisa ter de reserva na usina. */
export function NovaReserva() {
  const [estado, acao, enviando] = useActionState<ResultadoManut | null, FormData>(criarReservaAction, null);
  return (
    <details className="mt-card mt-abrir" key={estado?.quando}>
      <summary>
        <span className="mt-h2" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <IconeMais size={18} strokeWidth={2.6} /> Adicionar peça reserva
        </span>
      </summary>
      <form action={acao} className="mt-form">
        <div className="mt-campo">
          <label htmlFor="r-nome">Peça</label>
          <input id="r-nome" name="nome" required maxLength={80} placeholder="Ex.: Pino da garra" />
        </div>
        <div className="mt-linha-campos">
          <div className="mt-campo">
            <label htmlFor="r-unidade">Unidade</label>
            <select id="r-unidade" name="unidade" defaultValue="un">
              {UNIDADES.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-campo">
            <label htmlFor="r-minimo">Mínimo na usina</label>
            <input id="r-minimo" name="minimo" inputMode="decimal" required defaultValue="1" />
          </div>
          <div className="mt-campo">
            <label htmlFor="r-saldo">Saldo atual</label>
            <input id="r-saldo" name="saldo" inputMode="decimal" required defaultValue="0" />
          </div>
        </div>
        {estado?.erro && (
          <p role="alert" className="mt-erro">
            {estado.erro}
          </p>
        )}
        <button type="submit" className="mt-btn mt-btn--cheio" disabled={enviando}>
          {enviando ? 'Salvando...' : 'Adicionar'}
        </button>
      </form>
      {estado?.ok && <p className="mt-ok">{estado.mensagem}</p>}
    </details>
  );
}

type Modo = null | 'ENTRADA' | 'AJUSTE' | 'MINIMO';
const ROTULO: Record<Exclude<Modo, null>, string> = { ENTRADA: 'Quantidade recebida', AJUSTE: 'Quantidade contada', MINIMO: 'Mínimo na usina' };

/** Uma peça reserva: saldo contra o mínimo, e entrada, ajuste, mínimo ou tirar da lista. */
export function CartaoReserva({ r }: { r: ReservaTela }) {
  const [modo, setModo] = useState<Modo>(null);
  const [estado, acao, enviando] = useActionState<ResultadoManut | null, FormData>(async (p, f) => {
    const res = await mexerReservaAction(p, f);
    if (res.ok) setModo(null);
    return res;
  }, null);
  const est = estadoReserva(r.saldo, r.minimo);
  const pct = r.minimo > 0 ? Math.min(100, Math.round((r.saldo / (r.minimo * 2)) * 100)) : 100;
  return (
    <article className={`mt-card mt-reserva mt-reserva--${est}`}>
      <div className="mt-reserva-topo">
        <b className="mt-reserva-nome">{r.nome}</b>
        <span className={`mt-pill mt-pill--${COR[est]}`}>{TEXTO_RESERVA[est]}</span>
      </div>
      <div className="mt-reserva-numeros">
        <span>
          <b>{formatarQuantidade(r.saldo)}</b> {r.unidade} na usina
        </span>
        <span className="mt-meta">mínimo {formatarQuantidade(r.minimo)}</span>
      </div>
      <div className="mt-barra" aria-hidden="true">
        <span style={{ width: `${pct}%` }} className={`mt-barra-cheio mt-barra--${COR[est]}`} />
        <span className="mt-barra-minimo" style={{ left: '50%' }} />
      </div>
      {r.ultima && <span className="mt-meta">{r.ultima}</span>}
      {modo ? (
        <form action={acao} className="mt-linha-adicionar">
          <input type="hidden" name="id" value={r.id} />
          <input type="hidden" name="tipo" value={modo} />
          <input className="mt-entrada" name="valor" inputMode="decimal" aria-label={ROTULO[modo]} placeholder={ROTULO[modo]} autoFocus required defaultValue={modo === 'MINIMO' ? formatarQuantidade(r.minimo) : modo === 'AJUSTE' ? formatarQuantidade(r.saldo) : ''} />
          <button type="submit" className="mt-btn mt-btn--pequeno" disabled={enviando}>
            Salvar
          </button>
          <button type="button" className="mt-btn mt-btn--sec mt-btn--pequeno" onClick={() => setModo(null)}>
            Voltar
          </button>
        </form>
      ) : (
        <div className="mt-chips-botoes">
          <button type="button" className="mt-chip-btn" onClick={() => setModo('ENTRADA')}>
            <IconeMais size={14} strokeWidth={2.6} /> Registrar entrada
          </button>
          <button type="button" className="mt-chip-btn" onClick={() => setModo('AJUSTE')}>
            Ajustar saldo
          </button>
          <button type="button" className="mt-chip-btn" onClick={() => setModo('MINIMO')}>
            Alterar mínimo
          </button>
          <form
            action={acao}
            onSubmit={(e) => {
              if (!window.confirm(`Remover ${r.nome} da lista de peças reserva?`)) e.preventDefault();
            }}
          >
            <input type="hidden" name="id" value={r.id} />
            <input type="hidden" name="tipo" value="TIRAR" />
            <button type="submit" className="mt-chip-btn">
              Remover da lista
            </button>
          </form>
        </div>
      )}
      {estado?.erro && (
        <p role="alert" className="mt-erro">
          {estado.erro}
        </p>
      )}
    </article>
  );
}

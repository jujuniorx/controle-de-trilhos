'use client';

import { useActionState, useEffect, useRef, useState, type ReactNode } from 'react';
import { IconeAlerta, IconeCheck } from '@/components/icones/Icones';
import type { ResultadoConfig } from '@/app/admin/(protegido)/configuracoes/actions';

type Acao = (prev: ResultadoConfig | null, formData: FormData) => Promise<ResultadoConfig>;

/**
 * Formulário de uma seção das Configurações. O que está na tela vai como JSON no campo "payload".
 * O botão só acende quando há alteração; depois de salvar, a seção passa a valer como "salva".
 */
export function FormConfig({
  acao,
  payload,
  extras,
  children,
  rotuloSalvar = 'Salvar',
  aoDesfazer,
}: {
  acao: Acao;
  payload: unknown;
  extras?: Record<string, string>;
  children: ReactNode;
  rotuloSalvar?: string;
  aoDesfazer?: () => void;
}) {
  const [estado, formAction, enviando] = useActionState(acao, null);
  const json = JSON.stringify(payload);
  const [salvo, setSalvo] = useState(json);
  const ultimo = useRef<number | undefined>(undefined);
  const enviado = useRef(json);

  useEffect(() => {
    if (estado?.ok && estado.quando && estado.quando !== ultimo.current) {
      ultimo.current = estado.quando;
      setSalvo(enviado.current);
    }
  }, [estado]);

  const alterado = json !== salvo;

  return (
    <form
      action={(fd) => {
        enviado.current = json;
        formAction(fd);
      }}
      className="cfg-form"
    >
      {extras && Object.entries(extras).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <input type="hidden" name="payload" value={json} />
      {children}
      <div className={`cfg-rodape ${alterado ? 'cfg-rodape--sujo' : ''}`}>
        <p className="cfg-status" role="status" aria-live="polite">
          {alterado ? (
            <span className="cfg-status-sujo">Alterações não salvas</span>
          ) : estado ? (
            <span className={estado.ok ? 'cfg-status-ok' : 'cfg-status-erro'}>
              {estado.ok ? <IconeCheck size={15} /> : <IconeAlerta size={15} />}
              {estado.mensagem}
            </span>
          ) : null}
          {alterado && estado && !estado.ok && (
            <span className="cfg-status-erro">
              <IconeAlerta size={15} />
              {estado.mensagem}
            </span>
          )}
        </p>
        <div className="cfg-rodape-acoes">
          {alterado && aoDesfazer && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={aoDesfazer}>
              Desfazer
            </button>
          )}
          <button type="submit" className="btn btn-primary btn-sm" disabled={!alterado || enviando}>
            {enviando ? 'Salvando…' : rotuloSalvar}
          </button>
        </div>
      </div>
    </form>
  );
}

/** Campo de número que aceita vírgula e devolve número (ou NaN enquanto está incompleto). */
export function CampoNumero({
  id,
  valor,
  aoMudar,
  unidade,
  rotulo,
  casas = 0,
  largura = 'normal',
  ocultarRotulo = false,
}: {
  id: string;
  valor: number;
  aoMudar: (n: number) => void;
  unidade?: string;
  rotulo: string;
  casas?: number;
  largura?: 'curta' | 'normal';
  ocultarRotulo?: boolean;
}) {
  const formatar = (n: number) => (Number.isFinite(n) ? n.toLocaleString('pt-BR', { maximumFractionDigits: casas, useGrouping: false }) : '');
  const [texto, setTexto] = useState(formatar(valor));
  // Quando o valor muda por fora (distribuir, desfazer), o campo acompanha.
  const ultimo = useRef(valor);
  useEffect(() => {
    if (valor !== ultimo.current) {
      ultimo.current = valor;
      setTexto(formatar(valor));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor]);

  return (
    <label htmlFor={id} className={`cfg-numero cfg-numero--${largura}`}>
      <span className={ocultarRotulo ? 'sr-only' : 'cfg-numero-rotulo'}>{rotulo}</span>
      <span className="cfg-numero-caixa">
        <input
          id={id}
          inputMode={casas ? 'decimal' : 'numeric'}
          value={texto}
          onChange={(e) => {
            const t = e.target.value.replace(/[^\d,.]/g, '');
            setTexto(t);
            // Com vírgula, ponto é milhar (47.625,5). Sem vírgula: em campo inteiro o ponto é milhar; em campo decimal, é a vírgula.
            const normal = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : casas ? t : t.replace(/\./g, '');
            const n = t === '' ? NaN : Number(normal);
            ultimo.current = n;
            aoMudar(n);
          }}
          aria-invalid={!Number.isFinite(valor) || undefined}
        />
        {unidade && <span className="cfg-numero-unidade">{unidade}</span>}
      </span>
    </label>
  );
}

/** Liga/desliga acessível (é um checkbox por baixo). */
export function Chave({ ligado, aoMudar, rotulo, descricao }: { ligado: boolean; aoMudar: (v: boolean) => void; rotulo: string; descricao?: string }) {
  return (
    <label className="cfg-chave">
      <input type="checkbox" role="switch" checked={ligado} onChange={(e) => aoMudar(e.target.checked)} />
      <span className="cfg-chave-trilho" aria-hidden="true">
        <span className="cfg-chave-bola" />
      </span>
      <span className="cfg-chave-texto">
        <span>{rotulo}</span>
        {descricao && <small>{descricao}</small>}
      </span>
    </label>
  );
}

'use client';

import { useId, useMemo, useState } from 'react';
import { buscarEstacoesOuKm, nomeDaEstacao, nomesDoLocal } from '@/lib/domain/estacoes';

const fmtKm = (k: number) => k.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });

/**
 * Campo de local da usina (geração, caminhões de solda, trilheiros) com as estações da Rumo: digitar "rio claro" ou
 * "zrx" mostra as estações que combinam e escolher grava a sigla. Aceita várias siglas ("ZEV, ZEM": a sugestão vale
 * para a que está sendo digitada) e texto livre. Embaixo, o nome das estações do que está no campo.
 */
export function CampoEstacao({
  id,
  rotulo,
  name,
  value,
  defaultValue,
  onChange,
  className = 'h-11 w-full',
  placeholder = 'Sigla, nome ou km da estação',
  ariaLabel,
}: {
  id: string;
  rotulo?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (valor: string) => void;
  className?: string;
  placeholder?: string;
  ariaLabel?: string;
}) {
  const [interno, setInterno] = useState(defaultValue ?? '');
  const texto = value ?? interno;
  const [aberto, setAberto] = useState(false);
  const lista = useId();

  const corte = Math.max(texto.lastIndexOf(','), texto.lastIndexOf(';'), texto.lastIndexOf('/'));
  const termo = texto.slice(corte + 1).trim();
  const opcoes = useMemo(() => (aberto && termo ? buscarEstacoesOuKm(termo, 6) : []), [aberto, termo]);
  const nomes = nomesDoLocal(texto);

  const mudar = (v: string) => {
    if (value === undefined) setInterno(v);
    onChange?.(v);
  };
  const escolher = (sigla: string) => {
    mudar(corte >= 0 ? `${texto.slice(0, corte + 1).trimEnd()} ${sigla}` : sigla);
    setAberto(false);
  };

  return (
    <div className="local-campo">
      {rotulo && <label htmlFor={id}>{rotulo}</label>}
      <input
        id={id}
        name={name}
        value={texto}
        onChange={(e) => {
          mudar(e.target.value.toLocaleUpperCase('pt-BR'));
          setAberto(true);
        }}
        onFocus={() => setAberto(true)}
        onBlur={() => setTimeout(() => setAberto(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setAberto(false);
          if (e.key === 'Enter' && opcoes[0] && opcoes[0].estacao.sigla !== termo.toUpperCase()) {
            e.preventDefault();
            escolher(opcoes[0].estacao.sigla);
          }
        }}
        className={className}
        maxLength={60}
        autoComplete="off"
        placeholder={placeholder}
        aria-label={rotulo ? undefined : ariaLabel}
        role="combobox"
        aria-expanded={opcoes.length > 0}
        aria-controls={lista}
        aria-autocomplete="list"
      />
      {opcoes.length > 0 && (
        <ul id={lista} role="listbox" className="local-opcoes estacao-opcoes">
          {opcoes.map(({ estacao: e, km }) => (
            <li key={e.sigla} role="option" aria-selected={e.sigla === termo.toUpperCase()}>
              <button type="button" className="estacao-opcao" onMouseDown={(ev) => ev.preventDefault()} onClick={() => escolher(e.sigla)}>
                <b>{e.sigla}</b>
                <span>{nomeDaEstacao(e)}</span>
                {(km ?? e.kms[0]) !== undefined && <small>km {fmtKm((km ?? e.kms[0])!)}</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {nomes && <p className="local-aviso">{nomes}</p>}
    </div>
  );
}

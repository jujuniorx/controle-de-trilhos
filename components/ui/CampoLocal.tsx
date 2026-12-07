'use client';

import { useId, useMemo, useState } from 'react';
import { normalizarLocal } from '@/lib/domain/local';
import { buscarLocais, mesmoLocal, sugerirLocal } from '@/lib/domain/locais';

/**
 * Campo de cidade (origem ou destino) com o cadastro de locais: mostra as cidades que combinam enquanto a pessoa
 * digita (perdoa acento, sigla do estado e erro de digitação), troca sozinho a mesma cidade escrita de outro jeito
 * pela grafia certa ao sair do campo, e oferece "Quis dizer...?" quando parece erro. Cidade nova pode ser salva:
 * o escritório confere depois.
 */
export function CampoLocal({
  id,
  rotulo,
  locais,
  value,
  defaultValue,
  onChange,
  name,
  disabled,
  required,
  placeholder,
  className = 'h-12',
}: {
  id: string;
  rotulo: string;
  locais: readonly string[];
  value?: string;
  defaultValue?: string;
  onChange?: (valor: string) => void;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const [interno, setInterno] = useState(defaultValue ?? '');
  const texto = value ?? interno;
  const [aberto, setAberto] = useState(false);
  const lista = useId();

  const mudar = (v: string) => {
    if (value === undefined) setInterno(v);
    onChange?.(v);
  };

  const opcoes = useMemo(() => (aberto ? buscarLocais(texto, locais, 6) : []), [aberto, texto, locais]);
  const igual = texto.trim() ? mesmoLocal(texto, locais) : null;
  const sugestao = texto.trim() && !igual ? sugerirLocal(texto, locais) : null;
  const novo = texto.trim() && !igual && !sugestao;

  const escolher = (l: string) => {
    mudar(l);
    setAberto(false);
  };

  return (
    <div className="field local-campo">
      <label htmlFor={id}>
        {rotulo}
        {required ? ' *' : ''}
      </label>
      <input
        id={id}
        name={name}
        value={texto}
        onChange={(e) => {
          mudar(e.target.value);
          setAberto(true);
        }}
        onFocus={() => setAberto(true)}
        // A mesma cidade escrita de outro jeito vira a grafia do cadastro ao sair do campo.
        onBlur={() => {
          setTimeout(() => setAberto(false), 150);
          if (igual && igual !== normalizarLocal(texto)) mudar(igual);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setAberto(false);
          if (e.key === 'Enter' && aberto && opcoes[0] && opcoes[0] !== texto) {
            e.preventDefault();
            escolher(opcoes[0]);
          }
        }}
        className={`${className} uppercase`}
        maxLength={120}
        autoComplete="off"
        disabled={disabled}
        required={required}
        placeholder={placeholder ?? 'Digite a cidade'}
        role="combobox"
        aria-expanded={opcoes.length > 0}
        aria-controls={lista}
        aria-autocomplete="list"
      />
      {opcoes.length > 0 && (
        <ul id={lista} role="listbox" className="local-opcoes">
          {opcoes.map((l) => (
            <li key={l} role="option" aria-selected={l === igual}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => escolher(l)}>
                {l}
              </button>
            </li>
          ))}
        </ul>
      )}
      {sugestao && !disabled && (
        <p className="local-aviso">
          Quis dizer <b>{sugestao}</b>?{' '}
          <button type="button" className="local-usar" onClick={() => escolher(sugestao)}>
            Usar {sugestao}
          </button>
        </p>
      )}
      {novo && !aberto && !disabled && <p className="local-aviso">Cidade nova: pode salvar, o escritório confere o nome depois.</p>}
    </div>
  );
}

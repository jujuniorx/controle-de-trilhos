'use client';

import { useState } from 'react';
import { CampoLocal } from '@/components/ui/CampoLocal';
import { IconeFechar, IconeMais } from '@/components/icones/Icones';
import { juntarLocais, separarLocais } from '@/lib/domain/locais';

/**
 * Destino com uma ou mais cidades (uma carreta que entrega em duas cidades). Cada cidade vem do cadastro de locais,
 * como no CampoLocal. O valor é um texto só, com as cidades separadas por " / " ("SÃO VICENTE / PARATINGA"), igual ao
 * que o banco, o Excel e o romaneio já usam. A cidade que está sendo digitada já conta, mesmo sem tocar em
 * "Adicionar outro destino".
 */
export function CampoLocais({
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
  className,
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
  const inicial = separarLocais(value ?? defaultValue ?? '');
  const [escolhidos, setEscolhidos] = useState<string[]>(inicial.slice(0, -1));
  const [rascunho, setRascunho] = useState(inicial.at(-1) ?? '');

  const avisar = (lista: string[], texto: string) => onChange?.(juntarLocais([...lista, texto]));

  const adicionar = () => {
    if (!rascunho.trim()) return;
    const lista = separarLocais(juntarLocais([...escolhidos, rascunho]));
    setEscolhidos(lista);
    setRascunho('');
    avisar(lista, '');
    setTimeout(() => document.getElementById(id)?.focus(), 0);
  };

  const tirar = (cidade: string) => {
    const lista = escolhidos.filter((c) => c !== cidade);
    setEscolhidos(lista);
    avisar(lista, rascunho);
  };

  return (
    <div className="local-varios">
      {name && <input type="hidden" name={name} value={juntarLocais([...escolhidos, rascunho])} />}
      {escolhidos.length > 0 && <p className="local-varios-rotulo">{rotulo}</p>}
      {escolhidos.length > 0 && (
        <ul className="local-chips" aria-label={`${rotulo}: cidades escolhidas`}>
          {escolhidos.map((c) => (
            <li key={c}>
              <span>{c}</span>
              <button type="button" onClick={() => tirar(c)} disabled={disabled} aria-label={`Tirar ${c}`}>
                <IconeFechar size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <CampoLocal
        id={id}
        rotulo={escolhidos.length ? `Outro destino` : rotulo}
        locais={locais}
        value={rascunho}
        onChange={(v) => {
          setRascunho(v);
          avisar(escolhidos, v);
        }}
        disabled={disabled}
        required={required && escolhidos.length === 0}
        placeholder={escolhidos.length ? 'Mais uma cidade (opcional)' : placeholder}
        className={className}
      />
      {rascunho.trim() && !disabled && (
        <button type="button" className="local-adicionar" onClick={adicionar}>
          <IconeMais size={18} />
          Adicionar outro destino
        </button>
      )}
    </div>
  );
}

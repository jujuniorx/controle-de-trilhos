'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { normalizarLocal } from '@/lib/domain/local';
import { buscarLocais, mesmoLocal } from '@/lib/domain/locais';
import type { OpcaoCidade } from '@/lib/domain/cidades';

/** Municípios do Brasil e estações: baixados uma vez, no primeiro toque num campo de cidade. Sem internet, vale o cadastro. */
type Cidades = typeof import('@/lib/domain/cidades');
let carregando: Promise<Cidades | null> | null = null;
const carregarCidades = () => (carregando ??= import('@/lib/domain/cidades').catch(() => { carregando = null; return null; }));

/**
 * Campo de cidade (origem ou destino). Mostra as cidades que combinam enquanto a pessoa digita e, ao sair do campo,
 * põe a grafia certa sozinho: acento, sigla do estado e erro de digitação. Não pede para escolher nem confirmar.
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

  const [cidades, setCidades] = useState<Cidades | null>(null);
  const [naoAchou, setNaoAchou] = useState(false);
  const montado = useRef(true);
  useEffect(() => { montado.current = true; return () => { montado.current = false; }; }, []);

  const opcoes = useMemo<OpcaoCidade[]>(() => {
    if (!aberto) return [];
    if (cidades) return texto.trim() ? cidades.buscarCidades(texto, locais, 8) : cidades.cidadesDoCadastro(locais);
    return buscarLocais(texto, locais, 8).map((nome) => ({ nome, uf: null, sigla: null }));
  }, [aberto, texto, locais, cidades]);
  const igual = texto.trim() ? mesmoLocal(texto, locais) : null;

  const siglaAtual = cidades && texto.trim() ? cidades.siglaDaCidade(texto) : null;

  const acertar = async () => {
    const digitado = texto;
    if (!digitado.trim()) return setNaoAchou(false);
    if (igual) { setNaoAchou(false); if (igual !== normalizarLocal(digitado)) mudar(igual); return; }
    const c = await carregarCidades();
    // a pessoa pode ter voltado a digitar enquanto a lista chegava
    if (!c || !montado.current || campo.current?.value !== digitado || document.activeElement === campo.current) return;
    const r = c.reconhecerCidade(digitado, locais);
    setNaoAchou(!r.reconhecida);
    if (r.reconhecida && r.nome !== normalizarLocal(digitado)) mudar(r.nome);
  };
  const campo = useRef<HTMLInputElement>(null);

  const escolher = (l: string) => {
    mudar(l);
    setNaoAchou(false);
    setAberto(false);
  };

  return (
    <div className="field local-campo">
      <label htmlFor={id}>
        {rotulo}
        {required ? ' *' : ''}
      </label>
      <input
        ref={campo}
        id={id}
        name={name}
        value={texto}
        onChange={(e) => {
          mudar(e.target.value);
          setNaoAchou(false);
          setAberto(true);
        }}
        onFocus={() => {
          setAberto(true);
          void carregarCidades().then((c) => { if (c && montado.current) setCidades(() => c); });
        }}
        onBlur={() => {
          setTimeout(() => setAberto(false), 150);
          void acertar();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setAberto(false);
          if (e.key === 'Enter' && aberto && texto.trim() && opcoes[0] && opcoes[0].nome !== texto) {
            e.preventDefault();
            escolher(opcoes[0].nome);
          }
        }}
        className={`${className} uppercase`}
        maxLength={120}
        autoComplete="off"
        disabled={disabled}
        required={required}
        placeholder={placeholder ?? 'Cidade ou sigla'}
        role="combobox"
        aria-expanded={opcoes.length > 0}
        aria-controls={lista}
        aria-autocomplete="list"
      />
      {opcoes.length > 0 && (
        <ul id={lista} role="listbox" className="local-opcoes">
          {opcoes.map((l) => (
            <li key={l.nome} role="option" aria-selected={l.nome === igual}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => escolher(l.nome)}>
                <b className="local-sigla">{l.sigla}</b>
                <span>
                  {l.nome}
                  {l.uf && <small className="local-uf">{l.uf}</small>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {siglaAtual && !aberto && <p className="local-aviso">Estação {siglaAtual}</p>}
      {naoAchou && !aberto && !disabled && <p className="local-aviso">Não conheço essa cidade. Confira se está escrita certo; dá para salvar assim mesmo.</p>}
    </div>
  );
}

'use client';

import { useId, useMemo, useState } from 'react';
import { EM_DESLOCAMENTO, localDoTrilheiro } from '@/lib/domain/cicloTrilheiro';
import { buscarEstacoesOuKm, listaAberta, nomeDaEstacao, nomesDoLocal } from '@/lib/domain/estacoes';

const fmtKm = (k: number) => k.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });

/** Siglas usadas há pouco: pedidas uma vez, no primeiro toque num campo de local. Sem internet, a lista abre só com o mapa. */
let pedido: Promise<string[]> | null = null;
const siglasUsadas = () =>
  (pedido ??= fetch('/api/estacoes/usadas')
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error('usadas'))))
    .then((j: { siglas?: string[] }) => j.siglas ?? [])
    .catch(() => {
      pedido = null;
      return [];
    }));
/** Quantas estações entram na lista de cada vez (o mapa tem mais de 700): o resto chega ao rolar. */
const LOTE = 60;

/**
 * Campo de local da usina (geração, caminhões de solda, trilheiros) com as estações da Rumo: tocar no
 * campo já abre a lista (usadas há pouco e todas as outras), digitar "rio claro" ou "zrx" mostra as estações que combinam e escolher grava a sigla. Aceita várias siglas ("ZEV, ZEM": a sugestão vale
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
  deslocamento = false,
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
  /** Trilheiro: põe "Em deslocamento" na lista e troca o traço por ele ao sair do campo. */
  deslocamento?: boolean;
}) {
  const [interno, setInterno] = useState(defaultValue ?? '');
  const texto = value ?? interno;
  const [aberto, setAberto] = useState(false);
  // A lista só filtra depois que a pessoa digita: ao tocar num campo preenchido, aparecem todas para trocar.
  const [digitou, setDigitou] = useState(false);
  const [usadas, setUsadas] = useState<string[]>([]);
  const [limite, setLimite] = useState(LOTE);
  const lista = useId();

  const corte = Math.max(texto.lastIndexOf(','), texto.lastIndexOf(';'), texto.lastIndexOf('/'));
  const termo = texto.slice(corte + 1).trim();
  const opcoes = useMemo(() => (aberto && digitou && termo ? buscarEstacoesOuKm(termo, 8) : []), [aberto, digitou, termo]);
  const todas = useMemo(() => (aberto && !(digitou && termo) ? listaAberta(usadas) : null), [aberto, digitou, termo, usadas]);
  const nomes = nomesDoLocal(texto);

  const mudar = (v: string) => {
    if (value === undefined) setInterno(v);
    onChange?.(v);
  };
  const escolher = (sigla: string) => {
    mudar(corte >= 0 ? `${texto.slice(0, corte + 1).trimEnd()} ${sigla}` : sigla);
    setAberto(false);
    setDigitou(false);
  };
  const abrir = () => {
    setAberto(true);
    setDigitou(false);
    setLimite(LOTE);
    void siglasUsadas().then(setUsadas);
  };
  const mostraDeslocamento = deslocamento && aberto && (!!todas || /^([-–—]|EM D|D)/.test(termo.toUpperCase())) && !termo.includes(',');
  const itemDeslocamento = mostraDeslocamento && (
    <li role="option" aria-selected={texto === EM_DESLOCAMENTO}>
      <button type="button" className="estacao-opcao" onMouseDown={(ev) => ev.preventDefault()} onClick={() => { mudar(EM_DESLOCAMENTO); setAberto(false); setDigitou(false); }}>
        <b>–</b>
        <span>{EM_DESLOCAMENTO}</span>
      </button>
    </li>
  );
  const linha = (sigla: string, nome: string, km?: number) => (
    <li key={sigla} role="option" aria-selected={sigla === termo.toUpperCase()}>
      <button type="button" className="estacao-opcao" onMouseDown={(ev) => ev.preventDefault()} onClick={() => escolher(sigla)}>
        <b>{sigla}</b>
        <span>{nome}</span>
        {km !== undefined && <small>km {fmtKm(km)}</small>}
      </button>
    </li>
  );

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
          setDigitou(true);
        }}
        onFocus={abrir}
        onClick={() => !aberto && abrir()}
        onBlur={() => {
          if (deslocamento && localDoTrilheiro(texto) === EM_DESLOCAMENTO && texto !== EM_DESLOCAMENTO) mudar(EM_DESLOCAMENTO);
          setTimeout(() => setAberto(false), 150);
        }}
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
        aria-expanded={opcoes.length > 0 || !!todas}
        aria-controls={lista}
        aria-autocomplete="list"
      />
      {(opcoes.length > 0 || (mostraDeslocamento && !todas)) && (
        <ul id={lista} role="listbox" className="local-opcoes estacao-opcoes">
          {itemDeslocamento}
          {opcoes.map(({ estacao: e, km }) => linha(e.sigla, nomeDaEstacao(e), km ?? e.kms[0]))}
        </ul>
      )}
      {todas && (
        <ul
          id={lista}
          role="listbox"
          className="local-opcoes estacao-opcoes"
          onScroll={(e) => {
            const u = e.currentTarget;
            if (limite < todas.demais.length && u.scrollTop + u.clientHeight > u.scrollHeight - 300) setLimite((n) => n + LOTE);
          }}
        >
          {itemDeslocamento}
          {todas.usadas.length > 0 && <li role="presentation" className="local-grupo">Usadas há pouco</li>}
          {todas.usadas.map((u) => linha(u.sigla, u.estacao ? nomeDaEstacao(u.estacao) : 'Fora do mapa', u.estacao?.kms[0]))}
          <li role="presentation" className="local-grupo">Todas as estações da Rumo</li>
          {todas.demais.slice(0, limite).map((e) => linha(e.sigla, nomeDaEstacao(e), e.kms[0]))}
        </ul>
      )}
      {nomes && <p className="local-aviso">{nomes}</p>}
    </div>
  );
}

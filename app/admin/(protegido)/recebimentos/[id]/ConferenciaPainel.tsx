'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { parseNumeroBR } from '@/lib/domain/regras';
import { informarPesoSucataAction, conferirRecebimentoAction, informarEquipeGeracaoAction } from './actions';

const EQUIPES = [
  { valor: 'ALECIO', rotulo: 'Alécio' },
  { valor: 'JEAN', rotulo: 'Jean' },
  { valor: 'REGINALDO', rotulo: 'Reginaldo' },
] as const;
type Equipe = (typeof EQUIPES)[number]['valor'];

interface Props {
  movimentacaoId: string;
  status: 'PENDENTE_CONFERENCIA' | 'CONFERIDO';
  temSucata: boolean;
  pesoSucataReal: number | null;
  /** Estimativa calculada (metros x fator) — usada só para pré-preencher o campo quando ainda não há peso real. */
  pesoSucataEstimado?: number;
  /** Tem material que não é trilho novo: veio da geração e precisa da equipe para conferir. */
  exigeEquipe?: boolean;
  equipeGeracao?: string | null;
}

export function ConferenciaPainel({ movimentacaoId, status, temSucata, pesoSucataReal, pesoSucataEstimado = 0, exigeEquipe = false, equipeGeracao = null }: Props) {
  const router = useRouter();
  const [pesoTexto, setPesoTexto] = useState(
    pesoSucataReal != null
      ? String(pesoSucataReal).replace('.', ',')
      : pesoSucataEstimado > 0
        ? String(pesoSucataEstimado).replace('.', ',')
        : '',
  );
  const [erroPeso, setErroPeso] = useState('');
  const [salvandoPeso, setSalvandoPeso] = useState(false);

  const [erroConferir, setErroConferir] = useState('');
  const [conferindo, setConferindo] = useState(false);

  const [equipe, setEquipe] = useState<string | null>(equipeGeracao);
  const [salvandoEquipe, setSalvandoEquipe] = useState<Equipe | null>(null);
  const [erroEquipe, setErroEquipe] = useState('');

  const pesoPendente = temSucata && pesoSucataReal == null;
  const equipePendente = exigeEquipe && !equipe;
  const podeConferir = status === 'PENDENTE_CONFERENCIA' && !pesoPendente && !equipePendente;

  async function escolherEquipe(valor: Equipe) {
    setErroEquipe('');
    setSalvandoEquipe(valor);
    const resultado = await informarEquipeGeracaoAction(movimentacaoId, valor);
    setSalvandoEquipe(null);
    if (!resultado.ok) {
      setErroEquipe(resultado.erro ?? 'Não foi possível salvar a equipe.');
      return;
    }
    setEquipe(valor);
    router.refresh();
  }

  async function salvarPeso() {
    setErroPeso('');
    const valor = parseNumeroBR(pesoTexto);
    if (valor == null) {
      setErroPeso('Informe um peso válido, maior que zero, ex.: 1,250.');
      return;
    }
    setSalvandoPeso(true);
    const resultado = await informarPesoSucataAction(movimentacaoId, valor);
    setSalvandoPeso(false);
    if (!resultado.ok) {
      setErroPeso(resultado.erro ?? 'Não foi possível salvar o peso.');
      return;
    }
    router.refresh();
  }

  async function conferir() {
    setErroConferir('');
    setConferindo(true);
    const resultado = await conferirRecebimentoAction(movimentacaoId);
    setConferindo(false);
    if (!resultado.ok) {
      setErroConferir(resultado.erro ?? 'Não foi possível conferir o recebimento.');
      return;
    }
    router.refresh();
  }

  return (
    <section className="card">
      <h2 className="card-title">Conferência</h2>

      {status === 'CONFERIDO' ? (
        <span className="badge badge-ok">CONFERIDO</span>
      ) : (
        <span className="badge badge-warn">PENDENTE DE CONFERÊNCIA</span>
      )}

      {exigeEquipe && (
        <div className={`conf-block conf-equipe mt-3${equipePendente ? ' pendente' : ''}`}>
          <p className="field-label" id="conf-equipe-rotulo">Equipe da geração</p>
          <p className="mt-1 text-sm text-ink-muted">
            {equipePendente
              ? 'Escolha a equipe que está no papel que veio com a nota. Sem ela, o recebimento não pode ser conferido e não entra no real da geração.'
              : 'Conforme o papel que veio com a nota. Para trocar, toque em outra equipe.'}
          </p>
          <div className="conf-equipe-opcoes mt-2" role="radiogroup" aria-labelledby="conf-equipe-rotulo">
            {EQUIPES.map((e) => (
              <button
                key={e.valor}
                type="button"
                role="radio"
                aria-checked={equipe === e.valor}
                className={equipe === e.valor ? 'ativo' : undefined}
                disabled={salvandoEquipe !== null}
                onClick={() => escolherEquipe(e.valor)}
              >
                {salvandoEquipe === e.valor ? 'Salvando...' : e.rotulo}
              </button>
            ))}
          </div>
          {erroEquipe && <p className="mt-1 text-sm text-bad">{erroEquipe}</p>}
        </div>
      )}

      {temSucata && (
        <div className="conf-block mt-3">
          {pesoPendente && (
            <p className="mb-2 font-semibold text-warn">
              Peso da sucata pendente. Informe o peso real antes de conferir o recebimento.
            </p>
          )}
          <label className="field-label block" htmlFor="peso-sucata">
            Peso real da sucata (t) — com base no documento de pesagem
          </label>
          {pesoSucataReal == null && pesoSucataEstimado > 0 && (
            <p className="mb-1 mt-1 text-xs text-ink-dim">
              Valor sugerido pelo cálculo automático (metros × fator do perfil). Confirme ou corrija com o peso real da pesagem.
            </p>
          )}
          <div className="mt-1 flex gap-2">
            <input
              id="peso-sucata"
              className="h-11 flex-1"
              inputMode="decimal"
              placeholder="Ex.: 1,250"
              value={pesoTexto}
              onChange={(e) => {
                setPesoTexto(e.target.value);
                setErroPeso('');
              }}
            />
            <button className="btn btn-primary h-11" disabled={salvandoPeso} onClick={salvarPeso}>
              {salvandoPeso ? 'Salvando...' : pesoSucataReal != null ? 'Corrigir peso' : 'Salvar peso'}
            </button>
          </div>
          {erroPeso && <p className="mt-1 text-sm text-bad">{erroPeso}</p>}
        </div>
      )}

      {status !== 'CONFERIDO' && (
        <div className="mt-3">
          <button className="btn btn-primary btn-lg h-12" disabled={!podeConferir || conferindo} onClick={conferir}>
            {conferindo ? 'Conferindo...' : 'Conferir recebimento'}
          </button>
          {equipePendente && <p className="mt-1 text-sm font-semibold text-warn">Falta escolher a equipe da geração.</p>}
          {erroConferir && <p className="mt-1 text-sm text-bad">{erroConferir}</p>}
        </div>
      )}
    </section>
  );
}

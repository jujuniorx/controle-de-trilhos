'use client';

import { CampoEstacao } from '@/components/ui/CampoEstacao';
import { estacaoPorSigla, estacoesPertoDoKm, lerKm, nomeDaEstacao } from '@/lib/domain/estacoes';

export type DadosPapel = { subTrecho: string; kmInicial: string; kmFinal: string; estacao: string };

const fmtKm = (k: number) => k.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const UF_FORA_DE_SP = /(^|[\s-])(PR|SC|RS|MS|MT|GO|MG|TO|RJ|DF)$/;

/**
 * Dados do papel que vem com a carga da geração ("Campo Geração de Trilhos"): sub e km dos trilhos carregados.
 * Com o km, sugere a estação da Rumo de onde veio a carga; o Pátio confirma tocando nela ou digita outra.
 * O km se repete em várias linhas, por isso a sub pesa: a estação já ligada àquela sub vem primeiro.
 */
export function OrigemDoPapel({
  valor,
  origem,
  pares,
  onChange,
}: {
  valor: DadosPapel;
  /** Cidade de origem: fora de SP (sigla do estado no fim), as estações de SP não passam na frente. */
  origem: string;
  /** Sub → siglas já usadas com ela (mais usadas primeiro). */
  pares: Record<string, string[]>;
  onChange: (patch: Partial<DadosPapel>) => void;
}) {
  const ini = lerKm(valor.kmInicial);
  const fim = lerKm(valor.kmFinal);
  const sub = valor.subTrecho.trim();
  const sugestoes =
    ini !== null || fim !== null
      ? estacoesPertoDoKm((ini ?? fim)!, fim ?? ini, { sp: !UF_FORA_DE_SP.test(origem.trim().toUpperCase()), preferidas: pares[sub] ?? [], max: 5 })
      : [];
  const escolhida = estacaoPorSigla(valor.estacao);
  const kmInvalido = (t: string) => t.trim() !== '' && lerKm(t) === null;

  return (
    <fieldset className="papel-carga">
      <legend>Do papel da carga, se houver</legend>
      <div className="papel-campos">
        <div className="field">
          <label htmlFor="f-sub">Sub</label>
          <input id="f-sub" inputMode="numeric" maxLength={20} className="h-11" placeholder="71" value={valor.subTrecho} onChange={(e) => onChange({ subTrecho: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="f-km-ini">Km de</label>
          <input id="f-km-ini" inputMode="decimal" maxLength={20} className="h-11" placeholder="243+900" value={valor.kmInicial} onChange={(e) => onChange({ kmInicial: e.target.value })} aria-invalid={kmInvalido(valor.kmInicial)} />
        </div>
        <div className="field">
          <label htmlFor="f-km-fim">até</label>
          <input id="f-km-fim" inputMode="decimal" maxLength={20} className="h-11" placeholder="244+600" value={valor.kmFinal} onChange={(e) => onChange({ kmFinal: e.target.value })} aria-invalid={kmInvalido(valor.kmFinal)} />
        </div>
      </div>
      {(kmInvalido(valor.kmInicial) || kmInvalido(valor.kmFinal)) && <p className="local-aviso">Escreva o km como no papel, ex.: 243+900.</p>}

      {sugestoes.length > 0 && (
        <div className="papel-sugestoes" role="radiogroup" aria-label="Estação de onde veio a carga">
          <p className="local-aviso">{escolhida ? 'Estação confirmada:' : 'Toque na estação de onde veio a carga:'}</p>
          {sugestoes.map(({ estacao: e, km, distancia }) => (
            <button
              key={e.sigla}
              type="button"
              role="radio"
              aria-checked={valor.estacao === e.sigla}
              className="papel-estacao"
              onClick={() => onChange({ estacao: valor.estacao === e.sigla ? '' : e.sigla })}
            >
              <b>{e.sigla}</b>
              <span>{nomeDaEstacao(e)}</span>
              <small>{distancia === 0 ? `km ${fmtKm(km)} · no trecho` : `km ${fmtKm(km)}`}</small>
            </button>
          ))}
        </div>
      )}

      <div className="field">
        <CampoEstacao id="f-estacao" rotulo="Estação" value={valor.estacao} onChange={(v) => onChange({ estacao: v })} placeholder="Sigla ou nome, se não estiver acima" />
      </div>
    </fieldset>
  );
}

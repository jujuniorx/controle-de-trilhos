import { TrilhoTls } from '@/components/producao/TrilhoTls';

// Cartão do TLS que fica aberto para o próximo dia de trabalho.
// Mostra o mesmo trilho em montagem da Produção e, embaixo, quantas soldas já foram feitas e quantas faltam,
// para ficar claro que o número são soldas já feitas nesse TLS (e não soldas "sobrando").

/**
 * quando: 'amanhã' ou o nome do próximo dia útil ('segunda', 'terça'...).
 * deAntes: soldas que já estavam no TLS vindas do último dia trabalhado (quandoAntes: 'ontem', 'sexta'...).
 * O resto conta como feito hoje.
 */
export function SobraProximoDia({ feitas, total, quando, deAntes = 0, quandoAntes }: { feitas: number; total: number; quando: string; deAntes?: number; quandoAntes?: string }) {
  const faltam = total - feitas;
  const noDia = quando === 'amanhã' ? 'amanhã' : `na ${quando}`;
  const deHoje = feitas - deAntes;
  const legendaOrigem = deAntes > 0 && quandoAntes
    ? `${deAntes} ${deAntes === 1 ? 'veio' : 'vieram'} de ${quandoAntes} · ${deHoje} de hoje`
    : `${feitas} ${feitas === 1 ? 'feita' : 'feitas'} hoje`;

  return (
    <div className="doc-indicador card space-y-1 p-4">
      <p className="doc-rotulo kv-label">Continua {noDia}</p>
      {feitas === 0 ? (
        <>
          <p className="doc-valor text-2xl font-semibold tabular-nums">0</p>
          <p className="doc-detalhe text-xs text-ink-muted">nenhum TLS em aberto: {noDia} começa do zero</p>
        </>
      ) : (
        <>
          <p className="doc-valor text-2xl font-semibold tabular-nums">
            {feitas} <span className="text-sm font-normal text-ink-muted">de {total} soldas</span>
          </p>
          <div className="sobra-trilho">
            <TrilhoTls feitas={feitas} total={total} deOntem={deAntes} />
            <div className="sobra-legenda">
              <span className="sobra-legenda-feito">{legendaOrigem}</span>
              <span>faltam {faltam}</span>
            </div>
          </div>
          <p className="doc-detalhe text-xs text-ink-muted">
            {noDia.charAt(0).toUpperCase() + noDia.slice(1)} o TLS fecha com mais {faltam} {faltam === 1 ? 'solda' : 'soldas'}
          </p>
        </>
      )}
    </div>
  );
}

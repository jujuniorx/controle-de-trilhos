'use client';

import { useState } from 'react';
import { GRUPOS_MOTIVO, MOTIVOS_TRILHEIRO, type MotivoTrilheiro } from '@/lib/domain/motivosTrilheiro';
import { lerMotivo, rotuloMotivo } from '@/lib/domain/lerMotivo';

/**
 * Motivo do dia do trilheiro no relatório: lido sozinho da observação, das barras e do local, numa linha só. A escolha
 * aparece apenas quando não deu para identificar ou quando a pessoa toca em Trocar; mudar a observação volta à leitura.
 * Grava em campos escondidos: motivo, fatores (separados por vírgula) e motivoAuto (1 = lido).
 */
export function MotivoDoDia({
  trilheiro,
  data,
  observacao,
  barrasDoDia,
  local,
  liberado,
  inicial,
  aoMudar,
}: {
  trilheiro: string;
  data: string;
  observacao: string;
  barrasDoDia: number | null;
  local: string | null;
  liberado: boolean;
  inicial: { motivo: string | null; fatores: string[]; auto: boolean | null };
  aoMudar: () => void;
}) {
  // Escolha feita à mão: vale enquanto a observação for a mesma.
  const [manual, setManual] = useState<{ motivo: MotivoTrilheiro; fatores: MotivoTrilheiro[]; obs: string } | null>(
    inicial.auto === false && inicial.motivo ? { motivo: inicial.motivo as MotivoTrilheiro, fatores: inicial.fatores as MotivoTrilheiro[], obs: observacao } : null,
  );
  const [trocando, setTrocando] = useState(false);
  const escolha = manual && manual.obs === observacao ? manual : null;
  const lido = lerMotivo(observacao, { data, barrasDoDia, local, liberado });
  const motivo = escolha?.motivo ?? lido.motivo;
  const fatores = (escolha ? escolha.fatores : lido.fatores).filter((f) => f !== motivo);
  const faltaMotivo = !motivo && !!observacao.trim();

  const escolher = (m: string) => {
    setManual(m ? { motivo: m as MotivoTrilheiro, fatores: lido.fatores, obs: observacao } : null);
    setTrocando(false);
    aoMudar();
  };

  return (
    <div className="trp-motivo">
      <input type="hidden" name="motivo" value={motivo ?? ''} />
      <input type="hidden" name="fatores" value={fatores.join(',')} />
      <input type="hidden" name="motivoAuto" value={escolha ? '0' : '1'} />

      {motivo && (
        <p className="trp-motivo-linha">
          <span>
            Motivo no relatório: <b>{rotuloMotivo(motivo)}</b>
            {fatores.length > 0 && <>. Também pesou: {fatores.map(rotuloMotivo).join(', ')}</>}
          </span>
          <button type="button" className="trp-motivo-trocar" aria-expanded={trocando} onClick={() => setTrocando(!trocando)}>
            {trocando ? 'Fechar' : 'Trocar'}
          </button>
        </p>
      )}
      {faltaMotivo && <p className="trp-motivo-linha">Não deu para identificar o motivo pela observação. Escolha abaixo:</p>}

      {(trocando || faltaMotivo) && (
        <select value={escolha?.motivo ?? ''} onChange={(e) => escolher(e.target.value)} className="h-11 w-full" aria-label={`Motivo do dia ${trilheiro}`}>
          <option value="">{lido.motivo ? `Automático: ${rotuloMotivo(lido.motivo)}` : 'Escolha o motivo'}</option>
          <option value="DESCARGA_REALIZADA">Descarga realizada</option>
          {GRUPOS_MOTIVO.map((g) => (
            <optgroup key={g.codigo} label={g.rotulo}>
              {MOTIVOS_TRILHEIRO.filter((m) => m.grupo === g.codigo).map((m) => (
                <option key={m.codigo} value={m.codigo}>{m.rotulo}</option>
              ))}
            </optgroup>
          ))}
        </select>
      )}
    </div>
  );
}

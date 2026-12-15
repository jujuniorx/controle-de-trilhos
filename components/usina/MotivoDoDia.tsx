'use client';

import { useState } from 'react';
import { GRUPOS_MOTIVO, MOTIVOS_TRILHEIRO, type MotivoTrilheiro } from '@/lib/domain/motivosTrilheiro';
import { lerMotivo, rotuloMotivo } from '@/lib/domain/lerMotivo';

const PROBLEMAS = MOTIVOS_TRILHEIRO.filter((m) => m.grupo && m.grupo !== 'GIRO' && m.grupo !== 'LIBERADO');

/**
 * Motivo do dia do trilheiro: lido sozinho da observação enquanto se escreve; dá para trocar com um toque.
 * Grava em campos escondidos: motivo, fatores (separados por vírgula) e motivoAuto (1 = veio da observação).
 */
export function MotivoDoDia({
  trilheiro,
  data,
  observacao,
  barrasDoDia,
  inicial,
  aoMudar,
}: {
  trilheiro: string;
  data: string;
  observacao: string;
  barrasDoDia: number | null;
  inicial: { motivo: string | null; fatores: string[]; auto: boolean | null };
  aoMudar: () => void;
}) {
  // Escolha feita à mão (null = seguir o que a observação diz). Um motivo salvo à mão continua à mão.
  const [manual, setManual] = useState<{ motivo: MotivoTrilheiro | ''; fatores: MotivoTrilheiro[] } | null>(
    inicial.auto === false ? { motivo: (inicial.motivo ?? '') as MotivoTrilheiro | '', fatores: inicial.fatores as MotivoTrilheiro[] } : null,
  );
  const lido = lerMotivo(observacao, { data, barrasDoDia });
  const motivo = manual ? manual.motivo : lido.motivo ?? '';
  const fatores = (manual ? manual.fatores : lido.fatores).filter((f) => f !== motivo);
  const auto = !manual && !!lido.motivo;

  const escolher = (m: string) => {
    aoMudar();
    if (m === '__auto') setManual(null);
    else setManual({ motivo: m as MotivoTrilheiro | '', fatores });
  };
  const trocarFator = (f: MotivoTrilheiro, ligar: boolean) => {
    aoMudar();
    setManual({ motivo: motivo as MotivoTrilheiro | '', fatores: ligar ? [...fatores, f] : fatores.filter((x) => x !== f) });
  };

  return (
    <div className="trp-motivo">
      <input type="hidden" name="motivo" value={motivo} />
      <input type="hidden" name="fatores" value={fatores.join(',')} />
      <input type="hidden" name="motivoAuto" value={auto ? '1' : '0'} />

      <div className="trp-motivo-topo">
        <span>Motivo do dia</span>
        {motivo && <span className={`trp-motivo-origem${auto ? ' auto' : ''}`}>{auto ? 'Identificado pela observação' : 'Escolhido por você'}</span>}
      </div>
      <select value={motivo} onChange={(e) => escolher(e.target.value)} className="h-11 w-full" aria-label={`Motivo do dia ${trilheiro}`}>
        <option value="">{lido.motivo ? 'Sem motivo' : 'Escreva a observação ou escolha'}</option>
        {manual && lido.motivo && <option value="__auto">Usar o da observação: {rotuloMotivo(lido.motivo)}</option>}
        <option value="DESCARGA_REALIZADA">Descarga realizada</option>
        {GRUPOS_MOTIVO.map((g) => (
          <optgroup key={g.codigo} label={g.rotulo}>
            {MOTIVOS_TRILHEIRO.filter((m) => m.grupo === g.codigo).map((m) => (
              <option key={m.codigo} value={m.codigo}>{m.rotulo}</option>
            ))}
          </optgroup>
        ))}
      </select>

      {motivo && (
        <div className="trp-fatores" role="group" aria-label={`Também pesou no dia ${trilheiro}`}>
          <span className="trp-fatores-tit">Também pesou</span>
          {fatores.map((f) => (
            <button key={f} type="button" className="trp-fator ligado" onClick={() => trocarFator(f, false)} aria-label={`Tirar ${rotuloMotivo(f)}`}>
              {rotuloMotivo(f)} <span aria-hidden="true">×</span>
            </button>
          ))}
          <select
            value=""
            onChange={(e) => e.target.value && trocarFator(e.target.value as MotivoTrilheiro, true)}
            className="trp-fator-add"
            aria-label={`Adicionar fator ao dia ${trilheiro}`}
          >
            <option value="">+ fator</option>
            {PROBLEMAS.filter((m) => m.codigo !== motivo && !fatores.includes(m.codigo)).map((m) => (
              <option key={m.codigo} value={m.codigo}>{m.rotulo}</option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}

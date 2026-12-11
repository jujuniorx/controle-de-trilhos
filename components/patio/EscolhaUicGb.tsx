'use client';

import { rotuloPerfil } from '@/lib/domain/perfil';

/** Reemprego G1 do 60: o Pátio diz se é UIC 60 ou GB 60. Nos outros casos o 60 fica TR60. */
export function EscolhaUicGb({ perfil, onEscolher }: { perfil: string; onEscolher: (perfil: 'UIC60' | 'GB60') => void }) {
  return (
    <div className="field mt-2">
      <label>G1 do 60: qual trilho? *</label>
      <div className="grid grid-cols-2 gap-2">
        {(['UIC60', 'GB60'] as const).map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={perfil === p}
            className={`h-12 rounded-lg border text-base font-semibold ${perfil === p ? 'border-primary bg-primary text-white' : 'border-line bg-surface'}`}
            onClick={() => onEscolher(p)}
          >
            {rotuloPerfil(p)}
          </button>
        ))}
      </div>
      {perfil === 'TR60' && <p className="hint">Escolha UIC 60 ou GB 60 para liberar o grupo.</p>}
    </div>
  );
}

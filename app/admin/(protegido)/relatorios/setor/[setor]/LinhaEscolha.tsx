'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
/** "21/12, seg" */
export const rotuloDia = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}, ${SEMANA[new Date(`${d}T12:00:00Z`).getUTCDay()]}`;

export interface GrupoEscolha {
  rotulo: string;
  itens: readonly { valor: string; rotulo: string }[];
}

/** Uma linha dos painéis de conferência: o dia, o que foi lançado e a escolha, que salva na hora e desfaz se der erro. */
export function LinhaEscolha({
  titulo,
  sub,
  texto,
  gravado,
  vazio,
  grupos,
  situacao,
  nomeCampo,
  salvar,
}: {
  titulo: string;
  sub: string;
  texto: string;
  /** Valor escolhido à mão ('' = automático ou faltando). */
  gravado: string;
  /** Texto da opção vazia: a leitura automática ou o pedido para escolher. */
  vazio: string;
  grupos: readonly GrupoEscolha[];
  situacao: string;
  nomeCampo: string;
  salvar: (valor: string) => Promise<{ ok: boolean; erro?: string }>;
}) {
  const router = useRouter();
  const [valor, setValor] = useState(gravado);
  const [erro, setErro] = useState<string | null>(null);
  const [espera, iniciar] = useTransition();
  function mudar(v: string) {
    setValor(v);
    setErro(null);
    iniciar(async () => {
      const r = await salvar(v).catch(() => ({ ok: false, erro: 'Sem conexão. Tente de novo.' }));
      if (r.ok) router.refresh();
      else {
        setValor(gravado);
        setErro(r.erro ?? 'Não foi possível salvar.');
      }
    });
  }
  return (
    <li className="cau-linha">
      <div className="cau-dia">
        <b>{titulo}</b>
        <span>{sub}</span>
      </div>
      <p className="cau-obs">{texto}</p>
      <div className="cau-escolha">
        <select value={valor} onChange={(e) => mudar(e.target.value)} disabled={espera} className="h-11 w-full" aria-label={nomeCampo}>
          <option value="">{vazio}</option>
          {grupos.map((g) => (
            <optgroup key={g.rotulo} label={g.rotulo}>
              {g.itens.map((i) => <option key={i.valor} value={i.valor}>{i.rotulo}</option>)}
            </optgroup>
          ))}
        </select>
        <span className={erro ? 'text-danger' : ''} role={erro ? 'alert' : undefined}>{erro ?? (espera ? 'Salvando…' : situacao)}</span>
      </div>
    </li>
  );
}

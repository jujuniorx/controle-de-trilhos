'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { liberarCarretaAction } from '@/app/patio/(protegido)/remetidos/portaria-actions';
import { avisarPortaria } from '@/components/portaria/AbasPortaria';
import { MaisAcoes } from '@/components/ui/MaisAcoes';
import { ExcluirPatioBotao } from '@/components/patio/ExcluirPatioBotao';
import { excluirRemetidoPatioAction } from '@/app/patio/(protegido)/recebimentos/actions';

export interface CarretaNaPortariaProps {
  id: string;
  ordemDia?: number | null;
  placaCarreta: string | null;
  placaCavalo: string | null;
  origem: string | null;
  destino: string | null;
  detalhe: string;
  observacao: string | null;
  /** Dados que a Portaria registrou (motorista, placas, limite, comprimento), já prontos para mostrar. */
  dados: { rotulo: string; valor: string }[];
  chegouAs: string;
  /** Ainda falta o Pátio confirmar o carregamento (o remetido segue "aguardando chegada"). */
  faltaConfirmar: boolean;
}

/** Carreta que a Portaria registrou: o Pátio confirma o carregamento e libera para sair. */
export function CarretaNaPortaria({ id, ordemDia, placaCarreta, placaCavalo, origem, destino, detalhe, observacao, dados, chegouAs, faltaConfirmar }: CarretaNaPortariaProps) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState('');
  const titulo = placaCarreta || destino || 'carreta';

  function liberar() {
    iniciar(async () => {
      setErro('');
      try {
        const r = await liberarCarretaAction(id);
        if (!r.ok) setErro(r.erro ?? 'Não foi possível liberar.');
        else {
          avisarPortaria({ texto: `${titulo}: carreta liberada. A Portaria foi avisada.` });
          router.refresh();
        }
      } catch {
        setErro('Sem conexão. Tente de novo quando houver internet.');
      }
    });
  }

  return (
    <div className="card cartao-lista space-y-3" data-tom={faltaConfirmar ? 'warn' : 'ok'}>
      <div className="space-y-1">
        <div className="flex items-start justify-between gap-2">
          <p className="cartao-placa">{placaCarreta || placaCavalo || 'Sem placa'}</p>
          <span className={`badge ${faltaConfirmar ? 'badge-warn' : 'badge-ok'}`}>Chegou às {chegouAs}</span>
        </div>
        <p className="text-[1.06rem] font-bold leading-tight text-ink">{destino ? `Vai para ${destino}` : <span className="text-warn">Destino não informado</span>}</p>
        <p className="text-[.94rem] leading-snug text-ink-muted">{[origem ? `Vem de ${origem}` : 'Origem não informada', ordemDia != null ? `Carreta nº ${ordemDia}` : '', detalhe].filter(Boolean).join(' · ')}</p>
      </div>
      {dados.length > 0 && (
        <dl className="cartao-dados">
          {dados.map((d) => (
            <div key={d.rotulo}>
              <dt>{d.rotulo}</dt>
              <dd>{d.valor}</dd>
            </div>
          ))}
        </dl>
      )}
      {observacao && <p className="text-sm text-warn">Portaria: {observacao}</p>}
      {/* Um botão por vez: primeiro medir, depois liberar. */}
      <p className="text-sm font-semibold text-ink-muted">{faltaConfirmar ? 'Passo 1 de 2: carregar e medir' : 'Passo 2 de 2: carga medida, pode liberar'}</p>
      {faltaConfirmar ? (
        <Link href={`/patio/remetidos/${id}/confirmar`} className="btn btn-primary h-12 w-full">
          Medir a carga
        </Link>
      ) : (
        <button type="button" className="btn btn-primary h-12 w-full" disabled={pendente} onClick={liberar}>
          {pendente ? 'Liberando...' : 'Liberar carreta'}
        </button>
      )}
      {erro && (
        <p role="alert" className="text-sm text-bad">
          {erro}
        </p>
      )}
      <MaisAcoes>
        {faltaConfirmar && (
          <button type="button" className="btn btn-ghost btn-sm" disabled={pendente} onClick={liberar}>
            {pendente ? 'Liberando...' : 'Liberar sem medição'}
          </button>
        )}
        <ExcluirPatioBotao nome={titulo} oQue="esta carreta" alvoId={id} aoConfirmar={excluirRemetidoPatioAction} />
      </MaisAcoes>
    </div>
  );
}

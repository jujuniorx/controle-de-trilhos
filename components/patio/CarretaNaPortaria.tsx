'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { liberarCarretaAction } from '@/app/patio/(protegido)/remetidos/portaria-actions';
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
        else router.refresh();
      } catch {
        setErro('Sem conexão. Tente de novo quando houver internet.');
      }
    });
  }

  return (
    <div className="card space-y-2 border-2 border-warn">
      <div className="flex flex-wrap-reverse items-end justify-between gap-2">
        <div className="min-w-0 space-y-1">
          {ordemDia != null && <p className="text-xs font-semibold uppercase tracking-wide text-warn">Carreta nº {ordemDia}</p>}
          <p className="font-condensed text-xl font-bold uppercase tracking-wide text-ink">
            {placaCarreta || 'Sem placa da carreta'}
            {placaCavalo && <span className="text-ink-muted"> · cavalo {placaCavalo}</span>}
          </p>
          <p className="text-lg font-bold uppercase tracking-wide text-ink">
            {origem ? <>Vem de {origem}</> : <span className="text-warn">Origem não informada</span>}
          </p>
          <p className="text-lg font-bold uppercase tracking-wide text-ink">
            {destino ? <>Vai para {destino}</> : <span className="text-warn">Destino não informado</span>}
          </p>
          {detalhe && <p className="text-sm text-ink-muted">{detalhe}</p>}
        </div>
        <span className="badge badge-warn shrink-0">Chegou às {chegouAs}</span>
      </div>
      {dados.length > 0 && (
        <dl className="grid gap-1 rounded-lg bg-surface-2 px-3 py-2 text-sm">
          {dados.map((d) => (
            <div key={d.rotulo} className="flex flex-wrap gap-x-2">
              <dt className="font-semibold text-ink">{d.rotulo}:</dt>
              <dd className="text-ink-muted">{d.valor}</dd>
            </div>
          ))}
        </dl>
      )}
      {observacao && <p className="text-sm text-warn">Portaria: {observacao}</p>}
      {/* Um botão por vez: primeiro medir, depois liberar. */}
      <p className="text-sm font-semibold text-ink-muted">{faltaConfirmar ? 'Passo 1 de 2: carregar e medir' : 'Passo 2 de 2: medido, pode liberar'}</p>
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

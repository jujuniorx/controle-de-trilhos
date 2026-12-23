'use client';

import { useState } from 'react';
import { FraseRelatorio } from '@/components/usina/FraseRelatorio';
import type { SetorObs } from '@/lib/domain/aprendizado';
import { OPCOES_OBSERVACAO, OUTRO, comporObservacao, decomporObservacao, type SetorObservacao } from '@/lib/domain/observacoesPadrao';

const SETOR_FRASE: Record<SetorObservacao, SetorObs> = { caminhao: 'caminhao', geracao: 'geracao', recolhimento: 'serra', estaleiro: 'estaleiro', trilheiro: 'trilheiros' };

/**
 * Observação padrão: escolhe uma opção da lista e, se quiser, completa com um texto.
 * "Outro" deixa escrever livre. O texto final é "Opção: complemento".
 */
export function SeletorObservacao({
  setor,
  valor,
  aoMudar,
  rotulo,
  largura = 'w-64',
}: {
  setor: SetorObservacao;
  valor: string;
  aoMudar: (texto: string) => void;
  rotulo: string;
  largura?: string;
}) {
  const inicial = decomporObservacao(setor, valor);
  const [opcao, setOpcao] = useState(inicial.opcao);
  const [complemento, setComplemento] = useState(inicial.complemento);

  function mudar(o: string, c: string) {
    setOpcao(o);
    setComplemento(c);
    aoMudar(comporObservacao(o, c));
  }

  const grupos = OPCOES_OBSERVACAO[setor];
  const livre = opcao === OUTRO;

  return (
    <div className={`flex flex-col gap-1 ${largura}`}>
      <select value={opcao} onChange={(e) => mudar(e.target.value, e.target.value === OUTRO ? complemento : '')} className="h-11 w-full" aria-label={rotulo}>
        <option value="">Selecione…</option>
        {grupos.map((g) =>
          g.rotulo ? (
            <optgroup key={g.rotulo} label={g.rotulo}>
              {g.itens.map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </optgroup>
          ) : (
            g.itens.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))
          ),
        )}
        <option value={OUTRO}>Outro</option>
      </select>
      {opcao && (
        <input
          value={complemento}
          onChange={(e) => mudar(opcao, e.target.value)}
          maxLength={400}
          className="h-11 w-full"
          placeholder={livre ? 'Escreva a observação' : 'Complemento, se houver'}
          aria-label={`${livre ? 'Observação' : 'Complemento'}: ${rotulo}`}
        />
      )}
      <FraseRelatorio setor={SETOR_FRASE[setor]} observacao={comporObservacao(opcao, complemento)} />
    </div>
  );
}

/** Versão para formulário comum: guarda o texto final num campo escondido com o nome de antes. */
export function CampoObservacaoPadrao({
  setor,
  name,
  valorInicial,
  rotulo,
  largura,
}: {
  setor: SetorObservacao;
  name: string;
  valorInicial: string | null | undefined;
  rotulo: string;
  largura?: string;
}) {
  const [texto, setTexto] = useState(valorInicial ?? '');
  return (
    <>
      <SeletorObservacao setor={setor} valor={valorInicial ?? ''} aoMudar={setTexto} rotulo={rotulo} largura={largura} />
      <input type="hidden" name={name} value={texto} />
    </>
  );
}

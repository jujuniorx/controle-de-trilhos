'use client';

import { useActionState, useEffect, useState } from 'react';
import { IconeCheck } from '@/components/icones/Icones';
import { CampoEstacao } from '@/components/ui/CampoEstacao';
import { SeletorObservacao } from '@/components/usina/CampoObservacaoPadrao';
import { CausaDoDia, type DadosCausa } from '@/components/usina/CausaEstaleiro';
import { continuaNoDiaSeguinte } from '@/lib/domain/continuaSituacao';
import { lerMotivoCaminhao, motivoCaminhao } from '@/lib/domain/caminhaoMotivos';
import type { SetorObservacao } from '@/lib/domain/observacoesPadrao';

type Resultado = { ok: boolean; erro?: string };

export interface CampoCartao {
  nome: string;
  rotulo: string;
  tipo: 'inteiro' | 'texto' | 'hora' | 'estacao';
  valor: string | null;
  /** Valor do dia anterior, para "Repetir ontem". */
  ontem: string | null;
  placeholder?: string;
  /** Campo de produção: some quando o dia é de folga ou deslocamento. */
  producao?: boolean;
  /** Repetir ontem não copia este campo (números do dia, como soldas). */
  naoRepetir?: boolean;
}

export interface SituacaoRapida {
  rotulo: string;
  observacao: string;
  /** Situação sem produção (folga, deslocamento): limpa e esconde os campos de produção. */
  semProducao?: boolean;
}

/**
 * Cartão de lançamento de um item da usina num dia (um caminhão, uma composição, o estaleiro).
 * Cada cartão salva sozinho. A observação usa a lista padrão do setor.
 */
export function CartaoLancamento({
  titulo,
  detalhe,
  ocultos,
  campos,
  observacao,
  situacoes = [],
  totais = [],
  lancado,
  acao,
  causa,
}: {
  titulo: string;
  detalhe?: string;
  ocultos: Record<string, string>;
  campos: CampoCartao[];
  observacao: { setor: SetorObservacao; valor: string | null; ontem: string | null };
  situacoes?: SituacaoRapida[];
  totais?: { rotulo: string; valor: string }[];
  lancado: boolean;
  acao: (e: Resultado | undefined, f: FormData) => Promise<Resultado>;
  /** Só no estaleiro: causa do dia abaixo da meta. */
  causa?: DadosCausa;
}) {
  // Dia ainda em branco e ontem em folga, manutenção ou aguardando: já vem preenchido, falta só conferir e salvar.
  const [repetido] = useState(() => !lancado && !observacao.valor && campos.every((c) => !c.valor) && continuaNoDiaSeguinte(observacao.ontem));
  const [valores, setValores] = useState<Record<string, string>>(() => Object.fromEntries(campos.map((c) => [c.nome, c.valor ?? (repetido && !c.naoRepetir && !c.producao ? (c.ontem ?? '') : '')])));
  const [obs, setObs] = useState((repetido ? observacao.ontem : observacao.valor) ?? '');
  const [motivo, setMotivo] = useState<string>(causa?.gravado ?? '');
  // Trocar a observação por fora (situação rápida, repetir ontem) remonta o seletor com o texto novo.
  const [versaoObs, setVersaoObs] = useState(0);
  const [sujo, setSujo] = useState(repetido);
  const [estado, enviar, pendente] = useActionState(async (e: Resultado | undefined, f: FormData) => {
    try {
      return await acao(e, f);
    } catch {
      return { ok: false, erro: 'Não foi salvo: a tela está desatualizada. Recarregue a página e tente de novo.' };
    }
  }, undefined);
  useEffect(() => {
    if (estado?.ok) setSujo(false);
  }, [estado]);

  const situacaoAtual = situacoes.find((s) => obs.trim().toLocaleLowerCase('pt-BR').startsWith(s.observacao.toLocaleLowerCase('pt-BR')));
  const semProducao = situacaoAtual?.semProducao ?? false;
  // Caminhão sem solda: mostra o motivo que o relatório vai usar, lido da observação.
  const motivoCw = observacao.setor === 'caminhao' && obs.trim() && !(Number(valores.producao) > 0) ? motivoCaminhao(lerMotivoCaminhao(obs)) : null;

  function mudar(nome: string, v: string) {
    setValores((x) => ({ ...x, [nome]: v }));
    setSujo(true);
  }
  function trocarObs(texto: string) {
    setObs(texto);
    setVersaoObs((n) => n + 1);
    setSujo(true);
  }
  function escolherSituacao(s: SituacaoRapida) {
    trocarObs(s.observacao);
    if (s.semProducao) setValores((x) => ({ ...x, ...Object.fromEntries(campos.filter((c) => c.producao).map((c) => [c.nome, ''])) }));
  }
  function repetirOntem() {
    setValores((x) => ({ ...x, ...Object.fromEntries(campos.filter((c) => !c.naoRepetir && c.ontem).map((c) => [c.nome, c.ontem as string])) }));
    if (observacao.ontem) trocarObs(observacao.ontem);
    setSujo(true);
  }
  const temOntem = campos.some((c) => !c.naoRepetir && c.ontem) || !!observacao.ontem;

  return (
    <form action={enviar} className={`lan-cartao${sujo ? ' sujo' : ''}`} onChange={() => setSujo(true)}>
      {Object.entries(ocultos).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <input type="hidden" name="obs" value={obs} />

      <div className="lan-topo">
        <div>
          <p className="lan-titulo">{titulo}</p>
          {detalhe && <p className="lan-detalhe">{detalhe}</p>}
        </div>
        <span className={`lan-status${lancado || estado?.ok ? ' ok' : ''}`}>
          {lancado || estado?.ok ? (
            <>
              <IconeCheck size={13} aria-hidden="true" /> Lançado
            </>
          ) : (
            'Não lançado'
          )}
        </span>
      </div>

      {situacoes.length > 0 && (
        <div className="lan-situacoes" role="group" aria-label={`Situação do dia: ${titulo}`}>
          {situacoes.map((s) => (
            <button key={s.rotulo} type="button" className={`lan-chip${situacaoAtual === s ? ' ativo' : ''}`} aria-pressed={situacaoAtual === s} onClick={() => escolherSituacao(s)}>
              {s.rotulo}
            </button>
          ))}
        </div>
      )}

      {repetido && !estado?.ok && <p className="lan-repetido">Repetido do dia anterior. Confira e salve.</p>}

      <div className="lan-campos">
        {campos
          .filter((c) => !(semProducao && c.producao))
          .map((c) => c.tipo === 'estacao' ? (
            <div key={c.nome} className="lan-campo lan-texto">
              <label htmlFor={`${Object.values(ocultos).join('-')}-${c.nome}`}>{c.rotulo}</label>
              <CampoEstacao id={`${Object.values(ocultos).join('-')}-${c.nome}`} name={c.nome} value={valores[c.nome] ?? ''} onChange={(v) => mudar(c.nome, v)} placeholder={c.placeholder} />
            </div>
          ) : (
            <label key={c.nome} className={`lan-campo lan-${c.tipo}`}>
              <span>{c.rotulo}</span>
              <input
                name={c.nome}
                value={valores[c.nome] ?? ''}
                onChange={(e) => mudar(c.nome, e.target.value)}
                inputMode={c.tipo === 'texto' ? 'text' : 'numeric'}
                maxLength={c.tipo === 'hora' ? 5 : c.tipo === 'inteiro' ? 6 : 120}
                placeholder={c.placeholder}
                className="h-11 w-full"
              />
            </label>
          ))}
        {/* Campo de produção escondido continua indo vazio (folga não tem produção). */}
        {semProducao && campos.filter((c) => c.producao).map((c) => <input key={c.nome} type="hidden" name={c.nome} value="" />)}
      </div>

      <div className="lan-obs">
        <span>Observação</span>
        <SeletorObservacao key={versaoObs} setor={observacao.setor} valor={obs} aoMudar={(t) => { setObs(t); setSujo(true); }} rotulo={`Observação ${titulo}`} largura="w-full" />
      </div>

      {motivoCw && <p className="text-xs text-ink-dim">Motivo no relatório: {motivoCw.rotulo}.</p>}

      {causa && <CausaDoDia dados={causa} soldas={valores.soldas ?? ''} observacao={obs} valor={motivo} aoMudar={(v) => { setMotivo(v); setSujo(true); }} />}

      {totais.length > 0 && (
        <p className="lan-totais">
          {totais.map((t) => (
            <span key={t.rotulo}>
              {t.rotulo}: <b>{t.valor}</b>
            </span>
          ))}
        </p>
      )}

      <div className="lan-acoes">
        {temOntem && (
          <button type="button" className="btn btn-ghost h-11" onClick={repetirOntem}>
            Repetir ontem
          </button>
        )}
        <button type="submit" className="btn btn-primary h-11" disabled={pendente}>
          {pendente ? 'Salvando...' : 'Salvar'}
        </button>
      </div>
      {sujo && !pendente && <p className="lan-aviso" role="status">Alterações ainda não salvas</p>}
      {estado?.ok && !sujo && <p className="text-sm text-ok" role="status">Salvo.</p>}
      {estado && !estado.ok && <p className="text-sm text-bad" role="alert">{estado.erro}</p>}
    </form>
  );
}

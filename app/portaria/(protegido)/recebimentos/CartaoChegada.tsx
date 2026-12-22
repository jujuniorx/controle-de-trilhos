'use client';

import { CampoLocais } from '@/components/ui/CampoLocais';
import { CampoLocal } from '@/components/ui/CampoLocal';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CampoObservacao, Secao } from '@/components/portaria/Secao';
import { BuscaMotorista } from '@/components/portaria/BuscaMotorista';
import { BotaoCompartilharFicha, nomeFicha } from '@/components/portaria/BotaoCompartilharFicha';
import { CabecalhoCartao } from '@/components/portaria/CabecalhoCartao';
import { avisarPortaria } from '@/components/portaria/AbasPortaria';
import { cancelarChegadaAction, confirmarSaidaChegadaAction, definirOrdemChegadaAction, desfazerSaidaChegadaAction, registrarChegadaAction, salvarChegadaAction } from './actions';
import type { ResultadoPortaria } from '../actions';
import { ROTULO_ESTADO_CHEGADA } from '@/lib/domain/portaria';
import { quandoLegivel, rotuloChegada } from '@/lib/domain/quando';
import { formatarTelefoneDigitado } from '@/lib/validation/portaria';
import { formatarTelefone } from '@/lib/domain/portaria';
import type { ItemChegada } from '@/lib/services/chegada';

/** A aba já diz o resto: no cartão basta a situação curta. */
const SELO = { AGUARDANDO_LIBERACAO: 'Registrar', LIBERADA: 'Aguardando descarga', RECEBIDA: 'Pode sair', SAIU: 'Já saiu', CANCELADA: 'Cancelada' } as const;
const BADGE_CHEGADA = { AGUARDANDO_LIBERACAO: 'badge-muted', LIBERADA: 'badge-warn', RECEBIDA: 'badge-ok', SAIU: 'badge-info', CANCELADA: 'badge-muted' } as const;

function limparPlaca(v: string) {
  return v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
}

export function CartaoChegada({ item, origens = [] }: { item: ItemChegada; origens?: string[] }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [aberto, setAberto] = useState(item.estado === 'AGUARDANDO_LIBERACAO' && !item.placaCarreta && !item.placaCavalo);
  const [confirmaCancelar, setConfirmaCancelar] = useState(false);
  const [resultado, setResultado] = useState<ResultadoPortaria | null>(null);
  const [tambemCarrega, setTambemCarrega] = useState(false);
  const [v, setV] = useState({
    transportadora: item.transportadora ?? '',
    motoristaNome: item.motoristaNome ?? '',
    motoristaTelefone: formatarTelefone(item.motoristaTelefone),
    placaCarreta: item.placaCarreta ?? '',
    placaCarreta2: item.placaCarreta2 ?? '',
    placaCavalo: item.placaCavalo ?? '',
    capacidadeCarga: item.capacidadeCarga != null ? String(item.capacidadeCarga).replace('.', ',') : '',
    comprimentoCarreta: item.comprimentoCarreta != null ? String(item.comprimentoCarreta).replace('.', ',') : '',
    materialPrevisto: item.materialPrevisto ?? '',
    observacao: item.observacao ?? '',
    origem: item.origem ?? '',
  });
  const [cargaDescarga, setCargaDescarga] = useState(item.cargaDescarga ?? false);
  const [destinoCarga, setDestinoCarga] = useState(item.destinoCarga ?? '');
  const set = (campo: keyof typeof v) => (e: { target: { value: string } }) =>
    setV((atual) => ({ ...atual, [campo]: campo === 'motoristaTelefone' ? formatarTelefoneDigitado(e.target.value) : String(campo).startsWith('placa') ? limparPlaca(e.target.value) : e.target.value }));

  const rascunho = item.estado === 'AGUARDANDO_LIBERACAO';
  const chegou = item.estado === 'LIBERADA';
  const descarregado = item.estado === 'RECEBIDA';
  // Carga e descarga: a saída só libera depois que o Pátio confirma o carregamento.
  const aguardaCarga = descarregado && item.cargaDescarga && !item.cargaCarregadaEm;
  const saiu = item.estado === 'SAIU';
  const bloqueado = saiu || descarregado;

  function executar(acao: () => Promise<ResultadoPortaria>) {
    setResultado(null);
    iniciar(async () => {
      try {
        const r = await acao();
        setResultado(r);
        if (r.ok) {
          if (r.mensagem) avisarPortaria({ texto: r.mensagem });
          router.refresh();
        }
      } catch {
        setResultado({ ok: false, erro: 'Sem conexão. Tente de novo.' });
      }
    });
  }

  function enviar(acao: (id: string, dados: unknown) => Promise<ResultadoPortaria>) {
    executar(() => acao(item.id, { ...v, cargaDescarga, destinoCarga }));
  }

  const campo = (
    id: keyof typeof v,
    rotulo: string,
    extra: { inputMode?: 'numeric' | 'tel' | 'decimal'; maxLength?: number; placeholder?: string; placa?: boolean; lista?: string } = {},
  ) => (
    <div className="field">
      <label htmlFor={`${item.id}-${id}`}>{rotulo}</label>
      <input
        id={`${item.id}-${id}`}
        value={v[id]}
        onChange={set(id)}
        className="h-12"
        inputMode={extra.inputMode}
        maxLength={extra.maxLength ?? 120}
        placeholder={extra.placeholder}
        autoComplete="off"
        autoCapitalize={extra.placa ? 'characters' : undefined}
        list={extra.lista}
        disabled={pendente || saiu || descarregado}
      />
    </div>
  );

  const titulo = item.placaCarreta || item.placaCavalo || item.motoristaNome || 'Caminhão sem identificação';
  const temDados = !!(item.placaCarreta || item.placaCavalo) && !!item.motoristaNome;
  const [ordemTexto, setOrdemTexto] = useState(item.ordemDia ? String(item.ordemDia) : '');
  const [ordemPendente, iniciarOrdem] = useTransition();
  const [ordemErro, setOrdemErro] = useState('');
  function trocarOrdem(n: number) {
    setOrdemErro('');
    iniciarOrdem(async () => {
      const r = await definirOrdemChegadaAction(item.id, n);
      if (!r.ok) setOrdemErro(r.erro ?? 'Não foi possível trocar o número.');
      else {
        setOrdemTexto(String(n));
        router.refresh();
      }
    });
  }
  const quem = [item.transportadora, item.motoristaNome].filter(Boolean).join(' · ');

  const tom = aguardaCarga || item.estado === 'LIBERADA' ? 'warn' : item.estado === 'RECEBIDA' ? 'ok' : rascunho ? 'info' : 'muted';

  return (
    <section className="card cartao-lista space-y-3" data-tom={tom}>
      <CabecalhoCartao
        numero={item.ordemDia ? `Caminhão nº ${item.ordemDia}` : null}
        titulo={titulo}
        cavalo={item.placaCarreta ? item.placaCavalo : null}
        cidade={item.origem ? `Vem de ${item.origem}` : null}
        semCidade="Origem não informada"
        quem={quem}
        selo={aguardaCarga ? 'Falta carregar' : SELO[item.estado]}
        corSelo={aguardaCarga ? 'badge-warn' : BADGE_CHEGADA[item.estado]}
        quando={item.saidaEm ? null : item.liberadaEm ? rotuloChegada(item.liberadaEm) : `Aberta ${quandoLegivel(item.criadoEm)}`}
        rodape={item.saidaEm ? `Saiu ${quandoLegivel(item.saidaEm)}` : null}
      />

      {/* Um botão principal só. Sem placa, abre os dados para preencher antes de registrar. */}
      <div className="cartao-acoes">
        {rascunho && (
          <button
            type="button"
            className="btn btn-primary"
            disabled={pendente}
            onClick={() => (aberto || temDados ? enviar((id, dados) => registrarChegadaAction(id, { ...(dados as object), tambemCarrega, destinoCarga })) : setAberto(true))}
          >
            {pendente ? 'Aguarde...' : 'Registrar chegada'}
          </button>
        )}
        {descarregado && !aguardaCarga && (
          <button type="button" className="btn btn-primary" disabled={pendente} onClick={() => executar(() => confirmarSaidaChegadaAction(item.id))}>
            {pendente ? 'Aguarde...' : 'Confirmar saída'}
          </button>
        )}
        <button type="button" className="btn btn-ghost" onClick={() => setAberto((x) => !x)} aria-expanded={aberto}>
          {aberto ? 'Fechar dados' : bloqueado ? 'Ver dados' : 'Ver ou corrigir dados'}
        </button>
      </div>
      {resultado?.erro && <p role="alert" className="rounded-lg bg-bad/10 px-3 py-2 text-sm font-semibold text-bad">{resultado.erro}</p>}

      {aberto && !bloqueado && (!rascunho || item.ordemDia) && (
        <div className="space-y-1 rounded-xl border border-line p-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="field">
              <label htmlFor={`${item.id}-ordem`}>Ordem do caminhão</label>
              <input id={`${item.id}-ordem`} className="h-12 w-28" inputMode="numeric" maxLength={3} value={ordemTexto} onChange={(e) => setOrdemTexto(e.target.value.replace(/\D/g, '').slice(0, 3))} disabled={ordemPendente} />
            </div>
            <button type="button" className="btn btn-ghost h-12" disabled={ordemPendente || !ordemTexto} onClick={() => trocarOrdem(Number(ordemTexto))}>
              {ordemPendente ? 'Aguarde...' : 'Trocar número'}
            </button>
            {item.ordemDia !== 1 && (
              <button type="button" className="btn btn-ghost h-12" disabled={ordemPendente} onClick={() => trocarOrdem(1)}>
                Passar para o primeiro
              </button>
            )}
          </div>
          <p className="text-sm text-ink-muted">Ordem de descarga do dia. Os outros caminhões andam uma posição para trás, sem número repetido.</p>
          {ordemErro && <p role="alert" className="text-sm text-bad">{ordemErro}</p>}
        </div>
      )}
      {aberto && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            enviar(salvarChegadaAction);
          }}
        >
          <div className="space-y-2 rounded-xl border-2 border-primary/40 bg-primary/5 p-3">
            {campo('motoristaTelefone', 'Comece pelo telefone do motorista', { inputMode: 'tel', maxLength: 16, placeholder: '(00) 00000-0000' })}
            <p className="text-xs text-ink-muted">Digite só o telefone. Se o motorista já veio antes, os dados dele e do caminhão aparecem para você escolher.</p>
            <BuscaMotorista telefone={v.motoristaTelefone} excluirId={item.id} desabilitado={pendente || bloqueado} aoEscolher={(d) => setV((a) => ({ ...a, ...d }))} />
          </div>
          <Secao titulo="Motorista">
            {campo('transportadora', 'Transportadora')}
            {campo('motoristaNome', 'Motorista')}
          </Secao>
          <Secao titulo="Veículo">
            {campo('placaCarreta', 'Placa do veículo', { maxLength: 7, placeholder: 'ABC1D23 ou CMG1234', placa: true })}
            {campo('placaCarreta2', '2ª placa do veículo, se houver', { maxLength: 7, placeholder: 'ABC1D23 ou CMG1234', placa: true })}
            {campo('placaCavalo', 'Placa do cavalo', { maxLength: 7, placeholder: 'ABC1D23 ou CMG1234', placa: true })}
          </Secao>
          <Secao titulo="Carga">
            {campo('materialPrevisto', 'Material')}
            <CampoLocal id={`${item.id}-origem`} rotulo="Origem" locais={origens} value={v.origem} onChange={(x) => setV((a) => ({ ...a, origem: x }))} disabled={pendente || bloqueado} />
          </Secao>
          <div className="grid grid-cols-2 gap-2">
            {campo('capacidadeCarga', 'Limite de carga em toneladas', { inputMode: 'decimal', maxLength: 6, placeholder: 'Ex.: 48' })}
            {campo('comprimentoCarreta', 'Comprimento do veículo em metros', { inputMode: 'decimal', maxLength: 6, placeholder: 'Ex.: 15,5' })}
          </div>
          <label className="flex min-h-12 items-center gap-3 rounded-xl border border-line px-4 text-sm">
            <input type="checkbox" className="h-5 w-5" checked={cargaDescarga} onChange={(e) => setCargaDescarga(e.target.checked)} disabled={pendente || saiu || descarregado} />
            <span><b>Carga e descarga</b>: este caminhão também vai carregar depois de descarregar</span>
          </label>
          {cargaDescarga && (
            <div>
              <CampoLocais id={`${item.id}-destino-carga`} rotulo="Destino do carregamento" required locais={origens} value={destinoCarga} onChange={setDestinoCarga} disabled={pendente || saiu || descarregado} placeholder="Para onde vai o carregamento" />
              <p className="text-xs text-ink-muted">Obrigatório quando a caixa estiver marcada. Aparece na aba Carga.</p>
            </div>
          )}
          <CampoObservacao id={`${item.id}-observacao`} valor={v.observacao} aoMudar={(x) => setV((a) => ({ ...a, observacao: x }))} desabilitado={pendente || saiu || descarregado} />

          {rascunho && (
            <div className="space-y-2 rounded-lg border border-line p-3">
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" className="h-5 w-5" checked={tambemCarrega} onChange={(e) => setTambemCarrega(e.target.checked)} disabled={pendente} />
                Também vai carregar depois de descarregar
              </label>
              {tambemCarrega && (
                <div>
                  <CampoLocais id={`${item.id}-destino-carga-2`} rotulo="Destino da carga" required locais={origens} value={destinoCarga} onChange={setDestinoCarga} disabled={pendente} placeholder="Para onde vai o carregamento" />
                  <p className="text-xs text-ink-muted">Aparece na aba Carga. O Pátio confirma o carregamento depois.</p>
                </div>
              )}
            </div>
          )}
          {rascunho && <p className="text-sm text-ink-muted">Preencha ao menos uma placa e toque em &ldquo;Registrar chegada&rdquo;. O Pátio será avisado.</p>}
          {chegou && <p className="rounded-lg bg-warn/10 px-3 py-2 text-sm text-warn">Chegada registrada. O Pátio vai descarregar; você será avisado quando terminar.</p>}
          {aguardaCarga && <p className="rounded-lg bg-warn/10 px-3 py-2 text-sm text-warn">O Pátio descarregou. Aguardando o carregamento: a saída libera depois que o Pátio confirmar a carga.</p>}
          {descarregado && !aguardaCarga && <p className="rounded-lg bg-ok/10 px-3 py-2 text-sm text-ok">O Pátio descarregou. Quando o caminhão passar pela portaria, toque em &ldquo;Confirmar saída&rdquo;.</p>}
          {saiu && <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm text-ink-muted">Caminhão saiu. Só consulta.</p>}


          {!bloqueado && (
            <button type="submit" className={`btn h-12 w-full ${chegou ? 'btn-primary' : 'btn-ghost'}`} disabled={pendente}>
              {pendente ? 'Aguarde...' : 'Salvar dados'}
            </button>
          )}
          <div className="space-y-2 rounded-xl border border-line p-3">
            <BotaoCompartilharFicha url={`/portaria/ficha-chegada/${item.id}`} pdf={`/portaria/pdf-chegada/${item.id}`} nomeArquivo={nomeFicha(item.placaCarreta ?? item.placaCavalo)} />
            {!rascunho && <p className="text-xs text-ink-muted">A ficha leva o que está <b>salvo</b>: toque em &ldquo;Salvar dados&rdquo; antes de compartilhar.</p>}
          </div>

          {saiu && (
            <button type="button" className="btn btn-ghost h-12 w-full" disabled={pendente} onClick={() => executar(() => desfazerSaidaChegadaAction(item.id))}>
              {pendente ? 'Aguarde...' : 'Desfazer saída'}
            </button>
          )}


          {/* Apagar: só dentro do cartão aberto, em vermelho e discreto. Nunca no cartão fechado. */}
          {(rascunho || chegou) && (
            <div className="border-t border-line pt-3">
              {!confirmaCancelar ? (
                <button type="button" className="text-sm font-semibold text-bad underline underline-offset-4" onClick={() => setConfirmaCancelar(true)}>
                  Apagar chegada
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2 rounded-lg bg-bad/10 px-3 py-2 text-sm">
                  <span>Apagar esta chegada? Ela some das telas da Portaria e do Pátio e não pode ser desfeita pela Portaria.</span>
                  <button type="button" className="btn btn-primary btn-sm" disabled={pendente} onClick={() => executar(() => cancelarChegadaAction(item.id))}>
                    {pendente ? 'Aguarde...' : 'Sim, apagar'}
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmaCancelar(false)}>
                    Não
                  </button>
                </div>
              )}
            </div>
          )}
        </form>
      )}
    </section>
  );
}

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
import { apagarCarretaAction, confirmarSaidaAction, desfazerSaidaAction, registrarChegadaAction, salvarDadosAction, type ResultadoPortaria } from './actions';
import { ROTULO_ESTADO } from '@/lib/domain/portaria';
import { quandoLegivel, rotuloChegada } from '@/lib/domain/quando';
import type { ItemPortaria } from '@/lib/services/portaria';
import { formatarTelefoneDigitado } from '@/lib/validation/portaria';
import { formatarTelefone } from '@/lib/domain/portaria';

const TIPO_REMETIDO: Record<string, string> = { VENDA: 'Venda', TRANS: 'Transferência', INDUS: 'Industrialização' };
const BADGE = { AGUARDANDO_CARRETA: 'badge-muted', CHEGOU: 'badge-warn', LIBERADA: 'badge-ok', SAIU: 'badge-info' } as const;

function limparPlaca(v: string) {
  return v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
}

export function CartaoPortaria({ item, origens = [] }: { item: ItemPortaria; origens?: string[] }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [aberto, setAberto] = useState(false);
  const [resultado, setResultado] = useState<ResultadoPortaria | null>(null);
  const [confirmaApagar, setConfirmaApagar] = useState(false);
  const [v, setV] = useState({
    transportadora: item.transportadora ?? '',
    motoristaNome: item.motoristaNome ?? '',
    motoristaTelefone: formatarTelefone(item.motoristaTelefone),
    placaCarreta: item.placaCarreta ?? '',
    placaCarreta2: item.placaCarreta2 ?? '',
    placaCavalo: item.placaCavalo ?? '',
    capacidadeCarga: item.capacidadeCarga != null ? String(item.capacidadeCarga).replace('.', ',') : '',
    comprimentoCarreta: item.comprimentoCarreta != null ? String(item.comprimentoCarreta).replace('.', ',') : '',
    origem: item.origem ?? '',
    destino: item.destino ?? '',
    materialPrevisto: item.materialPrevisto ?? '',
    observacao: item.observacaoPortaria ?? '',
  });
  const set = (campo: keyof typeof v) => (e: { target: { value: string } }) =>
    setV((atual) => ({ ...atual, [campo]: campo === 'motoristaTelefone' ? formatarTelefoneDigitado(e.target.value) : String(campo).startsWith('placa') ? limparPlaca(e.target.value) : e.target.value }));

  const aguardando = item.estado === 'AGUARDANDO_CARRETA';
  const chegou = item.estado === 'CHEGOU';
  const liberada = item.estado === 'LIBERADA';
  const saiu = item.estado === 'SAIU';
  const temDados = !!(item.placaCarreta || item.placaCavalo) && !!item.motoristaNome;

  function executar(acao: () => Promise<ResultadoPortaria>, aoOk?: () => void) {
    setResultado(null);
    iniciar(async () => {
      try {
        const r = await acao();
        setResultado(r);
        if (r.ok) {
          aoOk?.();
          if (r.mensagem) avisarPortaria({ texto: r.mensagem });
          router.refresh();
        }
      } catch {
        setResultado({ ok: false, erro: 'Sem conexão. Tente de novo.' });
      }
    });
  }

  function enviar(acao: (id: string, dados: unknown) => Promise<ResultadoPortaria>) {
    executar(() => acao(item.id, v));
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
        disabled={pendente || saiu}
      />
    </div>
  );

  // Origem e destino escolhidos do cadastro de locais (o mesmo nome sempre, sem erro de digitação).
  const local = (id: 'origem', rotulo: string) => (
    <CampoLocal id={`${item.id}-${id}`} rotulo={rotulo} locais={origens} value={v[id]} onChange={(x) => set(id)({ target: { value: x } })} disabled={pendente || saiu} />
  );

  const borda = item.estado === 'LIBERADA' ? 'border-2 border-ok' : item.estado === 'CHEGOU' ? 'border-2 border-warn' : '';

  return (
    <section className={`card space-y-3 ${borda}`}>
      <CabecalhoCartao
        numero={item.ordemDia ? `Carreta nº ${item.ordemDia}` : null}
        titulo={item.placaCarreta || item.placaCavalo || 'Sem placa ainda'}
        cavalo={item.placaCarreta ? item.placaCavalo : null}
        cidade={item.destino ? `Vai para ${item.destino}` : null}
        semCidade="Destino não informado"
        quem={[item.motoristaNome, TIPO_REMETIDO[item.remetidoDetalhe?.tipoRemetido ?? ''] ?? '', item.reservaPedido ? `Reserva ${item.reservaPedido}` : '', item.numeroDocumento ? `NF ${item.numeroDocumento}` : ''].filter(Boolean).join(' · ')}
        selos={
          <>
            <span className={`badge ${BADGE[item.estado]}`}>{ROTULO_ESTADO[item.estado]}</span>
            {item.chegadaPortariaEm && !item.saidaPortariaEm && <span className="badge badge-muted">{rotuloChegada(item.chegadaPortariaEm)}</span>}
          </>
        }
        rodape={item.saidaPortariaEm ? `Saiu ${quandoLegivel(item.saidaPortariaEm)}` : null}
      />

      {/* Um botão principal só. Sem placa ou motorista, abre os dados para preencher antes de registrar. */}
      <div className="cartao-acoes">
        {aguardando && (
          <button type="button" className="btn btn-primary" disabled={pendente} onClick={() => (aberto || temDados ? enviar(registrarChegadaAction) : setAberto(true))}>
            {pendente ? 'Aguarde...' : 'Registrar chegada'}
          </button>
        )}
        {liberada && (
          <button type="button" className="btn btn-primary" disabled={pendente} onClick={() => executar(() => confirmarSaidaAction(item.id))}>
            {pendente ? 'Aguarde...' : 'Confirmar saída'}
          </button>
        )}
        <button type="button" className="btn btn-ghost" onClick={() => setAberto((x) => !x)} aria-expanded={aberto}>
          {aberto ? 'Fechar dados' : saiu ? 'Ver dados' : 'Ver ou corrigir dados'}
        </button>
      </div>
      {resultado?.erro && <p role="alert" className="rounded-lg bg-bad/10 px-3 py-2 text-sm font-semibold text-bad">{resultado.erro}</p>}

      {aberto && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            enviar(salvarDadosAction);
          }}
        >
          {/* Pátio: observação escrita na carreta, sempre visível antes dos campos. */}
          {item.observacao && <p className="rounded-lg bg-warn/10 px-3 py-2 text-sm text-warn"><b>Pátio:</b> {item.observacao}</p>}
          <div className="space-y-2 rounded-xl border-2 border-primary/40 bg-primary/5 p-3">
            {campo('motoristaTelefone', 'Comece pelo telefone do motorista', { inputMode: 'tel', maxLength: 16, placeholder: '(00) 00000-0000' })}
            <p className="text-xs text-ink-muted">Digite só o telefone. Se o motorista já veio antes, os dados dele e do caminhão aparecem para você escolher.</p>
            <BuscaMotorista telefone={v.motoristaTelefone} excluirId={item.id} desabilitado={pendente || saiu} aoEscolher={(d) => setV((a) => ({ ...a, ...d }))} />
          </div>
          <Secao titulo="Motorista">
            {campo('transportadora', 'Empresa (transportadora)')}
            {campo('motoristaNome', 'Motorista')}
          </Secao>
          <Secao titulo="Caminhão">
            {campo('placaCarreta', 'Placa da carreta', { maxLength: 7, placeholder: 'ABC1D23 ou CMG1234', placa: true })}
            {campo('placaCarreta2', 'Placa da 2ª carreta (opcional)', { maxLength: 7, placeholder: 'ABC1D23 ou CMG1234', placa: true })}
            {campo('placaCavalo', 'Placa do cavalo', { maxLength: 7, placeholder: 'ABC1D23 ou CMG1234', placa: true })}
          </Secao>
          <Secao titulo="Carga">
            {campo('materialPrevisto', 'Material')}
            {local('origem', 'Origem')}
            {/* Uma carreta pode entregar em mais de uma cidade. */}
            <CampoLocais id={`${item.id}-destino`} rotulo="Destino" locais={origens} value={v.destino} onChange={(x) => set('destino')({ target: { value: x } })} disabled={pendente || saiu} />
          </Secao>
          <div className="grid grid-cols-2 gap-2">
            {campo('capacidadeCarga', 'Limite de carga (t)', { inputMode: 'decimal', maxLength: 6, placeholder: 'ex.: 48 (máx. 200)' })}
            {campo('comprimentoCarreta', 'Comprimento da carreta (m)', { inputMode: 'decimal', maxLength: 6, placeholder: 'ex.: 15,5 (máx. 60)' })}
          </div>
          <CampoObservacao id={`${item.id}-observacao`} valor={v.observacao} aoMudar={(x) => setV((a) => ({ ...a, observacao: x }))} desabilitado={pendente || saiu} />

          {aguardando && <p className="text-sm text-ink-muted">Quando a carreta chegar, preencha ao menos uma placa e toque em &ldquo;Registrar chegada&rdquo;. O Pátio será avisado.</p>}
          {chegou && <p className="rounded-lg bg-warn/10 px-3 py-2 text-sm text-warn">Chegada registrada. Agora o Pátio carrega e libera a carreta; você será avisado.</p>}
          {liberada && <p className="rounded-lg bg-ok/10 px-3 py-2 text-sm text-ok">O Pátio liberou a carreta. Quando ela passar pela portaria, toque em &ldquo;Confirmar saída&rdquo;.</p>}
          {saiu && <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm text-ink-muted">Carreta saiu. Só consulta.</p>}


          {!saiu && (
            <button type="submit" className={`btn h-12 w-full ${chegou ? 'btn-primary' : 'btn-ghost'}`} disabled={pendente}>
              {pendente ? 'Aguarde...' : 'Salvar dados'}
            </button>
          )}
          <div className="space-y-2 rounded-xl border border-line p-3">
            <BotaoCompartilharFicha url={`/portaria/ficha/${item.id}`} pdf={`/portaria/pdf/${item.id}`} nomeArquivo={nomeFicha(item.placaCarreta ?? item.placaCavalo)} />
            <p className="text-xs text-ink-muted">A ficha leva o que está <b>salvo</b>: toque em &ldquo;Salvar dados&rdquo; antes de compartilhar.</p>
          </div>

          {saiu && (
            <button type="button" className="btn btn-ghost h-12 w-full" disabled={pendente} onClick={() => executar(() => desfazerSaidaAction(item.id))}>
              {pendente ? 'Aguarde...' : 'Desfazer saída (voltar para a portaria)'}
            </button>
          )}


          {/* Apagar fica escondido no fim do cartão aberto, em vermelho e discreto: não pode ser o botão mais visível. */}
          {chegou && (
            <div className="border-t border-line pt-3">
              {!confirmaApagar ? (
                <button type="button" className="text-sm font-semibold text-bad underline underline-offset-4" onClick={() => setConfirmaApagar(true)} disabled={pendente}>
                  Apagar carreta
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2 rounded-lg bg-bad/10 px-3 py-2 text-sm">
                  <span>Apagar esta carreta? Ela some das telas da Portaria e do Pátio. Qualquer admin consegue restaurar pela lixeira.</span>
                  <button type="button" className="btn btn-primary btn-sm" disabled={pendente} onClick={() => executar(() => apagarCarretaAction(item.id))}>
                    {pendente ? 'Aguarde...' : 'Sim, apagar'}
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmaApagar(false)}>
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

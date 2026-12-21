'use client';

import { useEffect, useState } from 'react';
import { tlsDoForm, type ConfigTlsForm } from '@/lib/producaoTls';
import { sincronizarProducaoAction, type ResultadoSincronizacao } from '@/app/producao/actions';

/** Tempo até tentar de novo quando o dia não chegou ao Administrativo. */
const NOVA_TENTATIVA_MS = 15000;

type Estado = 'parado' | 'salvando' | 'salvo' | 'enviado' | 'falhou' | 'sessao' | 'desatualizado' | 'recuperado' | 'erro';

/** Rascunho guardado no proprio aparelho (tablet, celular ou computador): sobrevive a atualizar, fechar e reabrir. */
function chave(data: string) {
  return `producao-rascunho-${data}`;
}

function definirValor(el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, valor: string) {
  const proto =
    el instanceof HTMLSelectElement ? HTMLSelectElement.prototype
    : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype
    : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, valor);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

/** Abre todos os blocos recolhidos em volta de um campo, para ele poder ser visto e focado. */
function abrirBlocos(el: Element | null) {
  for (let d = el?.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true;
}

/** O que falta em cada hora: soldas esquecidas e paradas com so o inicio ou so o fim. */
function faltasDaHora(form: HTMLFormElement, hora: string, tlsPendente: boolean): { campo: HTMLElement | null; textos: string[] } {
  const textos: string[] = [];
  const campo = (name: string) => form.elements.namedItem(name) as HTMLInputElement | null;
  const soldas = campo(`soldas_${hora}`)?.value.trim() ?? '';
  const cortes = campo(`cortes_${hora}`)?.value.trim() ?? '';
  let temParada = false;
  let primeiro: HTMLElement | null = null;
  for (let n = 1; n <= 3; n++) {
    const inicio = campo(`parada_inicio_${hora}_${n}`)?.value.trim() ?? '';
    const fim = (document.getElementById(`parada_fim_${hora}_${n}`) as HTMLInputElement | null)?.value.trim() ?? '';
    if (inicio || fim) temParada = true;
    if (inicio && !fim) {
      textos.push(`Parada ${n}: falta o horário do fim.`);
      primeiro ??= document.getElementById(`parada_fim_${hora}_${n}`);
    }
    if (!inicio && fim) {
      textos.push(`Parada ${n}: falta o horário do início.`);
      primeiro ??= campo(`parada_inicio_${hora}_${n}`);
    }
  }
  if (!soldas && (cortes || temParada)) {
    textos.unshift('Falta a quantidade de soldas.');
    primeiro = campo(`soldas_${hora}`) ?? primeiro;
  }
  if (tlsPendente) {
    textos.push('Reemprego: falta responder se o TLS encerrou.');
    primeiro ??= document.getElementById(`tls_sim_${hora}`);
  }
  return { campo: primeiro, textos };
}

export function RascunhoAutomatico({ data, horas, sobraEntrada, fabricanteSalvo, fabricantesSalvos, perfilSalvo, perfisSalvos }: { data: string } & ConfigTlsForm) {
  const [estado, setEstado] = useState<Estado>('parado');
  const horasKey = horas.join(',');
  const salvosKey = JSON.stringify(fabricantesSalvos);
  const perfisKey = JSON.stringify(perfisSalvos ?? {});

  useEffect(() => {
    const form = document.getElementById('form-producao') as HTMLFormElement | null;
    if (!form) return;
    const listaHoras = horasKey.split(',');
    let cancelado = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    // Envio ao Administrativo (ao vivo): um de cada vez; se mudar durante o envio, manda de novo no fim.
    let timerEnvio: ReturnType<typeof setTimeout> | null = null;
    let envio: Promise<void> | null = null;
    let reenviar = false;
    let finalizando = false;
    // Durante o "Salvar o dia" o envio automático fica parado; depois volta (a tela pode continuar aberta).
    const segurarEnvios = () => {
      finalizando = true;
      setTimeout(() => { finalizando = false; }, 10000);
    };
    const enviar = () => {
      if (cancelado || finalizando) return;
      if (envio) { reenviar = true; return; }
      // Só envia o dia desta tela: se a data do campo foi trocada, espera o "Salvar o dia".
      if ((form.elements.namedItem('data') as HTMLInputElement | null)?.value !== data) return;
      envio = sincronizarProducaoAction(new FormData(form))
        .then((r: ResultadoSincronizacao) => {
          if (cancelado) return;
          if (r.ok) {
            setEstado((e) => (e === 'salvo' || e === 'falhou' || e === 'sessao' ? 'enviado' : e));
            return;
          }
          // Não chegou ao Administrativo: avisa na tela e tenta de novo sozinho.
          setEstado(r.motivo === 'sessao' ? 'sessao' : 'falhou');
          if (timerEnvio) clearTimeout(timerEnvio);
          timerEnvio = setTimeout(enviar, NOVA_TENTATIVA_MS);
        })
        .catch(() => {
          if (cancelado) return;
          // Com internet, o servidor recusou a ação: quase sempre é a página aberta de uma versão antiga
          // (o sistema foi atualizado). Tentar de novo não resolve, então pede para recarregar.
          if (navigator.onLine) {
            setEstado('desatualizado');
            return;
          }
          // Sem internet: fica no aparelho e tenta de novo sozinho.
          setEstado('falhou');
          if (timerEnvio) clearTimeout(timerEnvio);
          timerEnvio = setTimeout(enviar, NOVA_TENTATIVA_MS);
        })
        .finally(() => {
          envio = null;
          if (reenviar) { reenviar = false; enviar(); }
        });
    };

    // Soldas acumuladas do dia ate o fim de cada hora, atualizadas enquanto se digita.
    const mostrarAcumulado = () => {
      let total = 0;
      for (const hora of listaHoras) {
        const valor = parseInt((form.elements.namedItem(`soldas_${hora}`) as HTMLInputElement | null)?.value ?? '', 10);
        if (Number.isFinite(valor) && valor > 0) total += valor;
        const el = document.getElementById(`acum_hora_${hora}`);
        const resumo = document.getElementById(`resumo_hora_${hora}`);
        if (resumo) {
          const cortes = parseInt((form.elements.namedItem(`cortes_${hora}`) as HTMLInputElement | null)?.value ?? '', 10);
          let paradas = 0;
          for (let n = 1; n <= 3; n++) if ((form.elements.namedItem(`parada_inicio_${hora}_${n}`) as HTMLInputElement | null)?.value) paradas++;
          resumo.textContent = [
            Number.isFinite(valor) ? `${valor} ${valor === 1 ? 'solda' : 'soldas'}` : '',
            cortes > 0 ? `${cortes} ${cortes === 1 ? 'corte' : 'cortes'}` : '',
            paradas > 0 ? `${paradas} ${paradas === 1 ? 'parada' : 'paradas'}` : '',
          ].filter(Boolean).join(' · ') || (resumo.dataset.vazio ?? '');
        }
        if (el) el.textContent = `Acumulado até as ${String(Number(hora.slice(0, 2)) + 1).padStart(2, '0')}:00: ${total} soldas`;
      }
    };

    // Mostra, dentro de cada hora, o que falta. Retorna a primeira hora com falta.
    const mostrarFaltas = () => {
      let primeira: { hora: string; campo: HTMLElement | null } | null = null;
      const tls = tlsDoForm(form, { horas: listaHoras, sobraEntrada, fabricanteSalvo, fabricantesSalvos: JSON.parse(salvosKey) as Record<string, string>, perfilSalvo, perfisSalvos: JSON.parse(perfisKey) as Record<string, string> });
      for (const hora of listaHoras) {
        const aviso = document.getElementById(`aviso_hora_${hora}`);
        const { campo, textos } = faltasDaHora(form, hora, Boolean(tls[hora]?.pendente));
        if (aviso) {
          aviso.textContent = textos.join(' ');
          aviso.hidden = textos.length === 0;
        }
        // Com a hora fechada, a falta aparece na própria linha.
        document.getElementById(`hora_${hora}`)?.toggleAttribute('data-falta', textos.length > 0);
        if (textos.length && !primeira) primeira = { hora, campo };
      }
      return primeira;
    };

    const coletar = () => {
      const campos: Record<string, string> = {};
      new FormData(form).forEach((v, k) => {
        if (typeof v === 'string' && k !== 'data') campos[k] = v;
      });
      return campos;
    };

    const gravar = () => {
      try {
        localStorage.setItem(chave(data), JSON.stringify(coletar()));
        if (!cancelado) setEstado('salvo');
      } catch {
        if (!cancelado) setEstado('erro');
      }
    };

    const aoMudar = () => {
      mostrarFaltas();
      mostrarAcumulado();
      if (timer) clearTimeout(timer);
      setEstado('salvando');
      timer = setTimeout(gravar, 400);
      if (timerEnvio) clearTimeout(timerEnvio);
      timerEnvio = setTimeout(enviar, 1200);
    };

    const aoSair = () => {
      if (document.visibilityState !== 'hidden') return;
      if (timer) clearTimeout(timer);
      gravar();
      if (timerEnvio) { clearTimeout(timerEnvio); timerEnvio = null; enviar(); }
    };

    // Campo obrigatório vazio dentro de um bloco fechado: abre, senão o navegador não consegue mostrar.
    const aoInvalido = (e: Event) => abrirBlocos(e.target as Element);

    // Ao tentar salvar o dia com algo faltando: volta para a hora, abre e mostra o que falta.
    const aoEnviar = (e: Event) => {
      if (timer) clearTimeout(timer);
      const primeira = mostrarFaltas();
      if (primeira) {
        e.preventDefault();
        const bloco = document.getElementById(`hora_${primeira.hora}`) as HTMLDetailsElement | null;
        if (bloco) bloco.open = true;
        abrirBlocos(primeira.campo);
        bloco?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        (primeira.campo as HTMLElement | null)?.focus({ preventScroll: true });
        return;
      }
      // Um envio automático ainda em andamento termina antes do "Salvar o dia" (os dois não gravam juntos).
      if (timerEnvio) clearTimeout(timerEnvio);
      reenviar = false;
      if (envio) {
        e.preventDefault();
        segurarEnvios();
        envio.finally(() => form.requestSubmit());
        return;
      }
      segurarEnvios();
      // Dia salvo de verdade: o rascunho deste dia e os inicios/fins das paradas saem do aparelho.
      try {
        localStorage.removeItem(chave(data));
        const prefixo = `producao-parada-${data}-`;
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const k = localStorage.key(i);
          if (k && k.startsWith(prefixo)) localStorage.removeItem(k);
        }
      } catch { /* sem armazenamento: nada a limpar */ }
    };

    try {
      const salvo = localStorage.getItem(chave(data));
      if (salvo) {
        const campos = JSON.parse(salvo) as Record<string, string>;
        for (const [nome, valor] of Object.entries(campos)) {
          // Inicio e fim das paradas voltam pelo proprio componente da parada (que guarda cada um separado).
          // A resposta "TLS encerrado?" tambem volta pelo proprio componente.
          if (/^parada_(inicio|fim|descricao)_/.test(nome) || nome.startsWith('tls_')) continue;
          const el = form.elements.namedItem(nome);
          if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
            definirValor(el, valor);
          }
        }
        setEstado('recuperado');
      }
    } catch {
      /* rascunho ilegivel ou sem armazenamento: o formulario segue normal */
    }
    mostrarFaltas();
    mostrarAcumulado();
    // As paradas guardadas no aparelho voltam logo depois de montar: atualiza o resumo com elas.
    const depois = setTimeout(() => { mostrarFaltas(); mostrarAcumulado(); }, 300);

    form.addEventListener('input', aoMudar);
    form.addEventListener('change', aoMudar);
    form.addEventListener('submit', aoEnviar);
    form.addEventListener('invalid', aoInvalido, true);
    document.addEventListener('visibilitychange', aoSair);
    window.addEventListener('pagehide', aoSair);
    return () => {
      cancelado = true;
      clearTimeout(depois);
      form.removeEventListener('input', aoMudar);
      form.removeEventListener('change', aoMudar);
      form.removeEventListener('submit', aoEnviar);
      form.removeEventListener('invalid', aoInvalido, true);
      document.removeEventListener('visibilitychange', aoSair);
      window.removeEventListener('pagehide', aoSair);
      if (timer) clearTimeout(timer);
      if (timerEnvio) clearTimeout(timerEnvio);
    };
  }, [data, horasKey, sobraEntrada, fabricanteSalvo, salvosKey, perfilSalvo, perfisKey]);

  const texto: Record<Estado, string> = {
    parado: '',
    salvando: 'Salvando rascunho…',
    salvo: 'Rascunho salvo neste aparelho. Enviando ao Administrativo…',
    enviado: 'Salvo neste aparelho e enviado ao Administrativo.',
    falhou: 'Salvo neste aparelho, mas ainda NÃO chegou ao Administrativo. Tentando de novo…',
    sessao: 'A sessão da Produção expirou: o que foi digitado está salvo neste aparelho. Entre de novo para enviar.',
    desatualizado: 'O sistema foi atualizado enquanto esta página estava aberta, e o envio foi recusado. O que foi digitado continua salvo neste aparelho.',
    recuperado: 'Rascunho recuperado neste aparelho. Confira os campos e salve o dia.',
    erro: 'Não foi possível guardar o rascunho neste aparelho.',
  };

  return (
    <div className="grid gap-2">
      <p role="status" aria-live="polite" className="text-sm text-ink-muted">
        {texto[estado]}
      </p>
      {estado === 'desatualizado' && (
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="h-11 rounded-md border border-line px-4 text-sm font-medium"
        >
          Recarregar a página
        </button>
      )}
    </div>
  );
}

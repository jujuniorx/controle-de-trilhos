'use client';

import { useEffect, useState } from 'react';

type Situacao = 'carregando' | 'indisponivel' | 'desligado' | 'ligado' | 'bloqueado';

function chaveParaBytes(base64: string): Uint8Array<ArrayBuffer> {
  const preenchida = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const bruto = atob(preenchida);
  const bytes = new Uint8Array(new ArrayBuffer(bruto.length));
  for (let i = 0; i < bruto.length; i++) bytes[i] = bruto.charCodeAt(i);
  return bytes;
}

/** Botão para ligar os avisos neste aparelho (tablet do Pátio ou aparelho da Portaria). */
export function AtivarAvisos({
  chavePublica,
  titulo = 'Avisos da Portaria',
  descricao = 'Receba um aviso neste aparelho quando a Portaria registrar a chegada de um caminhão.',
  ocultarQuandoLigado = false,
  aparencia = 'padrao',
  area,
}: {
  chavePublica: string | null;
  titulo?: string;
  descricao?: string;
  /** Some quando os avisos já estão ligados neste aparelho (a tela não precisa mais lembrar disso). */
  ocultarQuandoLigado?: boolean;
  /** 'manutencao': cartão escuro da tela da Manutenção dos trilheiros. */
  aparencia?: 'padrao' | 'manutencao';
  /** Área da tela: quem tem mais de um setor recebe os avisos dela neste aparelho. */
  area?: 'manutencao';
}) {
  const m = aparencia === 'manutencao';
  const c = {
    caixa: m ? 'mt-card mt-form' : 'card mt-4 space-y-2',
    titulo: m ? 'mt-h2' : 'text-sm font-semibold text-ink',
    texto: m ? 'mt-sub' : 'text-sm text-ink-muted',
    ligar: m ? 'mt-btn' : 'btn btn-primary h-12',
    ok: m ? 'mt-pill mt-pill--OK' : 'badge badge-ok',
    desligar: m ? 'mt-btn mt-btn--sec mt-btn--pequeno' : 'btn btn-ghost h-11',
    erro: m ? 'mt-erro' : 'text-sm text-bad',
  };
  const [situacao, setSituacao] = useState<Situacao>('carregando');
  const [erro, setErro] = useState('');

  useEffect(() => {
    let cancelado = false;
    (async () => {
      const suporta = chavePublica && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
      if (!suporta) return void (!cancelado && setSituacao('indisponivel'));
      if (Notification.permission === 'denied') return void (!cancelado && setSituacao('bloqueado'));
      try {
        const reg = await navigator.serviceWorker.ready;
        const inscricao = await reg.pushManager.getSubscription();
        if (!cancelado) setSituacao(inscricao && Notification.permission === 'granted' ? 'ligado' : 'desligado');
      } catch {
        if (!cancelado) setSituacao('desligado');
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [chavePublica]);

  async function ligar() {
    setErro('');
    try {
      const permissao = await Notification.requestPermission();
      if (permissao !== 'granted') return setSituacao(permissao === 'denied' ? 'bloqueado' : 'desligado');
      const reg = await navigator.serviceWorker.ready;
      const inscricao =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveParaBytes(chavePublica as string) }));
      const resposta = await fetch('/api/push/inscrever', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(area ? { ...inscricao.toJSON(), area } : inscricao.toJSON()),
      });
      if (!resposta.ok) throw new Error('falha');
      setSituacao('ligado');
    } catch {
      setErro('Não foi possível ligar os avisos agora. Tente de novo com internet.');
    }
  }

  async function desligar() {
    try {
      const reg = await navigator.serviceWorker.ready;
      const inscricao = await reg.pushManager.getSubscription();
      if (inscricao) {
        await fetch('/api/push/inscrever', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: inscricao.endpoint }),
        });
        await inscricao.unsubscribe();
      }
      setSituacao('desligado');
    } catch {
      setErro('Não foi possível desligar agora.');
    }
  }

  if (situacao === 'carregando') return null;
  if (ocultarQuandoLigado && situacao === 'ligado') return null;

  return (
    <div className={c.caixa}>
      <p className={c.titulo}>{titulo}</p>
      {situacao === 'indisponivel' && (
        <p className={c.texto}>
          Para receber avisos neste celular, adicione o app à tela inicial. A tela se atualiza sozinha.
        </p>
      )}
      {situacao === 'bloqueado' && (
        <p className={c.texto}>Os avisos estão bloqueados neste aparelho. Libere as notificações nas configurações do navegador.</p>
      )}
      {situacao === 'desligado' && (
        <>
          <p className={c.texto}>{descricao}</p>
          <button type="button" className={c.ligar} onClick={() => void ligar()}>
            Ligar avisos neste aparelho
          </button>
        </>
      )}
      {situacao === 'ligado' && (
        <div className="flex items-center justify-between gap-2">
          <span className={c.ok}>Avisos ligados</span>
          <button type="button" className={c.desligar} onClick={() => void desligar()}>
            Desligar
          </button>
        </div>
      )}
      {erro && (
        <p role="alert" className={c.erro}>
          {erro}
        </p>
      )}
    </div>
  );
}

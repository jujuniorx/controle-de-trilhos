'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { TelaEntrada } from '@/components/ui/TelaEntrada';
import { CampoSenha } from '@/components/ui/CampoSenha';
import { loginManutencaoAction, type EstadoLoginManutencao } from './actions';

const ESTADO_INICIAL: EstadoLoginManutencao = {};

export default function LoginManutencaoPage() {
  const [estado, formAction, enviando] = useActionState(loginManutencaoAction, ESTADO_INICIAL);
  return (
    <TelaEntrada area="area-admin">
      <div className="portaria-tela">
        <h1 className="font-condensed text-2xl font-bold uppercase tracking-wide text-ink">Manutenção</h1>
        <p className="mt-1 text-sm text-ink-muted">Equipe do trilheiro e manutenção: entre com seu usuário e senha.</p>
        <form action={formAction} className="mt-4 space-y-4">
          <div className="field">
            <label htmlFor="identificador">Usuário</label>
            <input id="identificador" name="identificador" type="text" required autoFocus className="h-12" autoCapitalize="none" autoComplete="username" />
          </div>
          <div className="field">
            <label htmlFor="senha">Senha</label>
            <CampoSenha id="senha" name="senha" required autoComplete="current-password" className="h-12" />
          </div>
          <button type="submit" disabled={enviando} className="btn btn-primary h-12 w-full">
            {enviando ? 'Entrando...' : 'Entrar'}
          </button>
          {estado.erro && (
            <p role="alert" className="text-sm text-bad">
              {estado.erro}
            </p>
          )}
        </form>
        <Link href="/" className="btn btn-ghost mt-6 h-12 w-full">
          Voltar ao início (trocar de setor)
        </Link>
        <Link href="/privacidade" className="mt-3 block text-center text-xs text-ink-dim underline hover:text-ink">
          Privacidade e cookies
        </Link>
      </div>
    </TelaEntrada>
  );
}

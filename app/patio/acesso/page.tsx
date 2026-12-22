'use client';

import { useActionState } from 'react';
import { CampoSenha } from '@/components/ui/CampoSenha';
import Link from 'next/link';
import { TelaEntrada } from '@/components/ui/TelaEntrada';
import { useOnlineStatus } from '@/lib/hooks/useOnlineStatus';
import { acessarPatioAction, type EstadoAcessoPatio } from './actions';

const ESTADO_INICIAL: EstadoAcessoPatio = {};

export default function AcessoPatioPage() {
  const [estado, formAction, enviando] = useActionState(acessarPatioAction, ESTADO_INICIAL);
  const online = useOnlineStatus();

  return (
    <TelaEntrada setor="patio" frase="Digite o código de acesso do Pátio." erro={estado.erro}>
      {!online && (
        <div role="status" className="aviso-offline rounded-lg">
          <strong>Sem internet.</strong> O código só pode ser conferido com sinal. Se este aparelho já entrou antes,
          abra o <Link href="/patio" className="underline">Pátio</Link> e continue lançando normalmente.
        </div>
      )}
      <form action={formAction} className="login-form">
        <div className="field">
          <label htmlFor="pin">Código de acesso</label>
          <CampoSenha id="pin" name="pin" inputMode="numeric" autoComplete="one-time-code" maxLength={12} required autoFocus className="login-codigo" />
          <p className="hint">Código com o responsável do pátio.</p>
        </div>
        <button type="submit" disabled={enviando} className="btn btn-primary login-entrar">
          {enviando ? 'Entrando...' : 'Entrar'}
        </button>
      </form>
    </TelaEntrada>
  );
}

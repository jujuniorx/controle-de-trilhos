'use client';

import { useActionState } from 'react';
import { TelaEntrada } from '@/components/ui/TelaEntrada';
import { CampoSenha } from '@/components/ui/CampoSenha';
import { loginAction, type EstadoLogin } from './actions';

const ESTADO_INICIAL: EstadoLogin = {};

export default function LoginPage() {
  const [estado, formAction, enviando] = useActionState(loginAction, ESTADO_INICIAL);

  return (
    <TelaEntrada setor="admin" frase="Entre com seu usuário e senha." erro={estado.erro}>
      <form action={formAction} className="login-form">
        <div className="field">
          <label htmlFor="identificador">Usuário</label>
          <input id="identificador" name="identificador" type="text" required autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" />
        </div>
        <div className="field">
          <label htmlFor="senha">Senha</label>
          <CampoSenha id="senha" name="senha" required autoComplete="current-password" />
        </div>
        <button type="submit" disabled={enviando} className="btn btn-primary login-entrar">
          {enviando ? 'Entrando...' : 'Entrar'}
        </button>
      </form>
    </TelaEntrada>
  );
}

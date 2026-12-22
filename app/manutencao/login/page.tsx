'use client';

import { useActionState } from 'react';
import { TelaEntrada } from '@/components/ui/TelaEntrada';
import { CampoSenha } from '@/components/ui/CampoSenha';
import { loginManutencaoAction, type EstadoLoginManutencao } from './actions';

const ESTADO_INICIAL: EstadoLoginManutencao = {};

export default function LoginManutencaoPage() {
  const [estado, formAction, enviando] = useActionState(loginManutencaoAction, ESTADO_INICIAL);
  return (
    <TelaEntrada setor="manutencao" frase="Entre com seu usuário e senha." erro={estado.erro}>
      <form action={formAction} className="login-form">
        <div className="field">
          <label htmlFor="identificador">Usuário</label>
          <input id="identificador" name="identificador" type="text" required autoFocus autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" />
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

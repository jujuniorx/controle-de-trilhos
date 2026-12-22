'use client';

import { useActionState } from 'react';
import { TelaEntrada } from '@/components/ui/TelaEntrada';
import { CampoSenha } from '@/components/ui/CampoSenha';
import { loginProducaoAction, type EstadoLoginProducao } from './actions';

const ESTADO_INICIAL: EstadoLoginProducao = {};

export default function LoginProducaoPage() {
  const [estado, formAction, enviando] = useActionState(loginProducaoAction, ESTADO_INICIAL);
  return (
    <TelaEntrada setor="producao" frase="Digite o código da equipe." erro={estado.erro}>
      <form action={formAction} className="login-form">
        <div className="field">
          <label htmlFor="pin">Código de acesso</label>
          <CampoSenha id="pin" name="pin" inputMode="numeric" autoComplete="one-time-code" maxLength={12} required autoFocus className="login-codigo" />
        </div>
        <button type="submit" disabled={enviando} className="btn btn-primary login-entrar">
          {enviando ? 'Entrando...' : 'Entrar'}
        </button>
      </form>
    </TelaEntrada>
  );
}

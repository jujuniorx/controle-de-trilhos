'use client';

import { useState, useTransition } from 'react';
import { alterarAtivoAction, redefinirSenhaAction, salvarAcessosAction } from './actions';
import { SETORES_EXTRAS, limparExtras, type Papel } from '@/lib/domain/acessos';

const TIPOS = [
  { id: 'ADMIN', nome: 'Administrativo' },
  { id: 'PORTARIA', nome: 'Portaria' },
  { id: 'TRILHEIRO', nome: 'Equipe do trilheiro' },
  { id: 'MANUTENCAO', nome: 'Manutenção' },
] as const;

export function AcoesUsuario({ id, nome, ativo, ehVoce, papel, extras }: { id: string; nome: string; ativo: boolean; ehVoce: boolean; papel: Papel; extras: string[] }) {
  const [acessos, setAcessos] = useState(false);
  const [marcados, setMarcados] = useState<string[]>(extras);
  const [tipo, setTipo] = useState<string>(papel);
  const podeTrocarTipo = papel !== 'DONO' && !ehVoce;
  // Setores que o tipo escolhido já dá não aparecem para marcar.
  const opcoes = SETORES_EXTRAS.filter((s) => limparExtras(tipo as Papel, [s.id]).length > 0);
  function salvarAcessos() {
    iniciar(async () => {
      const extrasValidos = limparExtras(tipo as Papel, marcados);
      const r = await salvarAcessosAction(id, extrasValidos, podeTrocarTipo && tipo !== papel ? tipo : undefined);
      if (r.erro) setMsg({ ok: false, texto: r.erro });
      else {
        setMsg({ ok: true, texto: r.sucesso ?? 'Feito.' });
        setAcessos(false);
      }
    });
  }
  const [pendente, iniciar] = useTransition();
  const [redefinindo, setRedefinindo] = useState(false);
  const [senha, setSenha] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);

  function alternar() {
    if (ativo && !window.confirm(`Desativar ${nome}? A pessoa perde o acesso agora.`)) return;
    iniciar(async () => {
      const r = await alterarAtivoAction(id, !ativo);
      setMsg(r.erro ? { ok: false, texto: r.erro } : { ok: true, texto: r.sucesso ?? 'Feito.' });
    });
  }
  function salvarSenha() {
    iniciar(async () => {
      const r = await redefinirSenhaAction(id, senha);
      if (r.erro) setMsg({ ok: false, texto: r.erro });
      else {
        setMsg({ ok: true, texto: r.sucesso ?? 'Feito.' });
        setRedefinindo(false);
        setSenha('');
      }
    });
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap justify-end gap-2">
        {(opcoes.length > 0 || podeTrocarTipo) && (
          <button type="button" className="btn h-10" disabled={pendente} onClick={() => setAcessos((v) => !v)} aria-expanded={acessos}>
            Acessos
          </button>
        )}
        <button type="button" className="btn h-10" disabled={pendente} onClick={() => setRedefinindo((v) => !v)}>
          Redefinir senha
        </button>
        {!ehVoce && (
          <button type="button" className="btn h-10" disabled={pendente} onClick={alternar}>
            {ativo ? 'Desativar' : 'Reativar'}
          </button>
        )}
      </div>
      {acessos && (
        <fieldset className="flex flex-col items-end gap-2 text-left">
          <legend className="sr-only">Tipo de conta e setores extras de {nome}</legend>
          {podeTrocarTipo && (
            <label className="flex items-center gap-2 text-sm">
              Tipo de conta
              <select className="h-10" value={tipo} onChange={(e) => setTipo(e.target.value)}>
                {TIPOS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nome}
                  </option>
                ))}
              </select>
            </label>
          )}
          <p className="text-xs text-ink-muted">O tipo é o setor principal. Os extras são além dele: {nome.split(' ')[0]} também entra em:</p>
          <div className="flex flex-wrap justify-end gap-3">
            {opcoes.map((s) => (
              <label key={s.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-5 w-5"
                  checked={marcados.includes(s.id)}
                  onChange={(e) => setMarcados((m) => (e.target.checked ? [...m, s.id] : m.filter((x) => x !== s.id)))}
                />
                {s.nome}
              </label>
            ))}
          </div>
          <button type="button" className="btn btn-primary h-10" disabled={pendente} onClick={salvarAcessos}>
            Salvar
          </button>
        </fieldset>
      )}
      {redefinindo && (
        <div className="flex flex-wrap justify-end gap-2">
          <input
            aria-label={`Nova senha de ${nome}`}
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            placeholder="Nova senha"
            className="h-10 rounded border px-3"
            autoComplete="off"
          />
          <button type="button" className="btn btn-primary h-10" disabled={pendente || !senha} onClick={salvarSenha}>
            Salvar
          </button>
        </div>
      )}
      {msg && (
        <p role={msg.ok ? 'status' : 'alert'} className={`text-xs ${msg.ok ? 'text-ink-muted' : 'text-bad'}`}>
          {msg.texto}
        </p>
      )}
    </div>
  );
}

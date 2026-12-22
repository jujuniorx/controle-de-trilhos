import { requireAdmin } from '@/lib/services/requireAdmin';
import { listarUsuarios } from '@/lib/services/usuarios';
import { NovoUsuarioForm } from './NovoUsuarioForm';
import { AcoesUsuario } from './AcoesUsuario';
import { Seguranca } from './Seguranca';
import { listarAvisosDeConta } from '@/lib/services/auditoria';
import { contarSessoesAbertas } from '@/lib/services/auth';
import { contarAparelhosDoPatio } from '@/lib/services/patioAcesso';
import { AtualizarBanco } from './AtualizarBanco';
import { esquemaPrecisaAtualizar } from '@/lib/services/esquema';
import { SETORES_EXTRAS, limparExtras } from '@/lib/domain/acessos';

export const dynamic = 'force-dynamic';

function fmtDataHora(d: Date | null): string {
  return d ? d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }) : 'Nunca entrou';
}

export default async function UsuariosPage() {
  const sessao = await requireAdmin();
  const ehDono = sessao.role === 'DONO';
  const [usuarios, bancoPendente, seguranca] = await Promise.all([
    listarUsuarios(),
    esquemaPrecisaAtualizar(),
    ehDono ? Promise.all([contarAparelhosDoPatio(), contarSessoesAbertas(), listarAvisosDeConta()]) : null,
  ]);

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6">
      <div>
        <h1 className="font-condensed text-2xl font-bold uppercase tracking-wide text-ink">Usuários</h1>
        <p className="text-sm text-ink-muted">Quem pode entrar no Administrativo, na Portaria e na Manutenção. Em Acessos, o dono libera mais de um setor para a mesma pessoa.</p>
      </div>

      {ehDono && bancoPendente && <AtualizarBanco />}

      <NovoUsuarioForm />

      <div className="card tbl-cards overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="p-3 text-left">Nome</th>
              <th className="p-3 text-left">Usuário</th>
              <th className="p-3 text-left">Situação</th>
              <th className="p-3 text-left">Último acesso</th>
              {ehDono && <th className="p-3" />}
            </tr>
          </thead>
          <tbody>
            {usuarios.map((u) => (
              <tr key={u.id}>
                <td data-label="Nome" className="p-3 font-semibold">
                  {u.nome} {u.role === 'DONO' && <span className="badge badge-muted ml-1">Dono</span>}
                  {u.role === 'PORTARIA' && <span className="badge badge-muted ml-1">Portaria</span>}
                  {u.role === 'TRILHEIRO' && <span className="badge badge-muted ml-1">Equipe do trilheiro</span>}
                  {u.role === 'MANUTENCAO' && <span className="badge badge-muted ml-1">Manutenção</span>}
                  {limparExtras(u.role, u.setoresExtras).map((x) => (
                    <span key={x} className="badge badge-ok ml-1">+ {SETORES_EXTRAS.find((s) => s.id === x)?.nome}</span>
                  ))}
                </td>
                <td data-label="Usuário" className="p-3 font-mono">{u.username ?? u.email}</td>
                <td data-label="Situação" className="p-3">
                  <span className={`badge ${u.ativo ? 'badge-ok' : 'badge-muted'}`}>{u.ativo ? 'Ativa' : 'Desativada'}</span>
                </td>
                <td data-label="Último acesso" className="p-3">{fmtDataHora(u.ultimoLoginEm)}</td>
                {ehDono && (
                  <td className="p-3 text-right">
                    <AcoesUsuario id={u.id} nome={u.nome} ativo={u.ativo} ehVoce={u.id === sessao.userId} papel={u.role} extras={limparExtras(u.role, u.setoresExtras)} />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {seguranca && (
        <Seguranca
          patio={seguranca[0]}
          pessoas={seguranca[1].pessoas}
          aparelhos={seguranca[1].aparelhos}
          avisos={seguranca[2].map((a) => ({ id: a.id, quando: fmtDataHora(a.criadoEm), acao: a.acao, descricao: a.descricao, quem: a.usuarioNome }))}
        />
      )}
    </main>
  );
}

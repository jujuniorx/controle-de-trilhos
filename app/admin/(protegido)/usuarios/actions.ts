'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { desconectarTodos } from '@/lib/services/auth';
import { desconectarPatio } from '@/lib/services/patioAcesso';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { registrarAuditoria } from '@/lib/services/auditoria';
import { alterarAtivo, criarUsuario, redefinirSenha, salvarAcessosExtras, trocarTipoDeConta } from '@/lib/services/usuarios';
import { ehSetorExtra } from '@/lib/domain/acessos';
import { ErroRegraNegocio } from '@/lib/services/errors';
import { TIPOS_DE_CONTA, novaSenhaSchema, novoUsuarioSchema, type TipoDeConta } from '@/lib/validation/usuario';
import { atualizarEsquema } from '@/lib/services/esquema';

export interface EstadoUsuarios {
  erro?: string;
  sucesso?: string;
}

// Server actions são endpoints públicos: o papel é conferido aqui, não só na tela.
// Criar conta: qualquer admin. Mexer em conta existente (desativar, senha, banco): só o dono.
async function exigirDono() {
  const sessao = await requireAdmin();
  if (sessao.role !== 'DONO') throw new ErroRegraNegocio('Só o dono do sistema pode fazer isso.');
  return sessao;
}

function mensagem(e: unknown): string {
  return e instanceof ErroRegraNegocio ? e.message : 'Não foi possível concluir. Tente de novo.';
}

export async function criarUsuarioAction(_e: EstadoUsuarios, formData: FormData): Promise<EstadoUsuarios> {
  try {
    const ator = await requireAdmin();
    const parsed = novoUsuarioSchema.safeParse({
      nome: String(formData.get('nome') ?? ''),
      username: String(formData.get('username') ?? ''),
      senha: String(formData.get('senha') ?? ''),
      perfil: String(formData.get('perfil') ?? ''),
    });
    if (!parsed.success) return { erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' };
    const criado = await criarUsuario(parsed.data);
    await registrarAuditoria(ator, 'Conta criada', `${criado.nome} (usuário ${parsed.data.username})`);
    revalidatePath('/admin/usuarios');
    return { sucesso: `Conta de ${criado.nome} criada. Passe o usuário e a senha para a pessoa.` };
  } catch (e) {
    return { erro: mensagem(e) };
  }
}

export async function alterarAtivoAction(userId: string, ativo: boolean): Promise<EstadoUsuarios> {
  try {
    const ator = await exigirDono();
    const { nome } = await alterarAtivo(userId, ativo, ator.userId);
    await registrarAuditoria(ator, ativo ? 'Conta reativada' : 'Conta desativada', nome);
    revalidatePath('/admin/usuarios');
    return { sucesso: ativo ? `${nome} foi reativado.` : `${nome} foi desativado.` };
  } catch (e) {
    return { erro: mensagem(e) };
  }
}

export async function redefinirSenhaAction(userId: string, senha: string): Promise<EstadoUsuarios> {
  try {
    const ator = await exigirDono();
    const parsed = novaSenhaSchema.safeParse({ senha });
    if (!parsed.success) return { erro: parsed.error.issues[0]?.message ?? 'Senha inválida.' };
    const { nome } = await redefinirSenha(userId, parsed.data.senha);
    await registrarAuditoria(ator, 'Senha redefinida', nome);
    return { sucesso: `Senha de ${nome} redefinida. Passe a senha nova para a pessoa.` };
  } catch (e) {
    return { erro: mensagem(e) };
  }
}

/** Aplica no banco as alterações que faltarem (seguro repetir). Só o dono. */
export async function atualizarBancoAction(): Promise<EstadoUsuarios> {
  try {
    const ator = await exigirDono();
    await atualizarEsquema();
    await registrarAuditoria(ator, 'Banco de dados atualizado', 'Alterações pendentes aplicadas pela tela de Usuários');
    revalidatePath('/admin/usuarios');
    return { sucesso: 'Banco de dados atualizado! Já pode usar a Portaria e o campo de observação.' };
  } catch (e) {
    console.error('[usuarios] falha ao atualizar o banco', e);
    return { erro: 'Não foi possível atualizar o banco agora. Tente de novo; se repetir, avise o suporte.' };
  }
}

/** Libera mais setores para a conta (o tipo da conta continua o mesmo). Só o dono. */
export async function salvarAcessosAction(userId: string, setores: string[], tipo?: string): Promise<EstadoUsuarios> {
  try {
    const ator = await exigirDono();
    if (!Array.isArray(setores) || setores.length > 10 || !setores.every((s) => typeof s === 'string' && ehSetorExtra(s))) {
      return { erro: 'Acessos inválidos.' };
    }
    if (tipo !== undefined) {
      if (!(TIPOS_DE_CONTA as readonly string[]).includes(tipo)) return { erro: 'Tipo de conta inválido.' };
      if (String(userId) === ator.userId) return { erro: 'Você não pode trocar o tipo da sua própria conta.' };
      const troca = await trocarTipoDeConta(String(userId), tipo as TipoDeConta);
      if (troca) await registrarAuditoria(ator, 'Tipo de conta alterado', `${troca.nome}: ${troca.de} → ${troca.para}`);
    }
    const { nome, resumo } = await salvarAcessosExtras(String(userId), setores);
    await registrarAuditoria(ator, 'Acessos alterados', `${nome}: acessos extras ${resumo}`);
    revalidatePath('/admin/usuarios');
    return { sucesso: `Conta de ${nome} salva.` };
  } catch (e) {
    return { erro: mensagem(e) };
  }
}

/** Segurança: derruba os aparelhos do Pátio (código) ou todas as contas abertas, menos esta. Só o dono. */
export async function desconectarAction(quem: 'patio' | 'contas'): Promise<EstadoUsuarios> {
  try {
    const ator = await exigirDono();
    if (quem !== 'patio' && quem !== 'contas') return { erro: 'Opção inválida.' };
    const n = quem === 'patio' ? await desconectarPatio() : await desconectarTodos((await cookies()).get('sessao_admin')?.value);
    const texto = quem === 'patio' ? `${n} acesso(s) do Pátio encerrado(s)` : `${n} sessão(ões) de contas encerrada(s)`;
    await registrarAuditoria(ator, 'Aparelhos desconectados', texto);
    revalidatePath('/admin/usuarios');
    return { sucesso: `${texto}. Para voltar, é só entrar de novo.` };
  } catch (e) {
    return { erro: mensagem(e) };
  }
}

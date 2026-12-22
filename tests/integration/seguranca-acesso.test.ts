import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { prisma } from '@/lib/db';
import { criarSessao, hashSegredo, trocarSenha, validarSessao } from '@/lib/services/auth';
import { autenticar } from '@/lib/services/loginService';
import { criarAcessoPatio, desconectarPatio, validarAcessoPatio, verificarPinComBloqueio } from '@/lib/services/patioAcesso';
import { cookieProducaoValido, valorCookieProducao } from '@/lib/services/producaoAcesso';
import { limparAcessosVencidos } from '@/lib/services/tentativas';

const EMAIL = 'teste-seguranca@controle-trilhos.local', SENHA = 'Trilho-Certo-2026';
let id = '';
const zerar = () => prisma.loginAttempt.deleteMany({ where: { OR: [{ identificador: { contains: 'teste-seguranca' } }, { identificador: { startsWith: 'PATIO_PIN' } }, { identificador: { startsWith: 'computador@10.0.0' } }, { identificador: { startsWith: 'troca-senha:' } }] } });

describe('segurança do acesso', () => {
  beforeAll(async () => {
    process.env.PATIO_PIN_HASH = await hashSegredo('482917');
    process.env.PRODUCAO_PIN_HASH = await hashSegredo('771203');
    await prisma.user.deleteMany({ where: { email: EMAIL } });
    id = (await prisma.user.create({ data: { nome: 'Teste Segurança', email: EMAIL, senhaHash: await hashSegredo(SENHA), role: 'PORTARIA' } })).id;
  });
  beforeEach(async () => { await zerar(); });
  afterAll(async () => {
    await zerar();
    await prisma.session.deleteMany({ where: { userId: id } });
    await prisma.logAuditoria.deleteMany({ where: { usuarioId: id } });
    await prisma.user.deleteMany({ where: { id } });
    await prisma.$disconnect();
  });

  it('40 senhas ao mesmo tempo: só 5 chegam a ser conferidas', async () => {
    const r = await Promise.all(Array.from({ length: 40 }, (_, i) => autenticar(EMAIL, `errada-${i}`, '10.0.0.1')));
    expect(r.filter((x) => x.erro?.includes('inválidos'))).toHaveLength(5);
    expect(r.filter((x) => x.erro?.includes('bloqueada'))).toHaveLength(35);
    expect((await autenticar(EMAIL, SENHA, '10.0.0.1')).ok).toBe(false); // bloqueado mesmo com a senha certa
    expect((await autenticar(EMAIL, SENHA, '10.0.0.2')).ok).toBe(true); // e a pessoa certa, de outro aparelho, entra
    expect(await prisma.logAuditoria.count({ where: { usuarioId: id, acao: 'Entrada bloqueada' } })).toBe(1);
  });

  it('o mesmo computador testando várias contas também para', async () => {
    const r = await Promise.all(Array.from({ length: 60 }, (_, i) => autenticar(`teste-seguranca-${i}`, 'Senha12345', '10.0.0.3')));
    expect(r.filter((x) => x.erro?.includes('bloqueada')).length).toBe(20);
  });

  it('o código do Pátio aguenta no máximo 60 erros por dia, venham de onde vierem', async () => {
    let conferidos = 0;
    for (let volta = 0; volta < 4; volta++) {
      for (let i = 0; i < 30; i++) if ((await verificarPinComBloqueio('000000', `10.1.${volta}.${i}`)).erro === 'Código inválido.') conferidos++;
      await prisma.loginAttempt.updateMany({ where: { identificador: 'PATIO_PIN' }, data: { bloqueadoAte: new Date(Date.now() - 1000) } }); // passou o bloqueio de 15 min
    }
    expect(conferidos).toBe(60);
  });

  it('trocar a senha derruba os outros aparelhos e mantém este', async () => {
    const [este, outro] = [await criarSessao(id), await criarSessao(id)];
    expect((await trocarSenha(id, 'errada', 'Nova-Senha-2027', este.token)).ok).toBe(false);
    expect(await validarSessao(outro.token)).not.toBeNull();
    expect((await trocarSenha(id, SENHA, 'Nova-Senha-2027', este.token)).ok).toBe(true);
    expect(await validarSessao(este.token)).not.toBeNull();
    expect(await validarSessao(outro.token)).toBeNull();
  });

  it('desconectar o Pátio corta todos os aparelhos', async () => {
    const { token } = await criarAcessoPatio();
    expect(await validarAcessoPatio(token)).toBe(true);
    expect(await desconectarPatio()).toBeGreaterThan(0);
    expect(await validarAcessoPatio(token)).toBe(false);
  });

  it('cookie da Produção: vale pela validade, não aceita validade mexida e cai quando o código muda', async () => {
    const c = valorCookieProducao()!;
    expect(cookieProducaoValido(c)).toBe(true);
    expect(cookieProducaoValido(c, Date.now() + 91 * 86400_000)).toBe(false);
    expect(cookieProducaoValido(`${Number(c.split('.')[0]) + 1000}.${c.split('.')[1]}`)).toBe(false);
    expect(cookieProducaoValido('inventado')).toBe(false);
    const antes = process.env.PRODUCAO_PIN_HASH;
    process.env.PRODUCAO_PIN_HASH = await hashSegredo('111111');
    expect(cookieProducaoValido(c)).toBe(false);
    process.env.PRODUCAO_PIN_HASH = antes;
  });

  it('a faxina apaga sessão vencida há mais de 30 dias e guarda as atuais', async () => {
    const velha = await prisma.session.create({ data: { userId: id, tokenHash: 'velha-teste-seguranca', expiresAt: new Date(Date.now() - 40 * 86400_000) } });
    const nova = await criarSessao(id);
    await limparAcessosVencidos();
    expect(await prisma.session.findUnique({ where: { id: velha.id } })).toBeNull();
    expect(await validarSessao(nova.token)).not.toBeNull();
  });
});

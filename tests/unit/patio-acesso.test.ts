import { describe, it, expect, beforeAll, vi } from 'vitest';
import { hashSegredo } from '@/lib/services/auth';
import { verificarPin } from '@/lib/services/patioAcesso';

describe('acesso do Pátio por PIN', () => {
  beforeAll(async () => {
    process.env.PATIO_PIN_HASH = await hashSegredo('1234');
  });

  it('aceita o PIN correto e rejeita o errado', async () => {
    expect(await verificarPin('1234')).toBe(true);
    expect(await verificarPin('0000')).toBe(false);
  });

  it('aceita o PIN com espaços nas pontas (autofill/teclado numérico podem inserir)', async () => {
    expect(await verificarPin(' 1234')).toBe(true);
    expect(await verificarPin('1234 ')).toBe(true);
    expect(await verificarPin('  1234  ')).toBe(true);
  });

  it('continua rejeitando espaço no meio do PIN (não é a mesma sequência de dígitos)', async () => {
    expect(await verificarPin('12 34')).toBe(false);
  });

  it('registra um aviso nos logs quando PATIO_PIN_HASH não tem formato de hash Argon2id válido, sem nunca logar o valor do hash ou do PIN', async () => {
    const hashOriginal = process.env.PATIO_PIN_HASH;
    const avisos: string[] = [];
    const espiao = vi.spyOn(console, 'error').mockImplementation((msg: unknown) => {
      avisos.push(String(msg));
    });

    // Representa o tipo de corrupção suspeitada nesta investigação: interpolação
    // de shell/template ao configurar a env var removendo o segmento "$v=19$" de
    // um hash que originalmente era bem formado (não precisa ser uma simulação
    // literal de parsing de shell — só precisa ser claramente malformado).
    process.env.PATIO_PIN_HASH = '$argon2id$m=65536,p=4,t=3$saltcorrompidoXYZ$hashcorrompidoABC';

    expect(await verificarPin('1234')).toBe(false);

    expect(avisos.length).toBeGreaterThan(0);
    expect(avisos.some((a) => a.includes('formato esperado'))).toBe(true);
    const textoCompleto = avisos.join('\n');
    expect(textoCompleto).not.toContain('saltcorrompidoXYZ');
    expect(textoCompleto).not.toContain('hashcorrompidoABC');
    expect(textoCompleto).not.toContain('1234');

    espiao.mockRestore();
    process.env.PATIO_PIN_HASH = hashOriginal;
  });

  it('não registra nenhum aviso quando PATIO_PIN_HASH tem formato Argon2id válido', async () => {
    const avisos: string[] = [];
    const espiao = vi.spyOn(console, 'error').mockImplementation((msg: unknown) => {
      avisos.push(String(msg));
    });

    await verificarPin('1234');

    expect(avisos.length).toBe(0);
    espiao.mockRestore();
  });
});

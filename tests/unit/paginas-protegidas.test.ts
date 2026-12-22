import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * O layout não protege a página sozinho: o Next aceita pedidos só do miolo (RSC) sem passar por ele. Então cada página,
 * rota e ação confere o acesso por conta própria. Este teste barra uma tela nova que esqueça disso.
 */
const listar = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? listar(join(dir, e.name)) : [join(dir, e.name)]));
const arquivos = listar(join(process.cwd(), 'app'));
const TRAVA = /await require(Admin|Dono|Portaria|Manutencao|PatioAcesso)\(|podeLancarProducao\(|validarSessao\(|validarAcessoPatio\(|autorizado\(request\)|exigirDono\(/;
// Páginas que rodam no aparelho: não carregam nada do servidor (os dados vêm do próprio celular ou de ações protegidas).
const ehDoAparelho = (s: string) => /^\s*['"]use client['"]/.test(s);

describe('toda tela protegida confere o acesso nela mesma', () => {
  it('páginas', () => {
    const semTrava = arquivos.filter((a) => a.endsWith('page.tsx') && a.includes('(protegido)')).filter((a) => { const s = readFileSync(a, 'utf8'); return !ehDoAparelho(s) && !TRAVA.test(s); });
    expect(semTrava).toEqual([]);
  });
  it('rotas e arquivos de ações', () => {
    const PUBLICOS = ['manifest.webmanifest/route.ts', 'login/actions.ts', 'patio/acesso/actions.ts', 'actions-sair.ts'];
    const semTrava = arquivos.filter((a) => a.endsWith('route.ts') || readFileSync(a, 'utf8').startsWith("'use server'")).filter((a) => !PUBLICOS.some((p) => a.endsWith(p)) && !TRAVA.test(readFileSync(a, 'utf8')));
    expect(semTrava).toEqual([]);
  });
});

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** A página de privacidade tem que listar todo cookie que o sistema grava. Cookie novo sem aparecer lá quebra este teste. */
const listar = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? listar(join(dir, e.name)) : [join(dir, e.name)]));

describe('página de privacidade', () => {
  it('lista todos os cookies gravados pelo sistema', () => {
    const fontes = ['app', 'components', 'lib'].flatMap((d) => listar(join(process.cwd(), d))).filter((a) => /\.tsx?$/.test(a) && !a.includes('bannerRelatorio')).map((a) => readFileSync(a, 'utf8'));
    const tudo = fontes.join('\n');
    const usados = new Set<string>();
    for (const m of tudo.matchAll(/cookies\(\)\)\.set\(\s*(?:'([^']+)'|([A-Z_]+))|document\.cookie = `\$\{([A-Z_]+)\}/g)) {
      const constante = m[2] ?? m[3];
      usados.add(m[1] ?? new RegExp(`const ${constante} = '([^']+)'`).exec(tudo)?.[1] ?? `sem valor: ${constante}`);
    }
    const pagina = readFileSync(join(process.cwd(), 'app/privacidade/page.tsx'), 'utf8');
    const listados = [...pagina.matchAll(/nome: '([^']+)'/g)].map((m) => m[1]);
    expect(listados.sort()).toEqual([...usados].sort());
  });
});

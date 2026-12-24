import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// Roda o prebuild.sh com um "npx" falso, que só deixa um rastro quando é chamado.
function migrou(ambiente: string | undefined): boolean {
  const pasta = mkdtempSync(path.join(tmpdir(), 'prebuild-'));
  const rastro = path.join(pasta, 'chamou');
  writeFileSync(path.join(pasta, 'npx'), `#!/bin/sh\necho "$@" > "${rastro}"\n`);
  chmodSync(path.join(pasta, 'npx'), 0o755);
  const env: NodeJS.ProcessEnv = { ...process.env, PATH: `${pasta}:${process.env.PATH}` };
  if (ambiente) env.VERCEL_ENV = ambiente;
  else delete env.VERCEL_ENV;
  execFileSync('bash', ['prebuild.sh'], { env, stdio: 'pipe' });
  return existsSync(rastro);
}

describe('prebuild.sh', () => {
  it('aplica as migrações na publicação de produção', () => {
    expect(migrou('production')).toBe(true);
  });
  it('não mexe no banco em prévia nem em desenvolvimento', () => {
    expect(migrou('preview')).toBe(false);
    expect(migrou('development')).toBe(false);
    expect(migrou(undefined)).toBe(false);
  });
});

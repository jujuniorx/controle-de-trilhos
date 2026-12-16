// Soma das soldas + cortes digitados no formulário da Produção (campos soldas_HH:MM e cortes_HH:MM).
// Vazio, texto ou negativo vale 0, igual ao que o servidor grava.

export function somaDosCampos(campos: Iterable<[string, string]>): number {
  let total = 0;
  for (const [nome, valor] of campos) {
    if (!/^(soldas|cortes)_\d{2}:\d{2}$/.test(nome)) continue;
    const n = Number(String(valor).trim());
    if (Number.isFinite(n) && n > 0) total += Math.floor(n);
  }
  return total;
}

export function somaHojeDoForm(form: HTMLFormElement): number {
  const campos: [string, string][] = [];
  for (const el of Array.from(form.elements)) {
    const c = el as HTMLInputElement;
    if (c.name) campos.push([c.name, c.value ?? '']);
  }
  return somaDosCampos(campos);
}

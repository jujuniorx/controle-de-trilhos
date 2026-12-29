import { Prisma } from '@prisma/client';

/** A cópia guardada na Lixeira é JSON: datas voltam como texto. Aqui o registro fica pronto para ser recriado. */
export function prepararRegistro(modelo: string, registro: Record<string, unknown>): Record<string, unknown> {
  const campos = Prisma.dmmf.datamodel.models.find((m) => m.name === modelo)?.fields ?? [];
  const saida: Record<string, unknown> = { ...registro };
  // O CPF do motorista saiu do sistema: cópias antigas ainda trazem o campo, que o banco não aceita mais.
  delete saida.motoristaCpf;
  for (const c of campos) {
    const v = saida[c.name];
    if (c.type === 'DateTime' && typeof v === 'string') saida[c.name] = new Date(v);
    if (c.type === 'Json' && v === null) delete saida[c.name];
  }
  return saida;
}

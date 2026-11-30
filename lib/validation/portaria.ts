import { z } from 'zod';
import { PLACA_REGEX } from '@/lib/validation/recebimento';

/** Campo em branco vira "não informado" — na Portaria nada é obrigatório, exceto uma placa para liberar. */
function opcional<T extends z.ZodType>(schema: T) {
  return z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), schema.optional());
}

const placa = opcional(
  z
    .string()
    .trim()
    .transform((v) => v.toUpperCase().replace(/[^A-Z0-9]/g, ''))
    .pipe(z.string().regex(PLACA_REGEX, 'Placa inválida. Ex.: ABC1D23 (Mercosul) ou CMG1234 (padrão antigo).')),
);

const telefone = opcional(
  z
    .string()
    .transform((v) => v.replace(/\D/g, ''))
    .pipe(z.string().regex(/^\d{10,11}$/, 'Telefone inválido. Informe DDD + número.')),
);

/** Aceita "12,3", "12.3", "12, 3" ou "12 3": tira espaços e troca a vírgula decimal. Texto sem número vira NaN e é recusado depois. */
function numeroDigitado(v: string): number {
  const limpo = v.replace(/\s/g, '').replace(',', '.');
  return /^\d+(\.\d+)?$/.test(limpo) ? Number(limpo) : Number.NaN;
}

const capacidade = opcional(
  z
    .union([z.string(), z.number()])
    .transform((v) => (typeof v === 'number' ? v : numeroDigitado(v)))
    .pipe(z.number({ error: 'Informe um número, ex.: 28 ou 12,3.' }).positive('A capacidade precisa ser maior que zero.').max(200, 'Capacidade muito alta (máx. 200 t).')),
);

const comprimento = opcional(
  z
    .union([z.string(), z.number()])
    .transform((v) => (typeof v === 'number' ? v : numeroDigitado(v)))
    .pipe(z.number({ error: 'Informe um número, ex.: 12,3.' }).positive('O comprimento precisa ser maior que zero.').max(60, 'Comprimento muito alto (máx. 60 m).')),
);

const texto = (max: number) => opcional(z.string().trim().max(max, `Máximo de ${max} caracteres.`));

export const dadosPortariaSchema = z.object({
  origem: texto(120),
  destino: texto(120),
  materialPrevisto: texto(120),
  // Recado da Portaria para o Pátio.
  observacao: texto(500),
  // Mesmo padrão do Pátio: maiúsculas ao gravar, senão a mesma empresa vira duas no relatório.
  transportadora: opcional(
    z
      .string()
      .trim()
      .max(120)
      .transform((v) => v.replace(/\s+/g, ' ').toLocaleUpperCase('pt-BR')),
  ),
  motoristaNome: texto(80),
  motoristaTelefone: telefone,
  placaCarreta: placa,
  placaCarreta2: placa,
  placaCavalo: placa,
  capacidadeCarga: capacidade,
  comprimentoCarreta: comprimento,
});

export type DadosPortaria = z.infer<typeof dadosPortariaSchema>;

export const MSG_PRECISA_DE_PLACA = 'Informe ao menos uma placa (cavalo ou carreta) para liberar.';

/** Envio criado pela própria Portaria (carreta que chegou sem o Pátio ter cadastrado): destino obrigatório. */
export const novoEnvioPortariaSchema = dadosPortariaSchema
  .extend({ destino: z.string().trim().min(1, 'Informe o destino.').max(120, 'Máximo de 120 caracteres.') })
  .refine((d) => Boolean(d.placaCavalo || d.placaCarreta || d.placaCarreta2), {
    message: 'Informe ao menos uma placa (cavalo ou carreta).',
    path: ['placaCarreta'],
  });
export type NovoEnvioPortariaInput = z.infer<typeof novoEnvioPortariaSchema>;

/** Telefone digitado com DDD e traço automáticos: (16) 9600-9213 ou (16) 99600-9213 (celular). Só a formatação. */
export function formatarTelefoneDigitado(valor: string): string {
  const d = valor.replace(/\D/g, '').slice(0, 11);
  if (d.length === 0) return '';
  if (d.length <= 2) return `(${d}`;
  const resto = d.slice(2);
  const corte = d.length > 10 ? 5 : 4;
  return resto.length > corte ? `(${d.slice(0, 2)}) ${resto.slice(0, corte)}-${resto.slice(corte)}` : `(${d.slice(0, 2)}) ${resto}`;
}

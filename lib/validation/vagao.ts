import { z } from 'zod';
import { MARCAS, PERFIS, nfOpcional } from '@/lib/validation/recebimento';
import { FORMAS_NOVO } from '@/lib/validation/remetido';
import { CODIGO_VAGAO_RE, formatarCodigoVagao } from '@/lib/domain/checklistVagao';

/** Toda barra nova que chega de vagão tem 24 m. */
export const METROS_BARRA_VAGAO = 24;

const linhaVagaoSchema = z
  .object({
    perfil: z.enum(PERFIS, { message: 'Escolha o perfil.' }),
    marca: z.enum(MARCAS, { message: 'Escolha a marca.' }),
    fabricanteOutro: z.string().trim().max(120).optional(),
    formaNovo: z.enum(FORMAS_NOVO, { message: 'Escolha se é barra lisa ou tala.' }),
    barras: z.number({ message: 'Informe o número de barras.' }).int('Número de barras inteiro.').min(1, 'Pelo menos 1 barra.').max(999),
  })
  .refine((l) => l.marca !== 'OUTROS' || Boolean(l.fabricanteOutro), {
    message: 'Informe o nome do fabricante quando a marca for "Outros".',
    path: ['fabricanteOutro'],
  });

/** Checklist do Pátio na chegada de um vagão de trilho novo (lisas e talas separadas). */
export const chegadaVagaoSchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe a data.'),
  vagao: z
    .string()
    .trim()
    .min(1, 'Informe a identificação do vagão.')
    .max(60)
    .transform((v) => v.replace(/\s+/g, ' ').toLocaleUpperCase('pt-BR')),
  numeroDocumento: nfOpcional,
  responsavelPatio: z.string().trim().min(3, 'Informe quem está preenchendo.'),
  observacao: z.string().trim().max(500).optional(),
  linhas: z.array(linhaVagaoSchema).min(1, 'Adicione ao menos uma linha.'),
});

export type ChegadaVagaoInput = z.infer<typeof chegadaVagaoSchema>;

/** Comprimentos de barra mais comuns na chegada de vagão (os outros são digitados). */
export const COMPRIMENTOS_VAGAO = [20, 21, 22, 23, 24] as const;

/** Origens que aparecem na folha "Checklist de Descarregamento de Trilhos". */
export const ORIGENS_VAGAO = ['ZSO', 'LSE'] as const;

const qtdBarras = z.number({ message: 'Informe o número de barras.' }).int('Número de barras inteiro.').min(0).max(999);

/** Uma linha do vagão no checklist: perfil + marca, com lisas e talas lado a lado (como na folha). */
const linhaChecklistSchema = z
  .object({
    perfil: z.enum(PERFIS, { message: 'Escolha o perfil.' }),
    marca: z.enum(MARCAS, { message: 'Escolha a marca.' }),
    fabricanteOutro: z.string().trim().max(120).optional(),
    lisa: qtdBarras,
    tala: qtdBarras,
    /** Comprimento de cada barra da linha, em metros (nem sempre é 24 m). */
    comprimento: z
      .number({ message: 'Escolha o comprimento da barra.' })
      .min(1, 'Comprimento da barra entre 1 e 30 m.')
      .max(30, 'Comprimento da barra entre 1 e 30 m.')
      .default(METROS_BARRA_VAGAO),
  })
  .refine((l) => l.marca !== 'OUTROS' || Boolean(l.fabricanteOutro), {
    message: 'Informe o nome do fabricante quando a marca for "Outros".',
    path: ['fabricanteOutro'],
  })
  .refine((l) => l.lisa + l.tala >= 1, { message: 'Informe as barras lisas ou as talas da linha.', path: ['lisa'] });

const codigoVagaoSchema = z
  .string()
  .trim()
  .min(1, 'Informe o código do vagão.')
  .transform((v) => formatarCodigoVagao(v))
  .refine((v) => CODIGO_VAGAO_RE.test(v), { message: 'O código do vagão tem 3 letras, 6 números e 1 dígito (ex.: PER-355358-2).' });

/**
 * Uma carga são dois vagões engatados (um abre, o outro fecha): os mesmos trilhos passam pelos
 * dois. Por isso a carga tem os dois códigos e uma única lista de barras.
 */
const cargaChecklistSchema = z.object({
  vagoes: z.array(codigoVagaoSchema).length(2, 'Informe os códigos dos dois vagões da carga.'),
  linhas: z.array(linhaChecklistSchema).min(1, 'Adicione ao menos uma linha de barras na carga.'),
});

/** Checklist do Pátio: uma folha com várias cargas; cada carga tem dois vagões e as linhas de barras. */
export const checklistVagaoSchema = z
  .object({
    data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe a data.'),
    origem: z.enum(ORIGENS_VAGAO, { message: 'Escolha a origem (ZSO ou LSE).' }),
    numeroDocumento: nfOpcional,
    responsavelPatio: z.string().trim().min(3, 'Informe quem está preenchendo.'),
    observacao: z.string().trim().max(500).optional(),
    cargas: z.array(cargaChecklistSchema).min(1, 'Adicione ao menos uma carga.').max(20),
  })
  .superRefine((v, ctx) => {
    // A mesma placa duas vezes na folha quase sempre é erro de digitação.
    const vistas = new Set<string>();
    v.cargas.forEach((c, ci) =>
      c.vagoes.forEach((codigo, vi) => {
        if (vistas.has(codigo)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['cargas', ci, 'vagoes', vi], message: `O vagão ${codigo} aparece duas vezes.` });
        }
        vistas.add(codigo);
      }),
    );
  });

export type ChecklistVagaoInput = z.infer<typeof checklistVagaoSchema>;

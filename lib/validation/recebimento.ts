import { z } from 'zod';
import { validarReemprego } from '@/lib/domain/regras';

export const PLACA_REGEX = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/;

// Aceita o formato real usado pela empresa, com traço (ex.: "087781-1"), além
// de só números (Bloco 2.3).
export const NF_REGEX = /^\d{1,9}(-\d{1,4})?$/;
export const MSG_NF_INVALIDA = 'Informe a nota fiscal (números, pode ter traço — ex.: 087781-1).';

// NF é sempre opcional: campo em branco (inclusive texto vazio) vira "sem NF".
export const nfOpcional = z.preprocess(
  (v) => (typeof v === 'string' ? (v.trim() === '' ? undefined : v.trim()) : v),
  z.string().regex(NF_REGEX, MSG_NF_INVALIDA).optional(),
);

export { PERFIS, PERFIS_ESCOLHA, PERFIS_ESCOLHA_PATIO, pedeUicGb, perfilDoGrupo, rotuloPerfil, opcoesPerfil } from '@/lib/domain/perfil';
import { PERFIS } from '@/lib/domain/perfil';

/**
 * Texto que vai para relatório e Excel: sem espaços sobrando e em MAIÚSCULAS.
 * Sem isso, "Capital cargo" e "Capital Cargo" viram duas empresas na hora de somar.
 */
function textoPadronizado(max: number) {
  return z
    .string()
    .trim()
    .max(max)
    .transform((v) => v.replace(/\s+/g, ' ').toLocaleUpperCase('pt-BR'));
}

export const CLASSIFICACOES_REEMPREGO = ['G1', 'G2', 'G3'] as const;
export const CLASSIFICACOES_SC = ['SC1', 'SC2', 'SC3', 'DIVERSOS', 'JACARE'] as const;
/** O que o Pátio escolhe ao medir sucata no recebimento. "Diversos" só existe no envio (Remetido), nunca no recebimento. */
export const CLASSIFICACOES_SC_MEDIDAS = ['SC1', 'SC2', 'SC3', 'JACARE'] as const;

/** Faixa de comprimento de cada classe, para a tela explicar a regra em vez de só mostrar a sigla. */
export const FAIXA_SC: Record<string, string> = {
  SC1: 'SC1 · 7 m ou mais',
  SC2: 'SC2 · 3 a 6,99 m',
  SC3: 'SC3 · até 2,99 m',
  JACARE: 'Jacaré · 4 medidas somadas',
};

// Lista fechada de marcas (V1.2 §11) — "OUTROS" libera o texto livre em fabricanteOutro.
export const MARCAS = ['NIPPON', 'EVRAZ', 'PANGANG', 'OUTROS'] as const;
export const MARCA_LABEL: Record<Exclude<(typeof MARCAS)[number], 'OUTROS'>, string> = {
  NIPPON: 'Nippon',
  EVRAZ: 'Evraz',
  PANGANG: 'Pangang',
};

// Aceita os dois formatos que convivem na frota real: Mercosul (ABC1D23) e o
// padrão antigo brasileiro (3 letras + 4 dígitos, ex.: CMG1234) — o 5º
// caractere é letra OU dígito.
export const MSG_PLACA_INVALIDA = 'Placa inválida. Ex.: ABC1D23 (Mercosul) ou CMG1234 (padrão antigo).';
const MSG_PELO_MENOS_UMA_PLACA =
  'Informe ao menos uma placa: a do cavalo ou a de uma das carretas (no máximo 2 carretas).';

/** Texto opcional: em branco vira "não informado"; o resto vai em MAIÚSCULAS e sem espaço sobrando. */
function textoOpcional(max: number, msg: string) {
  return z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.string().trim().max(max, msg).transform((v) => v.replace(/\s+/g, ' ').toLocaleUpperCase('pt-BR')).optional(),
  );
}

export const dadosCarregamentoSchema = z
  .object({
    data: z.string().min(1, 'Informe a data de chegada.'),
    // Data em que a carga saiu da origem: obrigatória no recebimento.
    dataCarregamento: z.string().min(1, 'Informe a data de carregamento.'),
    // Recebimento: a NF é obrigatória (o Pátio tem a nota em mãos). Remetido continua opcional.
    numeroDocumento: z.string().trim().min(1, 'Informe a nota fiscal.').regex(NF_REGEX, MSG_NF_INVALIDA),
    origem: z.string().trim().min(1, 'Informe a origem do material.').transform((v) => v.replace(/\s+/g, ' ').toLocaleUpperCase('pt-BR')),
    // Nenhuma placa é individualmente obrigatória — a regra é "pelo menos uma
    // das três" (refine abaixo). Um cavalo pode puxar até 2 carretas; a 2ª é opcional.
    placaCavalo: z.string().regex(PLACA_REGEX, MSG_PLACA_INVALIDA).optional(),
    placaCarreta: z.string().regex(PLACA_REGEX, MSG_PLACA_INVALIDA).optional(),
    placaCarreta2: z.string().regex(PLACA_REGEX, MSG_PLACA_INVALIDA).optional(),
    transportadora: textoPadronizado(120).optional(),
    responsavelPatio: z.string().trim().min(3, 'Informe quem está preenchendo.'),
    observacao: z.string().trim().max(500, 'Observação: no máximo 500 caracteres.').optional(),
    // Do papel da carga da geração: sub, km dos trilhos carregados (como escrito, ex.: 243+900) e a estação confirmada.
    subTrecho: textoOpcional(20, 'Sub: no máximo 20 caracteres.'),
    kmInicial: textoOpcional(20, 'Km: no máximo 20 caracteres.'),
    kmFinal: textoOpcional(20, 'Km: no máximo 20 caracteres.'),
    estacao: textoOpcional(60, 'Estação: no máximo 60 caracteres.'),
  })
  .refine((d) => Boolean(d.placaCavalo) || Boolean(d.placaCarreta) || Boolean(d.placaCarreta2), {
    message: MSG_PELO_MENOS_UMA_PLACA,
    path: ['placaCavalo'],
  })
  .refine((d) => d.dataCarregamento <= d.data, {
    message: 'A data de carregamento não pode ser depois da chegada.',
    path: ['dataCarregamento'],
  });

// Metragem sem limite máximo; normalizada para 2 casas decimais (convenção já usada no protótipo).
const comprimentoSchema = z
  .number()
  .positive('O comprimento precisa ser maior que zero.')
  .transform((v) => Math.round(v * 100) / 100);

const medicaoSchema = z.object({
  clientId: z.string().uuid(),
  modo: z.enum(['INDIVIDUAL', 'QTD_COMPRIMENTO'] as const),
  quantidade: z.number().int('Barras: use um número inteiro.').min(1, 'Barras: informe pelo menos 1.').max(99, 'Barras: no máximo 99 por medida.'),
  comprimento: comprimentoSchema,
  classificacaoSC: z.enum(['SC1', 'SC2', 'SC3', 'DIVERSOS', 'JACARE'] as const).optional(),
});

const grupoNovoSchema = z
  .object({
    clientId: z.string().uuid(),
    perfil: z.enum(PERFIS),
    tipoMaterial: z.literal('NOVO'),
    // Obrigatória só para NOVO (Bloco 1.5) — Reemprego e Sucata não têm marca.
    marca: z.enum(MARCAS, { message: 'Selecione a marca/fabricante.' }),
    fabricanteOutro: textoPadronizado(120).optional(),
    medicoes: z
      .array(medicaoSchema.omit({ classificacaoSC: true }))
      .min(1, 'Adicione ao menos uma medição.'),
  })
  .refine((g) => g.marca !== 'OUTROS' || Boolean(g.fabricanteOutro), {
    message: 'Informe o nome do fabricante quando a marca for "Outros".',
    path: ['fabricanteOutro'],
  })
  .refine((g) => g.marca === 'OUTROS' || !g.fabricanteOutro, {
    message: 'Não informe fabricanteOutro quando a marca já é uma das opções fixas.',
    path: ['fabricanteOutro'],
  });

const grupoReempregoSchema = z.object({
  clientId: z.string().uuid(),
  perfil: z.enum(PERFIS),
  tipoMaterial: z.literal('REEMPREGO'),
  classificacao: z.enum(CLASSIFICACOES_REEMPREGO),
  medicoes: z
    .array(medicaoSchema.omit({ classificacaoSC: true }))
    .min(1, 'Adicione ao menos uma medição.')
    .refine(
      (medicoes) => medicoes.every((m) => validarReemprego(m.comprimento)),
      'Toda medição de reemprego precisa ter comprimento maior que zero.',
    ),
});

const grupoSucataSchema = z.object({
  clientId: z.string().uuid(),
  perfil: z.enum(PERFIS),
  tipoMaterial: z.literal('SUCATA'),
  medicoes: z.array(medicaoSchema.required({ classificacaoSC: true })).min(1, 'Adicione ao menos uma medição.'),
});

export const grupoSchema = z.discriminatedUnion('tipoMaterial', [
  grupoNovoSchema,
  grupoReempregoSchema,
  grupoSucataSchema,
]);

export const recebimentoCaminhaoSchema = z
  .object({
    clientId: z.string().uuid(),
    // Quando o recebimento nasce de uma chegada cadastrada pela Portaria.
    chegadaId: z.string().min(1).max(40).optional(),
    dados: dadosCarregamentoSchema,
    grupos: z.array(grupoSchema).min(1, 'Adicione ao menos um grupo antes de finalizar.'),
  });

export type DadosCarregamentoInput = z.infer<typeof dadosCarregamentoSchema>;
export type MedicaoInput = z.infer<typeof medicaoSchema>;
export type GrupoInput = z.infer<typeof grupoSchema>;
export type RecebimentoCaminhaoInput = z.infer<typeof recebimentoCaminhaoSchema>;

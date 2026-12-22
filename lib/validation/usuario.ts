import { z } from 'zod';

/** Tipos de conta que o dono pode dar (o dono não é um deles). */
export const TIPOS_DE_CONTA = ['ADMIN', 'PORTARIA', 'TRILHEIRO', 'MANUTENCAO'] as const;
export type TipoDeConta = (typeof TIPOS_DE_CONTA)[number];

const senha = z
  .string()
  .min(10, 'A senha precisa ter ao menos 10 caracteres.')
  .max(200, 'A senha é longa demais.')
  .regex(/[A-Za-z]/, 'A senha precisa ter ao menos uma letra.')
  .regex(/[0-9]/, 'A senha precisa ter ao menos um número.');

export const novoUsuarioSchema = z.object({
  nome: z.string().trim().min(2, 'Informe o nome.').max(60, 'Nome muito longo.'),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,30}$/, 'Usuário: 3 a 30 caracteres, só letras minúsculas, números, ponto, hífen ou _.'),
  senha,
  // Quem cria a conta escolhe o setor, sem padrão: Administrativo, Portaria, equipe do trilheiro ou manutenção.
  perfil: z.enum(TIPOS_DE_CONTA, 'Escolha o tipo de conta.'),
});

export const novaSenhaSchema = z.object({ senha });

export type NovoUsuarioInput = z.infer<typeof novoUsuarioSchema>;

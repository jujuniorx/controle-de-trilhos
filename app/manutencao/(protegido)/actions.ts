'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { revogarSessao } from '@/lib/services/auth';
import { podeAtender, podeTudo, requireManutencao } from '@/lib/services/requireManutencao';
import {
  apagarDefeito,
  assumirDefeito,
  registrarServico,
  criarDefeito,
  criarPlano,
  desativarPlano,
  registrarPreventiva,
} from '@/lib/services/manutencaoTrilheiro';
import { CAUSAS, ITENS_LOBSTER, ORIGENS_PECA, PARTES_TRILHEIRO, RESULTADOS, TRILHEIROS_MANUT, UNIDADES, lerMinutos, minutosEntre } from '@/lib/domain/manutencaoTrilheiro';
import { hojeSP } from '@/lib/services/relatorioSetor';

export interface ResultadoManut {
  ok: boolean;
  erro?: string;
  mensagem?: string;
  quando?: number;
}

const atualizar = () => revalidatePath('/manutencao', 'layout');

export async function sairManutencaoAction(): Promise<void> {
  const jar = await cookies();
  const token = jar.get('sessao_admin')?.value;
  if (token) {
    try {
      await revogarSessao(token);
    } catch {
      /* mesmo se falhar, o cookie sai */
    }
  }
  jar.delete('sessao_admin');
  redirect('/manutencao/login');
}

// Foto já reduzida no celular: JPEG em base64, no máximo ~700 KB.
const FOTO_MAX = 950_000;
const fotoSchema = z
  .string()
  .max(FOTO_MAX, 'A foto ficou grande demais. Tente de novo.')
  .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/, 'Foto inválida.');

const defeitoSchema = z.object({
  trilheiro: z.enum(TRILHEIROS_MANUT, 'Escolha o trilheiro.'),
  parte: z.enum(PARTES_TRILHEIRO.map((p) => p.id) as [string, ...string[]], 'Escolha onde está o problema.'),
  item: z.union([z.literal(''), z.enum(ITENS_LOBSTER.map((i) => i.id) as [string, ...string[]])]).optional(),
  gravidade: z.enum(['PAROU', 'RESTRICAO', 'AVISO'], 'Diga como está o trilheiro.'),
  descricao: z.string().trim().min(3, 'Escreva o que aconteceu.').max(1000, 'Texto muito longo.'),
  foto: z.union([z.literal(''), fotoSchema]).optional(),
}).refine((d) => d.parte !== 'LOBSTER' || !!d.item, { message: 'Escolha o que deu na Lobster.' });

export async function relatarDefeitoAction(_prev: ResultadoManut | null, formData: FormData): Promise<ResultadoManut> {
  const ator = await requireManutencao();
  const lido = defeitoSchema.safeParse({
    trilheiro: formData.get('trilheiro'),
    parte: formData.get('parte'),
    item: formData.get('item') ?? '',
    gravidade: formData.get('gravidade'),
    descricao: formData.get('descricao'),
    foto: formData.get('foto') ?? '',
  });
  if (!lido.success) return { ok: false, erro: lido.error.issues[0]?.message ?? 'Confira o que foi preenchido.' };
  const { foto, item, ...d } = lido.data;
  const id = await criarDefeito(
    { ...d, item: item || null, foto: foto ? { mime: 'image/jpeg', dados: foto.slice(foto.indexOf(',') + 1) } : null },
    ator,
  );
  atualizar();
  redirect(`/manutencao/defeito/${id}?novo=1`);
}

const idSchema = z.string().min(1).max(40);

export async function assumirDefeitoAction(formData: FormData): Promise<void> {
  const ator = await requireManutencao();
  if (!podeAtender(ator.role)) return;
  const id = idSchema.safeParse(formData.get('id'));
  if (!id.success) return;
  await assumirDefeito(id.data, ator);
  atualizar();
}

const hora = z.union([z.literal(''), z.string().regex(/^\d{1,2}:\d{2}$/, 'Hora inválida.')]);
const pecaSchema = z.object({
  nome: z.string().trim().min(2, 'Escreva o nome da peça.').max(80, 'Nome de peça muito longo.'),
  quantidade: z.coerce.number('Quantidade inválida.').positive('A quantidade precisa ser maior que zero.').max(10000, 'Quantidade alta demais.'),
  unidade: z.enum(UNIDADES, 'Unidade inválida.'),
  origem: z.enum(ORIGENS_PECA.map((o) => o.id) as [string, ...string[]], 'Diga de onde veio a peça.'),
});
const servicoSchema = z.object({
  id: idSchema,
  resultado: z.enum(RESULTADOS.map((r) => r.id) as [string, ...string[]], 'Diga como ficou.'),
  servico: z.string().trim().min(3, 'Escreva o que foi feito.').max(1000, 'Texto muito longo.'),
  causa: z.union([z.literal(''), z.enum(CAUSAS.map((c) => c.id) as [string, ...string[]])]),
  tempo: z.string().trim().max(20),
  inicio: hora,
  fim: hora,
  pessoas: z.array(z.string().trim().min(2).max(60)).min(1, 'Diga quem fez o serviço.').max(12, 'Pessoas demais.'),
  pecas: z.array(pecaSchema).max(30, 'No máximo 30 peças por registro.'),
  foto: z.union([z.literal(''), fotoSchema]),
  prev: z.enum(['', '1']),
  prevNome: z.string().trim().max(80, 'Nome da preventiva muito longo.'),
  prevDias: z.string().trim().max(4),
});

function lerJson(v: FormDataEntryValue | null): unknown {
  try {
    return JSON.parse(String(v ?? '[]'));
  } catch {
    return null;
  }
}

export async function concluirDefeitoAction(_prev: ResultadoManut | null, formData: FormData): Promise<ResultadoManut> {
  const ator = await requireManutencao();
  if (!podeAtender(ator.role)) return { ok: false, erro: 'Só a manutenção registra serviços.' };
  const texto = (k: string) => String(formData.get(k) ?? '');
  const lido = servicoSchema.safeParse({
    id: texto('id'),
    resultado: texto('resultado'),
    servico: texto('servico'),
    causa: texto('causa'),
    tempo: texto('tempo'),
    inicio: texto('inicio'),
    fim: texto('fim'),
    pessoas: lerJson(formData.get('pessoas')),
    pecas: lerJson(formData.get('pecas')),
    foto: texto('foto'),
    prev: texto('prev'),
    prevNome: texto('prevNome'),
    prevDias: texto('prevDias'),
  });
  if (!lido.success) return { ok: false, erro: lido.error.issues[0]?.message ?? 'Confira o que foi preenchido.' };
  const d = lido.data;
  let minutos = lerMinutos(d.tempo);
  if (minutos !== null && (Number.isNaN(minutos) || minutos > 24 * 60 * 7)) return { ok: false, erro: 'Tempo inválido. Escreva como 2h30, 45 ou 1h.' };
  if (minutos === null) minutos = minutosEntre(d.inicio, d.fim);
  let preventiva: { nome: string; intervaloDias: number } | null = null;
  if (d.prev === '1') {
    const dias = Number(d.prevDias);
    if (d.prevNome.length < 3) return { ok: false, erro: 'Diga o nome da preventiva.' };
    if (!Number.isInteger(dias) || dias < 1 || dias > 365) return { ok: false, erro: 'A preventiva precisa de um intervalo de 1 a 365 dias.' };
    preventiva = { nome: d.prevNome, intervaloDias: dias };
  }
  const r = await registrarServico(
    d.id,
    {
      resultado: d.resultado as 'RESOLVIDO' | 'PARCIAL' | 'AGUARDANDO_PECA',
      servico: d.servico,
      causa: d.causa || null,
      minutos,
      inicio: d.inicio || null,
      fim: d.fim || null,
      pessoas: d.pessoas,
      pecas: d.pecas,
      foto: d.foto ? { mime: 'image/jpeg', dados: d.foto.slice(d.foto.indexOf(',') + 1) } : null,
      preventiva,
    },
    ator,
  );
  if (!r.ok) return { ok: false, erro: r.erro };
  atualizar();
  const msg =
    d.resultado === 'RESOLVIDO'
      ? 'Defeito concluído. A equipe do trilheiro foi avisada.'
      : d.resultado === 'AGUARDANDO_PECA'
        ? 'Registrado. O defeito ficou como aguardando peça.'
        : 'Registrado. O defeito continua em serviço com o que falta.';
  return { ok: true, mensagem: preventiva ? `${msg} A preventiva foi criada.` : msg, quando: Date.now() };
}

export async function apagarDefeitoAction(formData: FormData): Promise<void> {
  const ator = await requireManutencao();
  const id = idSchema.safeParse(formData.get('id'));
  if (!id.success) return;
  const r = await apagarDefeito(id.data, { ...ator, podeTudo: podeTudo(ator.role), ehDono: ator.role === 'DONO' });
  if (!r.ok) return;
  atualizar();
  redirect('/manutencao');
}

const planoSchema = z.object({
  trilheiro: z.enum(TRILHEIROS_MANUT, 'Escolha o trilheiro.'),
  nome: z.string().trim().min(3, 'Diga qual é a preventiva.').max(80, 'Nome muito longo.'),
  modo: z.enum(['DIAS', 'PASSAGEM']),
  dias: z.string().trim().max(4),
});

export async function criarPlanoAction(_prev: ResultadoManut | null, formData: FormData): Promise<ResultadoManut> {
  const ator = await requireManutencao();
  if (!podeAtender(ator.role)) return { ok: false, erro: 'Só a manutenção cadastra preventivas.' };
  const lido = planoSchema.safeParse(Object.fromEntries(['trilheiro', 'nome', 'modo', 'dias'].map((k) => [k, String(formData.get(k) ?? '')])));
  if (!lido.success) return { ok: false, erro: lido.error.issues[0]?.message ?? 'Confira o que foi preenchido.' };
  let intervaloDias: number | null = null;
  if (lido.data.modo === 'DIAS') {
    intervaloDias = Number(lido.data.dias);
    if (!Number.isInteger(intervaloDias) || intervaloDias < 1 || intervaloDias > 730) return { ok: false, erro: 'Diga de quantos em quantos dias (1 a 730).' };
  }
  await criarPlano({ trilheiro: lido.data.trilheiro, nome: lido.data.nome, intervaloDias }, ator);
  atualizar();
  return { ok: true, mensagem: 'Preventiva cadastrada.', quando: Date.now() };
}

export async function desativarPlanoAction(formData: FormData): Promise<void> {
  const ator = await requireManutencao();
  if (!podeAtender(ator.role)) return;
  const id = idSchema.safeParse(formData.get('id'));
  if (!id.success) return;
  await desativarPlano(id.data);
  atualizar();
}

const feitaSchema = z.object({
  planoId: idSchema,
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.'),
  feitoPor: z.string().trim().min(2, 'Diga quem fez.').max(120, 'Texto muito longo.'),
  tempo: z.string().trim().max(20),
  observacao: z.string().trim().max(500, 'Texto muito longo.'),
});

export async function registrarPreventivaAction(_prev: ResultadoManut | null, formData: FormData): Promise<ResultadoManut> {
  const ator = await requireManutencao();
  if (!podeAtender(ator.role)) return { ok: false, erro: 'Só a manutenção registra preventivas.' };
  const lido = feitaSchema.safeParse(Object.fromEntries(['planoId', 'data', 'feitoPor', 'tempo', 'observacao'].map((k) => [k, String(formData.get(k) ?? '')])));
  if (!lido.success) return { ok: false, erro: lido.error.issues[0]?.message ?? 'Confira o que foi preenchido.' };
  if (lido.data.data > hojeSP()) return { ok: false, erro: 'A data não pode ser no futuro.' };
  const minutos = lerMinutos(lido.data.tempo);
  if (minutos !== null && (Number.isNaN(minutos) || minutos > 24 * 60 * 7)) return { ok: false, erro: 'Tempo inválido. Escreva como 2h30, 45 ou 1h.' };
  const r = await registrarPreventiva(
    { planoId: lido.data.planoId, data: lido.data.data, feitoPor: lido.data.feitoPor, minutos, observacao: lido.data.observacao || null },
    ator,
  );
  if (!r.ok) return { ok: false, erro: r.erro };
  atualizar();
  return { ok: true, mensagem: 'Preventiva registrada.', quando: Date.now() };
}

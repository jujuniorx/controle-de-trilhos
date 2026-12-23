'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { revogarSessao } from '@/lib/services/auth';
import { podeAtender, podeTudo, requireManutencao } from '@/lib/services/requireManutencao';
import {
  apagarDefeito,
  devolverDefeito,
  assumirDefeito,
  registrarServico,
  retomarDefeito,
  criarDefeito,
  criarPlano,
  desativarPlano,
  registrarPreventiva,
} from '@/lib/services/manutencaoTrilheiro';
import { criarReserva, enviarChecklist, mexerNaReserva } from '@/lib/services/manutencaoExtras';
import { CAUSAS, ITENS_LOBSTER, ORIGENS_PECA, PARTES_TRILHEIRO, RESULTADOS, TRILHEIROS_MANUT, UNIDADES, lerMinutos, minutosEntre } from '@/lib/domain/manutencaoTrilheiro';
import { hojeSP } from '@/lib/services/relatorioSetor';
import { lerAudioDataUrl } from '@/lib/domain/audioRelato';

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

// Áudio gravado no celular, até 90 s. O iPhone ignora a taxa pedida e grava AAC mais pesado: até ~2 MB (2,8 MB em base64).
// Qualquer formato de áudio do celular (webm, mp4, m4a, aac, ogg, 3gpp...): só o tipo "audio/..." é conferido.
const AUDIO_MAX = 2_800_000;
const audioSchema = z
  .string()
  .max(AUDIO_MAX, 'O áudio ficou grande demais. Grave um mais curto.')
  .refine((v) => lerAudioDataUrl(v) !== null, 'Áudio inválido.');

const relatoSchema = z
  .object({
    clienteId: z.string().regex(/^[A-Za-z0-9-]{8,40}$/, 'Relato inválido.'),
    trilheiro: z.enum(TRILHEIROS_MANUT, 'Escolha o trilheiro.'),
    parte: z.enum(PARTES_TRILHEIRO.map((p) => p.id) as [string, ...string[]], 'Escolha onde está o problema.'),
    item: z.union([z.literal(''), z.enum(ITENS_LOBSTER.map((i) => i.id) as [string, ...string[]])]),
    gravidade: z.enum(['PAROU', 'RESTRICAO', 'AVISO'], 'Informe como está o trilheiro.'),
    descricao: z.string().trim().max(1000, 'Texto muito longo.'),
    foto: z.union([z.literal(''), fotoSchema]),
    audio: z.union([z.literal(''), audioSchema]),
    segundos: z.number().int().min(0).max(120),
  })
  .refine((d) => d.parte !== 'LOBSTER' || !!d.item, { message: 'Escolha o problema da Lobster.' })
  .refine((d) => d.descricao.length >= 3 || !!d.audio, { message: 'Escreva o que aconteceu ou grave um áudio.' });

export type DadosRelato = z.input<typeof relatoSchema>;
export type ResultadoRelato = { ok: true; id: string } | { ok: false; erro: string };

/**
 * Envia um relato. É chamado pela tela na hora, ou depois, pelo celular, quando o relato ficou guardado
 * sem sinal. O clienteId impede que o mesmo relato vire dois.
 */
export async function enviarRelatoAction(dados: DadosRelato): Promise<ResultadoRelato> {
  const ator = await requireManutencao();
  // Áudio com problema não derruba o relato: se o texto basta, o relato entra sem o áudio e avisa no texto.
  let avisoAudio = '';
  if (typeof dados?.audio === 'string' && dados.audio && !audioSchema.safeParse(dados.audio).success) {
    console.warn('[manutencao] áudio do relato recusado', { tamanho: dados.audio.length, inicio: dados.audio.slice(0, 40) });
    if (String(dados.descricao ?? '').trim().length >= 3) {
      avisoAudio = ' Obs.: o áudio gravado não pôde ser enviado.';
      dados = { ...dados, audio: '', segundos: 0 };
    }
  }
  const lido = relatoSchema.safeParse(dados);
  if (!lido.success) {
    console.warn('[manutencao] relato recusado', lido.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
    return { ok: false, erro: lido.error.issues[0]?.message ?? 'Confira o que foi preenchido.' };
  }
  const d = { ...lido.data, descricao: lido.data.descricao + avisoAudio };
  const corpo = (dataUrl: string) => dataUrl.slice(dataUrl.indexOf(',') + 1);
  const audioLido = d.audio ? lerAudioDataUrl(d.audio) : null;
  const mimeAudio = audioLido?.mime ?? '';
  const id = await criarDefeito(
    {
      trilheiro: d.trilheiro,
      parte: d.parte,
      item: d.item || null,
      gravidade: d.gravidade,
      descricao: d.descricao.length >= 3 ? d.descricao : 'Relato em áudio.',
      foto: d.foto ? { mime: 'image/jpeg', dados: corpo(d.foto) } : null,
      audio: d.audio ? { mime: mimeAudio, dados: corpo(d.audio), segundos: Math.max(1, d.segundos) } : null,
      clienteId: d.clienteId,
    },
    ator,
  );
  atualizar();
  return { ok: true, id };
}

const idSchema = z.string().min(1).max(40);

export async function assumirDefeitoAction(formData: FormData): Promise<void> {
  const ator = await requireManutencao();
  if (!podeAtender(ator.role)) return;
  const id = idSchema.safeParse(formData.get('id'));
  if (!id.success) return;
  const r = await assumirDefeito(id.data, ator);
  atualizar();
  // Da fila, "Assumir serviço" já abre o defeito para quem pegou.
  if (r.ok && formData.get('abrir') === '1') redirect(`/manutencao/defeito/${id.data}`);
}

/** "Devolver para a fila": devolve o defeito para a fila e volta para o trabalho. */
export async function devolverDefeitoAction(formData: FormData): Promise<void> {
  const ator = await requireManutencao();
  if (!podeAtender(ator.role)) return;
  const id = idSchema.safeParse(formData.get('id'));
  if (!id.success) return;
  const r = await devolverDefeito(id.data, { ...ator, podeTudo: podeTudo(ator.role) });
  atualizar();
  if (r.ok) redirect('/manutencao');
}

const hora = z.union([z.literal(''), z.string().regex(/^\d{1,2}:\d{2}$/, 'Hora inválida.')]);
const pecaSchema = z.object({
  nome: z.string().trim().min(2, 'Escreva o nome da peça.').max(80, 'Nome de peça muito longo.'),
  quantidade: z.coerce.number('Quantidade inválida.').positive('A quantidade precisa ser maior que zero.').max(10000, 'Quantidade alta demais.'),
  unidade: z.enum(UNIDADES, 'Unidade inválida.'),
  origem: z.enum(ORIGENS_PECA.map((o) => o.id) as [string, ...string[]], 'Informe a origem da peça.'),
});
const servicoSchema = z.object({
  id: idSchema,
  resultado: z.enum(RESULTADOS.map((r) => r.id) as [string, ...string[]], 'Informe a situação.'),
  servico: z.string().trim().max(1000, 'Texto muito longo.'),
  audio: z.union([z.literal(''), audioSchema]),
  segundos: z.coerce.number().int().min(0).max(600),
  causa: z.union([z.literal(''), z.enum(CAUSAS.map((c) => c.id) as [string, ...string[]])]),
  tempo: z.string().trim().max(20),
  inicio: hora,
  fim: hora,
  pessoas: z.array(z.string().trim().min(2).max(60)).min(1, 'Informe quem fez o serviço.').max(12, 'Limite de pessoas atingido.'),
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
    audio: texto('audio'),
    segundos: texto('segundos') || '0',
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
  if (d.servico.length < 3 && !d.audio) return { ok: false, erro: 'Informe o que foi feito: escreva, escolha uma opção ou grave um áudio.' };
  let minutos = lerMinutos(d.tempo);
  if (minutos !== null && (Number.isNaN(minutos) || minutos > 24 * 60 * 7)) return { ok: false, erro: 'Tempo inválido. Escreva como 2h30, 45 ou 1h.' };
  if (minutos === null) minutos = minutosEntre(d.inicio, d.fim);
  let preventiva: { nome: string; intervaloDias: number } | null = null;
  if (d.prev === '1') {
    const dias = Number(d.prevDias);
    if (d.prevNome.length < 3) return { ok: false, erro: 'Informe o nome da preventiva.' };
    if (!Number.isInteger(dias) || dias < 1 || dias > 365) return { ok: false, erro: 'A preventiva precisa de um intervalo de 1 a 365 dias.' };
    preventiva = { nome: d.prevNome, intervaloDias: dias };
  }
  const r = await registrarServico(
    d.id,
    {
      resultado: d.resultado as 'RESOLVIDO' | 'PARCIAL' | 'AGUARDANDO_PECA',
      servico: d.servico.length >= 3 ? d.servico : 'Descrito em áudio.',
      causa: d.causa || null,
      minutos,
      inicio: d.inicio || null,
      fim: d.fim || null,
      pessoas: d.pessoas,
      pecas: d.pecas,
      foto: d.foto ? { mime: 'image/jpeg', dados: d.foto.slice(d.foto.indexOf(',') + 1) } : null,
      audio: lerAudioDataUrl(d.audio) ? { mime: lerAudioDataUrl(d.audio)!.mime, dados: lerAudioDataUrl(d.audio)!.base64, segundos: Math.max(1, d.segundos) } : null,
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
        ? 'Salvo. O defeito está aguardando peça.'
        : 'Salvo. O defeito continua aberto com o que falta.';
  return { ok: true, mensagem: preventiva ? `${msg} A preventiva foi criada.` : msg, quando: Date.now() };
}

/** A peça chegou: o defeito volta para "em serviço" e quem arruma continua de onde parou. */
export async function pecaChegouAction(formData: FormData): Promise<void> {
  const ator = await requireManutencao();
  if (!podeAtender(ator.role)) return;
  const id = idSchema.safeParse(formData.get('id'));
  if (!id.success) return;
  await retomarDefeito(id.data, ator);
  atualizar();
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
  nome: z.string().trim().min(3, 'Informe qual é a preventiva.').max(80, 'Nome muito longo.'),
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
    if (!Number.isInteger(intervaloDias) || intervaloDias < 1 || intervaloDias > 730) return { ok: false, erro: 'Informe o intervalo, de 1 a 730 dias.' };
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
  await desativarPlano(id.data, ator.nome);
  atualizar();
}

const feitaSchema = z.object({
  planoId: idSchema,
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.'),
  feitoPor: z.string().trim().min(2, 'Informe quem fez.').max(120, 'Texto muito longo.'),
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

// ---------- Peças reserva ----------

const qtdSchema = z.coerce.number('Use só números.').min(0, 'Não pode ser negativo.').max(100000, 'Número alto demais.');
const reservaSchema = z.object({
  nome: z.string().trim().min(2, 'Escreva o nome da peça.').max(80, 'Nome muito longo.'),
  unidade: z.enum(UNIDADES, 'Escolha a unidade.'),
  minimo: qtdSchema,
  saldo: qtdSchema,
});

const numero = (v: FormDataEntryValue | null) => String(v ?? '').trim().replace(',', '.');

export async function criarReservaAction(_prev: ResultadoManut | null, formData: FormData): Promise<ResultadoManut> {
  const ator = await requireManutencao();
  if (!podeAtender(ator.role)) return { ok: false, erro: 'Só a manutenção altera as peças reserva.' };
  const lido = reservaSchema.safeParse({ nome: String(formData.get('nome') ?? ''), unidade: String(formData.get('unidade') ?? ''), minimo: numero(formData.get('minimo')), saldo: numero(formData.get('saldo')) });
  if (!lido.success) return { ok: false, erro: lido.error.issues[0]?.message ?? 'Confira o que foi preenchido.' };
  const r = await criarReserva(lido.data, ator);
  if (!r.ok) return { ok: false, erro: r.erro };
  revalidatePath('/manutencao/reservas');
  revalidatePath('/manutencao');
  return { ok: true, mensagem: `${lido.data.nome} foi incluída na lista.`, quando: Date.now() };
}

const mexerSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('ENTRADA'), id: idSchema, valor: qtdSchema.refine((n) => n > 0, 'A entrada precisa ser maior que zero.') }),
  z.object({ tipo: z.literal('AJUSTE'), id: idSchema, valor: qtdSchema }),
  z.object({ tipo: z.literal('MINIMO'), id: idSchema, valor: qtdSchema }),
  z.object({ tipo: z.literal('TIRAR'), id: idSchema, valor: z.any() }),
]);

export async function mexerReservaAction(_prev: ResultadoManut | null, formData: FormData): Promise<ResultadoManut> {
  const ator = await requireManutencao();
  if (!podeAtender(ator.role)) return { ok: false, erro: 'Só a manutenção altera as peças reserva.' };
  const lido = mexerSchema.safeParse({ tipo: String(formData.get('tipo') ?? ''), id: String(formData.get('id') ?? ''), valor: numero(formData.get('valor')) });
  if (!lido.success) return { ok: false, erro: lido.error.issues[0]?.message ?? 'Confira o número.' };
  const d = lido.data;
  const r = await mexerNaReserva(
    d.id,
    d.tipo === 'ENTRADA' ? { tipo: 'ENTRADA', quantidade: d.valor } : d.tipo === 'AJUSTE' ? { tipo: 'AJUSTE', saldo: d.valor } : d.tipo === 'MINIMO' ? { tipo: 'MINIMO', minimo: d.valor } : { tipo: 'TIRAR' },
    ator,
  );
  if (!r.ok) return { ok: false, erro: r.erro };
  revalidatePath('/manutencao/reservas');
  revalidatePath('/manutencao');
  return { ok: true, mensagem: d.tipo === 'TIRAR' ? 'Peça removida da lista.' : 'Salvo.', quando: Date.now() };
}

// ---------- Checklist da descarga ----------

const curto = (max: number) => z.string().trim().max(max, 'Texto muito longo.');
const checklistSchema = z.object({
  checklistId: z.string().min(1).max(40),
  clienteId: z.string().regex(/^[A-Za-z0-9-]{8,40}$/, 'Checklist inválido.'),
  trilheiro: z.enum(TRILHEIROS_MANUT, 'Escolha o trilheiro.'),
  camada: curto(40),
  operadorLobster: curto(60),
  operadorRumo: curto(60),
  observacoes: curto(1500),
  respostas: z
    .array(z.object({ perguntaId: z.string().min(1).max(40), valor: curto(300), detalhe: curto(500), avisar: z.boolean() }))
    .max(60, 'Respostas demais.'),
});
export type DadosChecklist = z.input<typeof checklistSchema>;

export async function enviarChecklistAction(dados: DadosChecklist): Promise<{ ok: true; id: string; defeitos: number } | { ok: false; erro: string }> {
  const ator = await requireManutencao();
  const lido = checklistSchema.safeParse(dados);
  if (!lido.success) return { ok: false, erro: lido.error.issues[0]?.message ?? 'Confira o que foi preenchido.' };
  const d = lido.data;
  const r = await enviarChecklist(
    {
      checklistId: d.checklistId,
      clienteId: d.clienteId,
      trilheiro: d.trilheiro,
      camada: d.camada || null,
      operadorLobster: d.operadorLobster || null,
      operadorRumo: d.operadorRumo || null,
      observacoes: d.observacoes || null,
      respostas: d.respostas.map((x) => ({ perguntaId: x.perguntaId, valor: x.valor, detalhe: x.detalhe || null, avisar: x.avisar })),
    },
    ator,
  );
  if (r.ok) atualizar();
  return r;
}

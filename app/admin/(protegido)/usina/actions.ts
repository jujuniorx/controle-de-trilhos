'use server';

import { apagarTrilhoInfra, lancarTrilhoInfra } from '@/lib/services/trilhoInfra';
import { erroInfra } from '@/lib/domain/trilhoInfra';
import { ehMotivoTrilheiro } from '@/lib/domain/motivosTrilheiro';

import { CARGAS_GIRO, TRILHEIROS_GIRO, salvarCargaGiro, type TrilheiroGiroCod } from '@/lib/services/relatorioTrilheiros';

import { revalidatePath } from 'next/cache';
import { parametros } from '@/lib/services/configuracao';
import { salvarCausaEstaleiro } from '@/lib/services/relatorioEstaleiro';
import { ehCausaEstaleiro } from '@/lib/domain/estaleiroCausas';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { salvarEstaleiroDia, estaleiroDiasDaSemana, composicoesDaSemana, caminhoesDaSemana, geracaoDaSemana, salvarGeracaoDia, salvarEstoqueTlsMalhas, salvarBarrasCurtasMalhas, salvarManutencaoSemana, TIPOS_TLS, MALHAS_TLS, type TipoTlsValor, type MalhaTlsValor } from '@/lib/services/usina';
import { ajustarCiclo, acumularDescargas, localDoTrilheiro } from '@/lib/domain/cicloTrilheiro';
import { avisarPreventivasNaChegada } from '@/lib/services/manutencaoTrilheiro';
import { salvarComposicao, salvarComposicoesDias, salvarCaminhao, salvarTrilheiroDoDia, trilheirosDaSemana, descargasAntesDaSemana, lancarDescargaDoDia, BARRAS_POR_TRILHEIRO, salvarTrilheirosDias, salvarManutencaoTrilheiro, apagarGiroTrilheiro, apagarManutencaoTrilheiro, zerarTrilheiro, LIDERES, COMPOSICOES, CAMINHOES_ATIVOS, salvarNomeEquipe, TRILHEIROS, type LiderValor, type CarretaGeracaoValor } from '@/lib/services/usina';
import { PERFIS } from '@/lib/validation/recebimento';
import { ehIsoValido } from '@/lib/usina/periodo';
import { salvarObservacaoSetor } from '@/lib/services/observacaoSetor';
import { ensinar } from '@/lib/services/aprendizado';
import { somarDias } from '@/lib/usina/diasUteis';
import { hojeSaoPaulo } from '@/lib/domain/curvaAno';

export interface ResultadoUsina {
  ok: boolean;
  erro?: string;
}

/** Número inteiro não negativo, ou null quando o campo ficou em branco. */
function inteiro(v: FormDataEntryValue | null): number | null | 'invalido' {
  const s = String(v ?? '').trim();
  if (s === '') return null;
  if (!/^\d{1,6}$/.test(s)) return 'invalido';
  return Number(s);
}

/** Observação do dia por setor (segunda a domingo), enviada junto com o formulário do próprio setor. */
async function salvarObservacoesDoSetor(formData: FormData, semana: string, setor: string) {
  for (let i = 0; i < 7; i++) {
    const d = somarDias(semana, i);
    // Só mexe na observação do dia quando o campo veio no formulário: setor sem esse bloco não apaga o que já existe.
    if (!formData.has(`obsdia_${setor}_${d}`)) continue;
    await salvarObservacaoSetor(d, setor, texto(formData.get(`obsdia_${setor}_${d}`), 500));
  }
}

function dataDoForm(v: FormDataEntryValue | null): string | null {
  const s = String(v ?? '');
  return ehIsoValido(s) ? s : null;
}

function atualizar() {
  revalidatePath('/admin/usina');
}

export async function salvarEstaleiroAction(_: ResultadoUsina | undefined, formData: FormData): Promise<ResultadoUsina> {
  await requireAdmin();
  const data = dataDoForm(formData.get('data'));
  if (!data) return { ok: false, erro: 'Data inválida.' };
  const soldas = inteiro(formData.get('soldas'));
  const cortes = inteiro(formData.get('cortes'));
  if (soldas === 'invalido' || cortes === 'invalido') return { ok: false, erro: 'Use só números inteiros em soldas e cortes.' };
  await salvarEstaleiroDia(data, soldas, cortes);
  atualizar();
  return { ok: true };
}

export async function salvarEstoqueTlsAction(_: ResultadoUsina | undefined, formData: FormData): Promise<ResultadoUsina> {
  await requireAdmin();
  const data = dataDoForm(formData.get('data'));
  if (!data) return { ok: false, erro: 'Data inválida.' };
  const valores: Partial<Record<TipoTlsValor, Partial<Record<MalhaTlsValor, number | null>>>> = {};
  for (const tipo of TIPOS_TLS) {
    const linha: Partial<Record<MalhaTlsValor, number | null>> = {};
    for (const m of MALHAS_TLS) {
      const q = inteiro(formData.get(`malha_${tipo}_${m}`));
      if (q === 'invalido') return { ok: false, erro: 'Use só números inteiros no estoque de TLS.' };
      linha[m] = q;
    }
    valores[tipo] = linha;
  }
  await salvarEstoqueTlsMalhas(data, valores);
  const curtas: Partial<Record<TipoTlsValor, Partial<Record<MalhaTlsValor, number | null>>>> = {};
  for (const tipo of TIPOS_TLS) {
    const linha: Partial<Record<MalhaTlsValor, number | null>> = {};
    for (const m of MALHAS_TLS) {
      const q = inteiro(formData.get(`curta_${tipo}_${m}`));
      if (q === 'invalido') return { ok: false, erro: 'Use só números inteiros nas barras curtas.' };
      linha[m] = q;
    }
    curtas[tipo] = linha;
  }
  await salvarBarrasCurtasMalhas(data, curtas);
  atualizar();
  return { ok: true };
}

export async function salvarManutencaoAction(_: ResultadoUsina | undefined, formData: FormData): Promise<ResultadoUsina> {
  await requireAdmin();
  const semana = dataDoForm(formData.get('semana'));
  const dia = dataDoForm(formData.get('diaManutencao'));
  if (!semana || !dia) return { ok: false, erro: 'Informe a semana e o dia da manutenção.' };
  await salvarManutencaoSemana(semana, dia);
  atualizar();
  return { ok: true };
}

// ─── Demais setores ──────────────────────────────────────────────────────────

/** Número com vírgula ou ponto (ex.: 15,5), ou null quando em branco. */
function decimal(v: FormDataEntryValue | null): number | null | 'invalido' {
  const s = String(v ?? '').trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : 'invalido';
}

function texto(v: FormDataEntryValue | null, max = 300): string | null {
  const s = String(v ?? '').trim().slice(0, max);
  return s === '' ? null : s;
}

const erroNumero = { ok: false, erro: 'Use só números, com vírgula nos decimais.' };

export async function salvarComposicaoAction(_: ResultadoUsina | undefined, formData: FormData): Promise<ResultadoUsina> {
  await requireAdmin();
  const data = dataDoForm(formData.get('data'));
  const ativo = String(formData.get('ativo') ?? '') as (typeof COMPOSICOES)[number];
  if (!data) return { ok: false, erro: 'Data inválida.' };
  if (!COMPOSICOES.includes(ativo)) return { ok: false, erro: 'Composição inválida.' };
  const barras = inteiro(formData.get('barras'));
  const jacares = inteiro(formData.get('jacares'));
  if (barras === 'invalido' || jacares === 'invalido') return { ok: false, erro: 'Use só números inteiros.' };
  await salvarComposicao(data, ativo, barras, jacares, texto(formData.get('observacao')));
  revalidatePath('/admin/informativo');
  atualizar();
  return { ok: true };
}

export async function salvarCaminhaoAction(_: ResultadoUsina | undefined, formData: FormData): Promise<ResultadoUsina> {
  await requireAdmin();
  const data = dataDoForm(formData.get('data'));
  const caminhao = String(formData.get('caminhao') ?? '') as (typeof CAMINHOES_ATIVOS)[number];
  if (!data) return { ok: false, erro: 'Data inválida.' };
  if (!CAMINHOES_ATIVOS.includes(caminhao)) return { ok: false, erro: 'Caminhão inválido.' };
  const producaoDiaria = inteiro(formData.get('producaoDiaria'));
  const perdaDiaria = inteiro(formData.get('perdaDiaria'));
  if (producaoDiaria === 'invalido' || perdaDiaria === 'invalido') return { ok: false, erro: 'Use só números inteiros.' };
  await salvarCaminhao(data, caminhao, {
    local: texto(formData.get('local'), 120),
    producaoDiaria,
    inicioMacro1: texto(formData.get('inicioMacro1'), 20),
    terminoMacro9: texto(formData.get('terminoMacro9'), 20),
    perdaDiaria,
  });
  atualizar();
  return { ok: true };
}

export async function salvarManutencaoTrilheiroAction(_: ResultadoUsina | undefined, formData: FormData): Promise<ResultadoUsina> {
  await requireAdmin();
  const data = dataDoForm(formData.get('data'));
  const trilheiro = String(formData.get('trilheiro') ?? '') as (typeof TRILHEIROS)[number];
  if (!data) return { ok: false, erro: 'Data inválida.' };
  if (!TRILHEIROS.includes(trilheiro)) return { ok: false, erro: 'Trilheiro inválido.' };
  await salvarManutencaoTrilheiro({
    data,
    trilheiro,
    local: texto(formData.get('local'), 120),
    tipo: texto(formData.get('tipo'), 80),
    detalhamento: texto(formData.get('detalhamento'), 2000),
  });
  atualizar();
  return { ok: true };
}

export async function apagarGiroAction(formData: FormData): Promise<void> {
  const sessao = await requireAdmin();
  const id = String(formData.get('id') ?? '');
  if (id) await apagarGiroTrilheiro(id, sessao.nome);
  atualizar();
}

/** Barras por perfil de um giro (TR68/TR60, novo/reemprego). Entra no relatório dos trilheiros. */
export async function salvarCargaGiroAction(_: ResultadoUsina | undefined, formData: FormData): Promise<ResultadoUsina> {
  await requireAdmin();
  const trilheiro = String(formData.get('trilheiro') ?? '') as TrilheiroGiroCod;
  const boEm = String(formData.get('boEm') ?? '');
  if (!TRILHEIROS_GIRO.includes(trilheiro) || !ehIsoValido(boEm)) return { ok: false, erro: 'Giro inválido. Recarregue a página.' };
  const quantidades: Record<string, number> = {};
  for (const c of CARGAS_GIRO) {
    const bruto = String(formData.get(c.campo) ?? '').trim();
    const n = bruto === '' ? 0 : Number(bruto);
    if (!Number.isInteger(n) || n < 0 || n > 100) return { ok: false, erro: `${c.rotulo}: use um número inteiro de 0 a 100.` };
    quantidades[c.campo] = n;
  }
  await salvarCargaGiro(trilheiro, boEm, quantidades);
  atualizar();
  return { ok: true };
}

export async function apagarManutencaoTrilheiroAction(formData: FormData): Promise<void> {
  const sessao = await requireAdmin();
  const id = String(formData.get('id') ?? '');
  if (id) await apagarManutencaoTrilheiro(id, sessao.nome);
  atualizar();
}

export async function zerarTrilheiroAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const trilheiro = String(formData.get('trilheiro') ?? '') as (typeof TRILHEIROS)[number];
  if (!TRILHEIROS.includes(trilheiro)) return;
  await zerarTrilheiro(trilheiro);
  atualizar();
}

/** Grava a observação de cada setor, dia a dia, da semana inteira (segunda a domingo). */
/** Lança soldas e cortes da semana inteira (segunda a domingo) em uma só vez. */
export async function salvarEstaleiroSemanaAction(_: ResultadoUsina | undefined, formData: FormData): Promise<ResultadoUsina> {
  await requireAdmin();
  const semana = dataDoForm(formData.get('semana'));
  if (!semana) return { ok: false, erro: 'Semana inválida.' };
  const dias = await estaleiroDiasDaSemana(semana);
  for (const d of dias) {
    const soldas = inteiro(formData.get(`soldas_${d.data}`));
    const cortes = inteiro(formData.get(`cortes_${d.data}`));
    if (soldas === 'invalido' || cortes === 'invalido') return { ok: false, erro: 'Use só números inteiros em soldas e cortes.' };
    await salvarEstaleiroDia(d.data, soldas, cortes);
  }
  await salvarObservacoesDoSetor(formData, semana, 'estaleiro');
  atualizar();
  return { ok: true };
}

/** Lança barras e jacarés da serra (W61 e W62) da semana inteira. */
export async function salvarSerraSemanaAction(_: ResultadoUsina | undefined, formData: FormData): Promise<ResultadoUsina> {
  await requireAdmin();
  const semana = dataDoForm(formData.get('semana'));
  if (!semana) return { ok: false, erro: 'Semana inválida.' };
  const dias = await composicoesDaSemana(semana);
  const lista: { data: string; ativo: (typeof COMPOSICOES)[number]; barras: number | null; jacares: number | null; observacao: string | null }[] = [];
  for (const d of dias) {
    for (const ativo of COMPOSICOES) {
      const barras = inteiro(formData.get(`barras_${ativo}_${d.data}`));
      const jacares = inteiro(formData.get(`jacares_${ativo}_${d.data}`));
      if (barras === 'invalido' || jacares === 'invalido') return { ok: false, erro: 'Use só números inteiros na serra.' };
      const observacao = texto(formData.get(`obs_${ativo}_${d.data}`), 500);
      lista.push({ data: d.data, ativo, barras, jacares, observacao });
    }
  }
  // Tudo numa transação só: gravar dia a dia estourava o tempo do servidor quando o banco estava lento.
  await salvarComposicoesDias(lista);
  await salvarObservacoesDoSetor(formData, semana, 'serra');
  atualizar();
  return { ok: true };
}

/** Lança produção e perda dos caminhões da semana inteira. */
export async function salvarCaminhoesSemanaAction(_: ResultadoUsina | undefined, formData: FormData): Promise<ResultadoUsina> {
  await requireAdmin();
  const semana = dataDoForm(formData.get('semana'));
  if (!semana) return { ok: false, erro: 'Semana inválida.' };
  const dias = await caminhoesDaSemana(semana);
  for (const d of dias) {
    for (const c of CAMINHOES_ATIVOS) {
      // Caminhão desligado em Configurações não aparece na tela: sem os campos, o que já está gravado fica como está.
      if (!formData.has(`producao_${c}_${d.data}`)) continue;
      const producaoDiaria = inteiro(formData.get(`producao_${c}_${d.data}`));
      const perdaDiaria = inteiro(formData.get(`perda_${c}_${d.data}`));
      if (producaoDiaria === 'invalido' || perdaDiaria === 'invalido') return { ok: false, erro: 'Use só números inteiros no caminhão.' };
      await salvarCaminhao(d.data, c, {
        local: texto(formData.get(`local_${c}_${d.data}`), 120),
        sub: texto(formData.get(`sub_${c}_${d.data}`), 20),
        producaoDiaria,
        perdaDiaria,
        inicioMacro1: texto(formData.get(`inicio_${c}_${d.data}`), 10),
        terminoMacro9: texto(formData.get(`termino_${c}_${d.data}`), 10),
        observacao: texto(formData.get(`obs_${c}_${d.data}`), 500),
      });
    }
  }
  await salvarObservacoesDoSetor(formData, semana, 'caminhao');
  atualizar();
  return { ok: true };
}

/** Painel dos trilheiros: lança as barras descarregadas num dia e soma ao giro. */
export async function lancarDescargaAction(_: ResultadoUsina | undefined, formData: FormData): Promise<ResultadoUsina> {
  await requireAdmin();
  const data = dataDoForm(formData.get('data'));
  const trilheiro = String(formData.get('trilheiro') ?? '') as (typeof TRILHEIROS)[number];
  if (!data) return { ok: false, erro: 'Data inválida.' };
  if (!TRILHEIROS.includes(trilheiro)) return { ok: false, erro: 'Trilheiro inválido.' };
  const barras = inteiro(formData.get('barras'));
  if (barras === null || barras === 'invalido' || barras < 1) return { ok: false, erro: 'Informe quantas barras foram descarregadas.' };
  const r = await lancarDescargaDoDia(trilheiro, data, barras);
  if (!r.ok) return { ok: false, erro: r.erro };
  atualizar();
  return { ok: true };
}

/** Lança o acompanhamento dos trilheiros da semana (segunda a domingo), de uma vez. */
export async function salvarTrilheirosSemanaAction(_: ResultadoUsina | undefined, formData: FormData): Promise<ResultadoUsina> {
  await requireAdmin();
  const semana = dataDoForm(formData.get('semana'));
  if (!semana) return { ok: false, erro: 'Semana inválida.' };
  const [dias, antes] = await Promise.all([trilheirosDaSemana(semana), descargasAntesDaSemana(semana)]);
  const hoje = hojeSaoPaulo();
  // Ciclo da semana por trilheiro: chegada na usina, B.O., partida, local e quantas barras foram carregadas.
  // A observação e as barras descarregadas são de cada dia.
  const porTrilheiro = {} as Record<(typeof TRILHEIROS)[number], { chegada: string | null; bo: string | null; partida: string | null; local: string | null; carregado: number | null }>;
  for (const t of TRILHEIROS) {
    const ler = (campo: string, nome: string) => {
      const v = String(formData.get(`${campo}_${t}`) ?? '').trim();
      if (v !== '' && !ehIsoValido(v)) throw new Error(`Data ${nome} de ${t} inválida.`);
      return v === '' ? null : v;
    };
    let ciclo;
    try {
      ciclo = ajustarCiclo({ chegada: ler('chegada', 'de chegada'), bo: ler('bo', 'do B.O.'), partida: ler('partida', 'de partida') });
    } catch (e) {
      return { ok: false, erro: (e as Error).message };
    }
    const carregado = inteiro(formData.get(`carregado_${t}`));
    if (carregado === 'invalido' || (carregado !== null && (carregado < 1 || carregado > 100))) return { ok: false, erro: `${t}: barras carregadas deve ser um número de 1 a 100.` };
    porTrilheiro[t] = { ...ciclo, local: localDoTrilheiro(texto(formData.get(`local_${t}`), 60)), carregado };
  }

  // Valida tudo antes de gravar.
  const lancamentos: Parameters<typeof salvarTrilheirosDias>[0] = [];
  for (const t of TRILHEIROS) {
    const info = porTrilheiro[t];
    // Acumulado que corre pela semana: começa no último número do mesmo giro antes da semana.
    let giro: string | null = null;
    let acumulado = 0;
    for (const d of dias) {
      const salvo = d.trilheiros[t];
      // Dias antes da chegada nova continuam no giro anterior (o ciclo que já estava gravado no dia).
      const doGiroAnterior = info.chegada !== null && d.data < info.chegada;
      const ciclo = doGiroAnterior
        ? { chegada: salvo.chegadaUsinaEm, bo: salvo.boEm, partida: salvo.partidaEm, total: salvo.total }
        : { chegada: info.chegada, bo: info.bo, partida: info.partida, total: info.carregado ?? salvo.total };
      if (ciclo.bo !== giro) {
        giro = ciclo.bo;
        const base = antes[t];
        acumulado = d === dias[0] && base && base.bo === ciclo.bo ? base.valor : 0;
      }
      const lida = inteiro(formData.get(`desc_${t}_${d.data}`));
      if (lida === 'invalido' || (lida !== null && lida < 0)) return { ok: false, erro: `${t}: use só números inteiros nas barras.` };
      let descarregadas: number | null = null;
      if (lida !== null) {
        if (!ciclo.bo) return { ok: false, erro: `${t}: lance o B.O. antes das barras descarregadas.` };
        const r = acumularDescargas(acumulado, [lida], ciclo.total ?? (await parametros()).barrasPorTrilheiro);
        if (!r.ok) return { ok: false, erro: `${t} em ${d.data.split('-').reverse().join('/')}: só faltavam ${r.faltavam} barras.` };
        acumulado = r.total;
        descarregadas = r.total;
      }
      const observacao = texto(formData.get(`obs_${t}_${d.data}`), 500);
      // Dia que ainda não chegou e não tem nada próprio não é gravado: ele segue o último lançamento sozinho.
      if (d.data > hoje && !salvo.gravado && lida === null && !observacao) continue;
      lancamentos.push({
        data: d.data,
        trilheiro: t,
        v: {
          chegadaUsinaEm: ciclo.chegada,
          boEm: ciclo.bo,
          partidaEm: ciclo.partida,
          local: doGiroAnterior ? salvo.local : info.local,
          descarregadas,
          total: ciclo.total,
          // A programação do dia não é mais lançada aqui: mantém o que já estava salvo.
          programacao: salvo.programacao,
          observacao,
        },
      });
    }
  }
  await salvarTrilheirosDias(lancamentos);
  atualizar();
  revalidatePath('/admin/estoque');
  return { ok: true };
}

/** Lança a geração da semana inteira: corte, local e as carretas (com perfis) de cada líder em cada dia. */
export async function salvarGeracaoSemanaAction(_: ResultadoUsina | undefined, formData: FormData): Promise<ResultadoUsina> {
  await requireAdmin();
  const semana = dataDoForm(formData.get('semana'));
  if (!semana) return { ok: false, erro: 'Semana inválida.' };

  let brutos: unknown;
  try {
    brutos = JSON.parse(String(formData.get('dados') ?? '{}'));
  } catch {
    return { ok: false, erro: 'Não foi possível ler a geração. Atualize a página e tente de novo.' };
  }
  if (!brutos || typeof brutos !== 'object') return { ok: false, erro: 'Não foi possível ler a geração.' };
  const porDia = brutos as Record<string, Record<string, Record<string, unknown>>>;

  // Valida tudo antes de gravar: se algo estiver errado, nada da semana é alterado.
  const dias = await geracaoDaSemana(semana);
  const gravar: { data: string; lider: LiderValor; local: string | null; corteM: number | null; sub: string | null; km: string | null; observacao: string | null; carretas: CarretaGeracaoValor[] }[] = [];
  for (const d of dias) {
    for (const l of LIDERES) {
      const item = porDia[d.data]?.[l.valor];
      if (!item) continue;
      const corteM = decimal(String(item.corte ?? ''));
      if (corteM === 'invalido') return erroNumero;
      const brutas = Array.isArray(item.carretas) ? (item.carretas as Array<Record<string, unknown>>) : [];
      const carretas: CarretaGeracaoValor[] = [];
      for (const c of brutas) {
        const perfis = Array.isArray(c.perfis) ? c.perfis.map(String) : [];
        if (perfis.some((p) => !(PERFIS as readonly string[]).includes(p))) return { ok: false, erro: 'Perfil inválido em uma carreta.' };
        const quantidade = inteiro(String(c.quantidade ?? ''));
        const carregamentoM = decimal(String(c.carregamentoM ?? ''));
        const deixadaViaM = decimal(String(c.deixadaViaM ?? ''));
        if (quantidade === 'invalido' || carregamentoM === 'invalido' || deixadaViaM === 'invalido') return erroNumero;
        const infra = c.infra === true;
        const problema = erroInfra({ infra, quantidade, carregamentoM, deixadaViaM });
        if (problema) return { ok: false, erro: `${l.rotulo}, ${d.data.slice(8)}/${d.data.slice(5, 7)}: ${problema}` };
        // Sub e km de onde saiu o carregamento: só valem quando a carreta tem metragem carregada.
        const comLocal = carregamentoM != null || infra;
        const sub = comLocal ? texto(String(c.sub ?? ''), 20) : null;
        const km = comLocal ? texto(String(c.km ?? '').replace(/\s*\/\s*/g, '/'), 60) : null;
        const vazia = perfis.length === 0 && quantidade == null && carregamentoM == null && deixadaViaM == null;
        if (!vazia) carretas.push({ perfis, quantidade, carregamentoM, deixadaViaM, infra, sub, km });
      }
      gravar.push({ data: d.data, lider: l.valor, local: texto(String(item.local ?? ''), 120), corteM, sub: texto(String(item.sub ?? ''), 20), km: texto(String(item.km ?? '').replace(/\s*\/\s*/g, '/'), 60), observacao: texto(String(item.observacao ?? ''), 500), carretas });
    }
  }

  for (const g of gravar) {
    await salvarGeracaoDia(g.data, g.lider, { local: g.local, corteM: g.corteM, sub: g.sub, km: g.km, observacao: g.observacao, carretas: g.carretas });
  }
  atualizar();
  return { ok: true };
}

/** Nomes de quem está em cada equipe de geração (a equipe continua a mesma quando a pessoa sai). */
export async function salvarNomesEquipesAction(_: ResultadoUsina | undefined, formData: FormData): Promise<ResultadoUsina> {
  await requireAdmin();
  for (const l of LIDERES) {
    const nome = String(formData.get(`nome_${l.valor}`) ?? '');
    await salvarNomeEquipe(l.valor, nome);
  }
  revalidatePath('/admin/usina');
  return { ok: true };
}

// ─── Lançamento do dia (cartões) ────────────────────────────────────────────────
// Cada cartão salva só o seu item no dia, com os mesmos campos da tabela da semana.

/** Caminhão de solda no dia. */
export async function salvarCaminhaoDoDiaAction(_: ResultadoUsina | undefined, formData: FormData): Promise<ResultadoUsina> {
  await requireAdmin();
  const data = dataDoForm(formData.get('data'));
  const caminhao = String(formData.get('item') ?? '') as (typeof CAMINHOES_ATIVOS)[number];
  if (!data) return { ok: false, erro: 'Data inválida.' };
  if (!CAMINHOES_ATIVOS.includes(caminhao)) return { ok: false, erro: 'Caminhão inválido.' };
  const producaoDiaria = inteiro(formData.get('producao'));
  const perdaDiaria = inteiro(formData.get('perda'));
  if (producaoDiaria === 'invalido' || perdaDiaria === 'invalido') return { ok: false, erro: 'Use só números inteiros em soldas.' };
  await salvarCaminhao(data, caminhao, {
    local: texto(formData.get('local'), 120),
    sub: texto(formData.get('sub'), 20),
    producaoDiaria,
    perdaDiaria,
    inicioMacro1: texto(formData.get('inicio'), 10),
    terminoMacro9: texto(formData.get('termino'), 10),
    observacao: texto(formData.get('obs'), 500),
  });
  atualizar();
  return { ok: true };
}

/** Recolhimento (W61 ou W62) no dia. */
export async function salvarSerraDoDiaAction(_: ResultadoUsina | undefined, formData: FormData): Promise<ResultadoUsina> {
  await requireAdmin();
  const data = dataDoForm(formData.get('data'));
  const ativo = String(formData.get('item') ?? '') as (typeof COMPOSICOES)[number];
  if (!data) return { ok: false, erro: 'Data inválida.' };
  if (!COMPOSICOES.includes(ativo)) return { ok: false, erro: 'Composição inválida.' };
  const barras = inteiro(formData.get('barras'));
  const jacares = inteiro(formData.get('jacares'));
  if (barras === 'invalido' || jacares === 'invalido') return { ok: false, erro: 'Use só números inteiros em barras e jacarés.' };
  await salvarComposicao(data, ativo, barras, jacares, texto(formData.get('obs'), 500));
  atualizar();
  return { ok: true };
}

/** Estaleiro de solda no dia: soldas, cortes e a observação do setor. */
export async function salvarEstaleiroDoDiaAction(_: ResultadoUsina | undefined, formData: FormData): Promise<ResultadoUsina> {
  const { nome } = await requireAdmin();
  const data = dataDoForm(formData.get('data'));
  if (!data) return { ok: false, erro: 'Data inválida.' };
  const soldas = inteiro(formData.get('soldas'));
  const cortes = inteiro(formData.get('cortes'));
  if (soldas === 'invalido' || cortes === 'invalido') return { ok: false, erro: 'Use só números inteiros em soldas e cortes.' };
  await salvarEstaleiroDia(data, soldas, cortes);
  await salvarObservacaoSetor(data, 'estaleiro', texto(formData.get('obs'), 500));
  // Só grava quando a causa foi trocada à mão; senão ela continua sendo lida da observação e das paradas.
  const motivo = String(formData.get('motivo') ?? '');
  if (motivo !== String(formData.get('motivoAntes') ?? '') && (motivo === '' || ehCausaEstaleiro(motivo))) await salvarCausaEstaleiro(data, motivo === '' ? null : motivo, nome);
  atualizar();
  return { ok: true };
}

/** Trilheiro no dia (cartão): ciclo, carregado, local, observação e as barras de cada dia do giro. */
export async function salvarTrilheiroDoDiaAction(_: ResultadoUsina | undefined, formData: FormData): Promise<ResultadoUsina> {
  await requireAdmin();
  const data = dataDoForm(formData.get('data'));
  const trilheiro = String(formData.get('item') ?? '') as (typeof TRILHEIROS)[number];
  if (!data) return { ok: false, erro: 'Data inválida.' };
  if (!TRILHEIROS.includes(trilheiro)) return { ok: false, erro: 'Trilheiro inválido.' };
  const datas: Record<string, string | null> = {};
  for (const [campo, nome] of [['chegada', 'de chegada'], ['bo', 'do B.O.'], ['partida', 'de partida']] as const) {
    const v = String(formData.get(campo) ?? '').trim();
    if (v !== '' && !ehIsoValido(v)) return { ok: false, erro: `Data ${nome} inválida.` };
    datas[campo] = v === '' ? null : v;
  }
  const carregado = inteiro(formData.get('carregado'));
  if (carregado === 'invalido' || (carregado !== null && (carregado < 1 || carregado > 100))) return { ok: false, erro: 'Barras carregadas deve ser um número de 1 a 100.' };
  // Barras de cada dia do giro: campos "d_AAAA-MM-DD".
  const descargas: Record<string, number | null> = {};
  for (const [k, v] of formData.entries()) {
    if (!k.startsWith('d_')) continue;
    const dia = k.slice(2);
    if (!ehIsoValido(dia)) continue;
    const n = inteiro(v);
    if (n === 'invalido') return { ok: false, erro: 'Use só números inteiros nas barras.' };
    descargas[dia] = n;
  }
  // Motivo do dia: código da lista; fatores separados por vírgula; "auto" = identificado pela observação.
  const motivoTxt = String(formData.get('motivo') ?? '').trim();
  if (motivoTxt && !ehMotivoTrilheiro(motivoTxt)) return { ok: false, erro: 'Motivo do dia inválido.' };
  const fatores = String(formData.get('fatores') ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter((x) => x && x !== motivoTxt);
  if (fatores.some((x) => !ehMotivoTrilheiro(x))) return { ok: false, erro: 'Fator do dia inválido.' };
  const r = await salvarTrilheiroDoDia(trilheiro, data, {
    motivo: { motivo: motivoTxt || null, fatores: [...new Set(fatores)], auto: motivoTxt ? formData.get('motivoAuto') === '1' : null },
    chegada: datas.chegada,
    bo: datas.bo,
    partida: datas.partida,
    local: localDoTrilheiro(texto(formData.get('local'), 60)),
    carregado,
    observacao: texto(formData.get('obs'), 500),
    descargas,
  });
  if (!r.ok) return { ok: false, erro: r.erro };
  if (r.chegouAgora) {
    try {
      await avisarPreventivasNaChegada(trilheiro);
    } catch (erro) {
      console.error('[preventivas] falha ao avisar a chegada', erro);
    }
  }
  atualizar();
  revalidatePath('/admin/estoque');
  return { ok: true };
}

/** Escritório marca uma etapa do laboratório de uma amostra do farol. */
export async function marcarEtapaAmostraAction(_: { erro?: string; ok?: boolean } | null, formData: FormData): Promise<{ erro?: string; ok?: boolean }> {
  await requireAdmin();
  const { marcarEtapa } = await import('@/lib/services/farolAmostras');
  const id = String(formData.get('id') ?? '');
  const etapa = String(formData.get('etapa') ?? '');
  const data = String(formData.get('data') ?? '');
  if (!['enviada', 'laudo', 'validada', 'armazenada'].includes(etapa)) return { erro: 'Etapa inválida.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return { erro: 'Informe a data.' };
  const erro = await marcarEtapa(id, etapa as 'enviada' | 'laudo' | 'validada' | 'armazenada', data, {
    laboratorio: String(formData.get('laboratorio') ?? '') || undefined,
    numeroLaudo: String(formData.get('numeroLaudo') ?? '').slice(0, 40) || undefined,
  });
  if (erro) return { erro };
  revalidatePath('/admin/usina');
  return { ok: true };
}

/** Desfaz uma retirada lançada por engano na Produção. */
export async function desfazerRetiradaAmostraAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const { desfazerRetirada } = await import('@/lib/services/farolAmostras');
  await desfazerRetirada(String(formData.get('id') ?? ''));
  revalidatePath('/admin/usina');
  revalidatePath('/producao');
}

/** Escritório corrige código, laudo, perfil e baixo relevo de uma amostra. */
export async function salvarDadosAmostraAction(_: { erro?: string; ok?: boolean } | null, formData: FormData): Promise<{ erro?: string; ok?: boolean }> {
  await requireAdmin();
  const { salvarDadosAmostra } = await import('@/lib/services/farolAmostras');
  const t = (k: string, max: number) => String(formData.get(k) ?? '').trim().slice(0, max) || null;
  await salvarDadosAmostra(String(formData.get('id') ?? ''), {
    codigo: t('codigo', 20),
    numeroLaudo: t('numeroLaudo', 40),
    perfil: t('perfil', 40),
    baixoRelevo: t('baixoRelevo', 40)?.toUpperCase() ?? null,
  });
  revalidatePath('/admin/usina');
  return { ok: true };
}

/** Frase do relatório ajustada à mão: vale para essa e para as próximas observações iguais. null volta à automática. */
export async function ensinarFraseAction(setor: string, observacao: string, frase: string | null): Promise<ResultadoUsina> {
  const sessao = await requireAdmin();
  const setores = ['estaleiro', 'geracao', 'serra', 'caminhao', 'trilheiros'] as const;
  const alvo = setores.find((s) => s === setor);
  const obs = String(observacao ?? '').trim().slice(0, 1000);
  if (!alvo || !obs) return { ok: false, erro: 'Observação inválida.' };
  await ensinar(alvo, obs, { frase: frase === null ? null : String(frase).replace(/\s+/g, ' ').trim().slice(0, 400) }, sessao.nome);
  atualizar();
  return { ok: true };
}

/** Trilho da serra que a via pediu para deixar no local. Conta na meta de recolhimento. */
export async function lancarTrilhoInfraAction(_: ResultadoUsina | undefined, formData: FormData): Promise<ResultadoUsina> {
  await requireAdmin();
  const data = dataDoForm(formData.get('data'));
  const escolhida = String(formData.get('ativo') ?? '');
  const ativo = escolhida ? (escolhida as (typeof COMPOSICOES)[number]) : null;
  const metros = decimal(formData.get('metros'));
  const barras = inteiro(formData.get('barras'));
  if (!data) return { ok: false, erro: 'Data inválida.' };
  if (ativo !== null && !COMPOSICOES.includes(ativo)) return { ok: false, erro: 'Composição inválida.' };
  if (metros === 'invalido' || metros === 0) return { ok: false, erro: 'Metros inválidos.' };
  if (barras === 'invalido' || barras === null || barras === 0) return { ok: false, erro: 'Informe a quantidade de barras.' };
  await lancarTrilhoInfra({ data, ativo, barras, metros, trecho: texto(formData.get('trecho'), 60), observacao: texto(formData.get('observacao')) });
  revalidatePath('/admin/informativo');
  atualizar();
  return { ok: true };
}

export async function apagarTrilhoInfraAction(formData: FormData): Promise<void> {
  const eu = await requireAdmin();
  await apagarTrilhoInfra(String(formData.get('id') ?? ''), eu.nome);
  revalidatePath('/admin/informativo');
  atualizar();
}

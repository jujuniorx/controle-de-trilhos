'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { metasDoAno, salvarCadastros, salvarMetas, salvarParametros, cadastros, parametros } from '@/lib/services/configuracao';
import { lerCadastros, lerMetas, lerParametros, metaDoAno, NOMES_MESES, PARAMETROS_PADRAO, type MetasAno, type Parametros } from '@/lib/config/padroes';

export interface ResultadoConfig {
  ok: boolean;
  mensagem: string;
  /** Muda a cada gravação, para a tela saber que salvou de novo. */
  quando?: number;
}

function lerJson(formData: FormData): unknown {
  try {
    return JSON.parse(String(formData.get('payload') ?? 'null'));
  } catch {
    return null;
  }
}

/** Toda tela que mostra meta, fator ou cadastro passa a ler o valor novo. */
function atualizarTudo() {
  revalidatePath('/', 'layout');
}

const fmt = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

/** O que mudou nas metas, em português, para o histórico. */
function resumoMetas(antes: MetasAno, depois: MetasAno, parte: string): string {
  const itens: string[] = [];
  if (parte === 'caminhao') {
    if (metaDoAno(antes) !== metaDoAno(depois)) itens.push(`caminhão ${fmt(metaDoAno(antes))} → ${fmt(metaDoAno(depois))} soldas`);
    else if (antes.caminhao.meses.join() !== depois.caminhao.meses.join()) itens.push('caminhão: meta de cada mês');
    if (antes.caminhao.contam.join() !== depois.caminhao.contam.join()) itens.push(`contam para a meta: ${depois.caminhao.contam.join(', ') || 'nenhum'}`);
    if (JSON.stringify(antes.caminhao.foraDaMeta) !== JSON.stringify(depois.caminhao.foraDaMeta)) itens.push(`${depois.caminhao.foraDaMeta.length} período(s) fora da meta`);
  }
  if (parte === 'geracao') {
    const mudou = depois.geracao.meses.map((v, i) => (v !== antes.geracao.meses[i] ? `${NOMES_MESES[i]} ${fmt(v)} m` : '')).filter(Boolean);
    if (mudou.length) itens.push(`geração: ${mudou.length > 3 ? `${mudou.length} meses` : mudou.join(', ')}`);
  }
  if (parte === 'serra' && antes.serra.metaAnoM !== depois.serra.metaAnoM) itens.push(`serra ${fmt(antes.serra.metaAnoM)} → ${fmt(depois.serra.metaAnoM)} m`);
  if (parte === 'estaleiro') {
    if (antes.estaleiro.soldasDia !== depois.estaleiro.soldasDia) itens.push(`estaleiro ${fmt(depois.estaleiro.soldasDia)} soldas/dia`);
    if (antes.estaleiro.desafioDia !== depois.estaleiro.desafioDia) itens.push(`desafio ${fmt(depois.estaleiro.desafioDia)}/dia`);
    const total = (v: number[]) => v.reduce((t, x) => t + x, 0);
    if (antes.estaleiro.meses.join() !== depois.estaleiro.meses.join()) itens.push(`estaleiro ${fmt(total(depois.estaleiro.meses))} soldas no ano`);
    if (antes.estaleiro.desafioMeses.join() !== depois.estaleiro.desafioMeses.join()) itens.push(`desafio ${fmt(total(depois.estaleiro.desafioMeses))} soldas no ano`);
  }
  return itens.join('; ') || 'salvo sem mudanças';
}

/** Grava uma parte das metas do ano (caminhão, geração, serra ou estaleiro); as outras ficam como estão. */
export async function salvarMetasAction(_prev: ResultadoConfig | null, formData: FormData): Promise<ResultadoConfig> {
  const ator = await requireAdmin();
  const ano = Number(formData.get('ano'));
  const parte = String(formData.get('parte') ?? '');
  if (!Number.isInteger(ano) || ano < 2020 || ano > 2100) return { ok: false, mensagem: 'Ano inválido.' };
  if (!['caminhao', 'geracao', 'serra', 'estaleiro'].includes(parte)) return { ok: false, mensagem: 'Parte inválida.' };
  const bruto = lerJson(formData) as Record<string, unknown> | null;
  if (!bruto || typeof bruto !== 'object') return { ok: false, mensagem: 'Não consegui ler o que foi preenchido. Recarregue a página e tente de novo.' };

  const antes = await metasDoAno(ano);
  const proposta = lerMetas(ano, { ...antes, [parte]: bruto });

  // Recusa o que a leitura segura teria trocado em silêncio pelo padrão.
  if (parte === 'caminhao') {
    const meses = (bruto as { meses?: unknown[] }).meses;
    if (!Array.isArray(meses) || meses.length !== 12 || meses.some((m) => !Number.isFinite(Number(m)) || Number(m) < 0)) {
      return { ok: false, mensagem: 'Preencha a meta dos 12 meses com números a partir de 0.' };
    }
    const fora = (bruto as { foraDaMeta?: unknown[] }).foraDaMeta ?? [];
    if (Array.isArray(fora) && fora.length !== proposta.caminhao.foraDaMeta.length) {
      return { ok: false, mensagem: 'Confira os períodos fora da meta: cada um precisa de caminhão, início e fim, com o fim depois do início.' };
    }
  }
  if (parte === 'geracao') {
    const meses = (bruto as { meses?: unknown[] }).meses;
    if (!Array.isArray(meses) || meses.length !== 12 || meses.some((m) => !Number.isFinite(Number(m)) || Number(m) < 0)) {
      return { ok: false, mensagem: 'Preencha os metros dos 12 meses com números a partir de 0.' };
    }
  }
  if (parte === 'estaleiro') {
    const e = bruto as { meses?: unknown[]; desafioMeses?: unknown[] };
    if ([e.meses, e.desafioMeses].some((v) => !Array.isArray(v) || v.length !== 12 || v.some((m) => m === null || !Number.isFinite(Number(m)) || Number(m) < 0))) {
      return { ok: false, mensagem: 'Preencha a meta e o desafio dos 12 meses com números a partir de 0.' };
    }
  }
  if (parte === 'serra' && !(Number((bruto as { metaAnoM?: unknown }).metaAnoM) > 0)) return { ok: false, mensagem: 'Informe a meta da serra em metros, com valor maior que zero.' };

  await salvarMetas(proposta, ator, resumoMetas(antes, proposta, parte));
  atualizarTudo();
  return { ok: true, mensagem: `Metas de ${ano} salvas. Os relatórios já usam os valores novos.`, quando: Date.now() };
}

const ROTULO_PARAMETRO: Record<keyof Parametros, string> = {
  metrosPorBarra: 'metros por barra',
  metrosPorUnidade: 'metros por unidade da serra',
  barrasPorTrilheiro: 'barras por trilheiro',
  farolCiclo: 'ciclo do farol',
  farolAmarelo: 'farol amarelo',
  farolVermelho: 'farol vermelho',
  prazoUsinaTrilheiro: 'prazo do trilheiro na usina',
};

export async function salvarParametrosAction(_prev: ResultadoConfig | null, formData: FormData): Promise<ResultadoConfig> {
  const ator = await requireAdmin();
  const bruto = lerJson(formData) as Record<string, unknown> | null;
  if (!bruto) return { ok: false, mensagem: 'Não consegui ler o que foi preenchido.' };
  const antes = await parametros();
  const pedido = { ...antes, ...Object.fromEntries(Object.entries(bruto).map(([k, v]) => [k, Number(String(v).replace(',', '.'))])) } as Parametros;
  if (pedido.farolAmarelo >= pedido.farolCiclo) return { ok: false, mensagem: 'O aviso amarelo precisa ser menor que o ciclo do farol.' };
  if (pedido.farolVermelho >= pedido.farolAmarelo) return { ok: false, mensagem: 'O aviso vermelho precisa ser menor que o amarelo, porque fica mais perto da amostra.' };
  const novo = lerParametros(pedido);
  // Valor recusado pela leitura (fora do limite) não passa calado.
  for (const k of Object.keys(PARAMETROS_PADRAO) as (keyof Parametros)[]) {
    if (k in bruto && Number(String(bruto[k]).replace(',', '.')) !== novo[k]) {
      return { ok: false, mensagem: `O valor de ${ROTULO_PARAMETRO[k]} não vale. Confira o número.` };
    }
  }
  const mudou = (Object.keys(novo) as (keyof Parametros)[]).filter((k) => novo[k] !== antes[k]).map((k) => `${ROTULO_PARAMETRO[k]} ${fmt(antes[k])} → ${fmt(novo[k])}`);
  await salvarParametros(novo, ator, mudou.join('; ') || 'salvo sem mudanças');
  atualizarTudo();
  return { ok: true, mensagem: 'Valores salvos.', quando: Date.now() };
}

export async function salvarCadastrosAction(_prev: ResultadoConfig | null, formData: FormData): Promise<ResultadoConfig> {
  const ator = await requireAdmin();
  const bruto = lerJson(formData) as Record<string, unknown> | null;
  if (!bruto) return { ok: false, mensagem: 'Não consegui ler o que foi preenchido.' };
  const antes = await cadastros();
  const novo = lerCadastros({ ...antes, ...bruto });
  if (!novo.caminhoes.some((c) => c.ativo)) return { ok: false, mensagem: 'Deixe ao menos um caminhão ligado.' };
  const itens: string[] = [];
  for (const c of novo.caminhoes) {
    const a = antes.caminhoes.find((x) => x.codigo === c.codigo);
    if (!a) continue;
    if (a.apelido !== c.apelido) itens.push(`${c.codigo} agora "${c.apelido}"`);
    if (a.cor !== c.cor) itens.push(`${c.codigo} cor ${c.cor}`);
    if (a.ativo !== c.ativo) itens.push(`${c.codigo} ${c.ativo ? 'ligado' : 'desligado'}`);
  }
  const entrou = novo.fabricantes.filter((f) => !antes.fabricantes.includes(f));
  const saiu = antes.fabricantes.filter((f) => !novo.fabricantes.includes(f));
  if (entrou.length) itens.push(`marca nova: ${entrou.join(', ')}`);
  if (saiu.length) itens.push(`marca removida: ${saiu.join(', ')}`);
  await salvarCadastros(novo, ator, itens.join('; ') || 'salvo sem mudanças');
  atualizarTudo();
  return { ok: true, mensagem: 'Cadastros salvos.', quando: Date.now() };
}

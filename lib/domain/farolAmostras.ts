// Farol de amostras do estaleiro de soldas.
// A cada 1.000 soldas (soldas + cortes) saem duas amostras para o laboratório:
// 0,20 cm na grade ...707 e 1,50 cm na grade ...907. O próximo ponto é o anterior + 1.000.

export type SerieAmostra = 'S020' | 'S150';
export type FaixaFarol = 'verde' | 'amarelo' | 'vermelho' | 'agora' | 'atrasada';

export const SERIES: SerieAmostra[] = ['S020', 'S150'];
export const ROTULO_SERIE: Record<SerieAmostra, string> = { S020: '0,20 cm', S150: '1,50 cm' };
export const CICLO = 1000;
export const LIMITE_AMARELO = 200;
export const LIMITE_VERMELHO = 50;

export function faixaDoFarol(faltam: number): FaixaFarol {
  if (faltam < 0) return 'atrasada';
  if (faltam === 0) return 'agora';
  if (faltam <= LIMITE_VERMELHO) return 'vermelho';
  if (faltam <= LIMITE_AMARELO) return 'amarelo';
  return 'verde';
}

export function proximoAlvo(ultimoAlvo: number): number {
  return ultimoAlvo + CICLO;
}

export interface EstadoSerie {
  serie: SerieAmostra;
  alvo: number;
  faltam: number;
  faixa: FaixaFarol;
  /** 0 a 1 dentro do ciclo (alvo − 1000 até o alvo). */
  progresso: number;
  diasEstimados: number | null;
}

export function estadoSerie(p: { serie: SerieAmostra; alvo: number; contador: number; mediaDia: number | null }): EstadoSerie {
  const faltam = p.alvo - p.contador;
  const progresso = Math.min(1, Math.max(0, (p.contador - (p.alvo - CICLO)) / CICLO));
  let diasEstimados: number | null = null;
  if (faltam <= 0) diasEstimados = 0;
  else if (p.mediaDia && p.mediaDia > 0) diasEstimados = Math.ceil(faltam / p.mediaDia);
  return { serie: p.serie, alvo: p.alvo, faltam, faixa: faixaDoFarol(faltam), progresso, diasEstimados };
}

/** Média de soldas + cortes por dia trabalhado, nos últimos `n` dias com produção. */
export function mediaDiaria(dias: { total: number }[], n = 20): number | null {
  const trabalhados = dias.filter((d) => d.total > 0).slice(-n);
  if (!trabalhados.length) return null;
  return trabalhados.reduce((a, d) => a + d.total, 0) / trabalhados.length;
}

export function validarRetirada(p: { soldaRetirada: number; soldaAnterior: number | null }): string | null {
  if (!Number.isInteger(p.soldaRetirada) || p.soldaRetirada <= 0) return 'Informe o número da solda da amostra.';
  if (p.soldaAnterior != null && p.soldaRetirada <= p.soldaAnterior) {
    return `O número da solda (${p.soldaRetirada}) é menor que o da amostra anterior (${p.soldaAnterior}).`;
  }
  return null;
}

export interface FarolServidor {
  /** Soldas + cortes até o fim de ontem. */
  contadorAteOntem: number;
  /** O que já está salvo para hoje (a tela da Produção troca pelo que está no formulário). */
  hojeSalvo: number;
  series: EstadoSerie[];
  mediaDia: number | null;
}

/** Junta os números do farol. Pura, para poder testar sem banco. */
export function montarFarol(p: {
  contadorInicial: number;
  somaAteOntem: number;
  hojeSalvo: number;
  alvosAbertos: Record<SerieAmostra, number>;
  diasRecentes: { total: number }[];
}): FarolServidor {
  const contadorAteOntem = p.contadorInicial + p.somaAteOntem;
  const contador = contadorAteOntem + p.hojeSalvo;
  const mediaDia = mediaDiaria(p.diasRecentes);
  return {
    contadorAteOntem,
    hojeSalvo: p.hojeSalvo,
    mediaDia,
    series: SERIES.map((serie) => estadoSerie({ serie, alvo: p.alvosAbertos[serie], contador, mediaDia })),
  };
}

// ----- Etapas do laboratório (escritório) -----
export type EtapaAmostra = 'enviada' | 'laudo' | 'validada' | 'armazenada';
export const ETAPAS: { etapa: EtapaAmostra; rotulo: string }[] = [
  { etapa: 'enviada', rotulo: 'Enviada ao laboratório' },
  { etapa: 'laudo', rotulo: 'Laudo recebido' },
  { etapa: 'validada', rotulo: 'Validação da engenharia' },
  { etapa: 'armazenada', rotulo: 'Armazenada' },
];

export interface AmostraEtapas {
  retiradaEm: string | null;
  enviadaEm: string | null;
  laudoEm: string | null;
  validadaEm: string | null;
  armazenadaEm: string | null;
  laboratorio: string | null;
  numeroLaudo: string | null;
}

export function validarEtapa(a: AmostraEtapas, etapa: EtapaAmostra, extra: { laboratorio?: string; numeroLaudo?: string }): string | null {
  switch (etapa) {
    case 'enviada':
      if (!a.retiradaEm) return 'A amostra ainda não foi retirada.';
      if (extra.laboratorio !== 'MIB' && extra.laboratorio !== 'IEME') return 'Escolha o laboratório (MIB ou IEME).';
      return null;
    case 'laudo':
      if (!a.enviadaEm) return 'Marque antes que a amostra foi enviada ao laboratório.';
      if (!extra.numeroLaudo?.trim()) return 'Informe o número do laudo.';
      return null;
    case 'validada':
      if (!a.laudoEm) return 'Marque antes que o laudo foi recebido.';
      return null;
    case 'armazenada':
      if (!a.validadaEm) return 'Marque antes a validação da engenharia.';
      return null;
  }
}

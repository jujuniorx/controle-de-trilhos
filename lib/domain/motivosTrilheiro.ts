/**
 * Justificativas do dia de cada trilheiro (14/12/2026). Todo dia sem descarga tem um motivo; o grupo só organiza e
 * dá a cor no relatório. Os nomes substituem os 28 status da planilha "2026 Acompanhamento trilheiros".
 */
export const GRUPOS_MOTIVO = [
  { codigo: 'CIRCULACAO', rotulo: 'Liberação da via', cor: '#5b6ee1' },
  { codigo: 'EQUIPE', rotulo: 'Disponibilidade de equipe', cor: '#1fa38a' },
  { codigo: 'MATERIAL', rotulo: 'Locomotiva e equipamento', cor: '#d9644a' },
  { codigo: 'CLIMA', rotulo: 'Condições climáticas', cor: '#3fa7d6' },
  { codigo: 'GIRO', rotulo: 'Atividades programadas', cor: '#8a96a6' },
  // Depois do B.O. o trilheiro já foi liberado pela usina; se ainda está aqui, a demora é de outra equipe (não é perda nossa).
  { codigo: 'LIBERADO', rotulo: 'Liberado pela usina', cor: '#2e9e5b' },
] as const;
export type GrupoMotivo = (typeof GRUPOS_MOTIVO)[number]['codigo'];

export const MOTIVOS_TRILHEIRO = [
  { codigo: 'DESCARGA_REALIZADA', rotulo: 'Descarga realizada', grupo: null },
  { codigo: 'FAIXA_NEGADA_CCO', rotulo: 'Faixa não concedida pelo CCO', grupo: 'CIRCULACAO' },
  { codigo: 'SEM_PROGRAMACAO', rotulo: 'Sem intervalo do PCM', grupo: 'CIRCULACAO' },
  { codigo: 'MANUTENCAO_VIA', rotulo: 'Manutenção ou ocorrência na via', grupo: 'CIRCULACAO' },
  { codigo: 'LOCAL_DESCARGA', rotulo: 'Local de descarga inadequado', grupo: 'CIRCULACAO' },
  { codigo: 'AGUARDANDO_MRS', rotulo: 'Aguardando a MRS', grupo: 'CIRCULACAO' },
  { codigo: 'SEM_EQUIPE_VIA', rotulo: 'Equipe de via indisponível', grupo: 'EQUIPE' },
  { codigo: 'SEM_MAQUINISTA', rotulo: 'Falta de maquinista', grupo: 'EQUIPE' },
  { codigo: 'EQUIPE_TREINAMENTO', rotulo: 'Equipe em treinamento', grupo: 'EQUIPE' },
  { codigo: 'EQUIPE_OUTRO_TRILHEIRO', rotulo: 'Equipe alocada em outro trilheiro', grupo: 'EQUIPE' },
  { codigo: 'AVARIA_LOCOMOTIVA', rotulo: 'Locomotiva avariada', grupo: 'MATERIAL' },
  { codigo: 'SEM_LOCOMOTIVA', rotulo: 'Sem locomotiva', grupo: 'MATERIAL' },
  { codigo: 'AVARIA_TRILHEIRO', rotulo: 'Trilheiro avariado', grupo: 'MATERIAL' },
  { codigo: 'AGUARDANDO_MECANICA', rotulo: 'Aguardando a mecânica', grupo: 'MATERIAL' },
  { codigo: 'EOT_INDISPONIVEL', rotulo: 'Sem EOT (equipamento de cauda)', grupo: 'MATERIAL' },
  { codigo: 'VANDALISMO', rotulo: 'Vandalismo ou furto', grupo: 'MATERIAL' },
  { codigo: 'COMPOSICAO_NAO_FORMADA', rotulo: 'Composição não formada', grupo: 'MATERIAL' },
  { codigo: 'CHUVA', rotulo: 'Chuva', grupo: 'CLIMA' },
  { codigo: 'SEM_INTERVALO_FIM_SEMANA', rotulo: 'Fim de semana ou feriado sem intervalo', grupo: 'GIRO' },
  { codigo: 'FOLGA_EQUIPE', rotulo: 'Folga programada da equipe', grupo: 'GIRO' },
  { codigo: 'DESLOCAMENTO_TRILHEIRO', rotulo: 'Trilheiro em deslocamento', grupo: 'GIRO' },
  { codigo: 'DESLOCAMENTO_EQUIPE', rotulo: 'Equipe em deslocamento', grupo: 'GIRO' },
  { codigo: 'AGUARDANDO_PARTIDA', rotulo: 'Aguardando retirada', grupo: 'LIBERADO' },
  { codigo: 'CARREGAMENTO_USINA', rotulo: 'Carregamento na usina', grupo: 'GIRO' },
  { codigo: 'MANUTENCAO_TRILHEIRO', rotulo: 'Trilheiro em manutenção', grupo: 'GIRO' },
] as const satisfies readonly { codigo: string; rotulo: string; grupo: GrupoMotivo | null }[];
export type MotivoTrilheiro = (typeof MOTIVOS_TRILHEIRO)[number]['codigo'];

export function ehMotivoTrilheiro(v: unknown): v is MotivoTrilheiro {
  return typeof v === 'string' && MOTIVOS_TRILHEIRO.some((m) => m.codigo === v);
}

export interface DiaMotivo {
  data: string;
  trilheiro: string;
  motivo: MotivoTrilheiro;
  /** Outros fatores que pesaram no dia além do motivo principal (ex.: chuva num dia de descarga atrasada). */
  fatores?: readonly MotivoTrilheiro[];
}

export interface LinhaJustificativa {
  codigo: MotivoTrilheiro;
  rotulo: string;
  grupo: GrupoMotivo;
  cor: string;
  dias: number;
  fracao: number;
  porTrilheiro: { trilheiro: string; dias: number }[];
}

/** Perdas que dependem da nossa equipe e do trilheiro; as outras são da Rumo ou do clima. */
export const MOTIVOS_PROPRIOS: readonly string[] = ['AVARIA_TRILHEIRO', 'EQUIPE_TREINAMENTO', 'EQUIPE_OUTRO_TRILHEIRO'];
/** Dias sem operação (não entram na disponibilidade). */
const SEM_OPERACAO: readonly string[] = ['FOLGA_EQUIPE', 'SEM_INTERVALO_FIM_SEMANA'];

export interface Justificativas {
  diasComDescarga: number;
  diasSemDescarga: number;
  linhas: LinhaJustificativa[];
  grupos: { codigo: GrupoMotivo; rotulo: string; cor: string; dias: number; fracao: number }[];
  /** Disponibilidade da equipe: dias de operação (sem folga e fim de semana) menos as perdas por causa própria. */
  disponibilidade: {
    diasOperacao: number;
    propria: number;
    externa: number;
    fracao: number;
    porTrilheiro: { trilheiro: string; diasOperacao: number; propria: number; fracao: number }[];
  };
  /** Dias em que o fator pesou sem ser o motivo principal (não entram no ranking, só são citados). */
  agravantes: { codigo: MotivoTrilheiro; rotulo: string; dias: number }[];
}

/** Dias sem descarga por justificativa, do maior para o menor, com a divisão por trilheiro. */
export function montarJustificativas(dias: DiaMotivo[], trilheiros: readonly string[], inicio: string, fim: string): Justificativas {
  const doPeriodo = dias.filter((d) => d.data >= inicio && d.data <= fim);
  const diasComDescarga = doPeriodo.filter((d) => d.motivo === 'DESCARGA_REALIZADA').length;
  const sem = doPeriodo.filter((d) => d.motivo !== 'DESCARGA_REALIZADA');
  const total = sem.length;
  const cor = (g: GrupoMotivo) => GRUPOS_MOTIVO.find((x) => x.codigo === g)!.cor;
  const linhas: LinhaJustificativa[] = MOTIVOS_TRILHEIRO.filter((m) => m.grupo !== null)
    .map((m) => {
      const doMotivo = sem.filter((d) => d.motivo === m.codigo);
      return {
        codigo: m.codigo,
        rotulo: m.rotulo,
        grupo: m.grupo as GrupoMotivo,
        cor: cor(m.grupo as GrupoMotivo),
        dias: doMotivo.length,
        fracao: total ? doMotivo.length / total : 0,
        porTrilheiro: trilheiros.map((t) => ({ trilheiro: t, dias: doMotivo.filter((d) => d.trilheiro === t).length })),
      };
    })
    .filter((l) => l.dias > 0)
    .sort((a, b) => b.dias - a.dias);
  const grupos = GRUPOS_MOTIVO.map((g) => {
    const n = linhas.filter((l) => l.grupo === g.codigo).reduce((a, l) => a + l.dias, 0);
    return { codigo: g.codigo, rotulo: g.rotulo, cor: g.cor, dias: n, fracao: total ? n / total : 0 };
  }).filter((g) => g.dias > 0);
  const agravantes = MOTIVOS_TRILHEIRO.filter((m) => m.grupo !== null)
    .map((m) => ({ codigo: m.codigo as MotivoTrilheiro, rotulo: m.rotulo, dias: doPeriodo.filter((d) => d.motivo !== m.codigo && d.fatores?.includes(m.codigo)).length }))
    .filter((a) => a.dias > 0)
    .sort((a, b) => b.dias - a.dias);
  const diasOperacao = doPeriodo.filter((d) => !SEM_OPERACAO.includes(d.motivo)).length;
  const propria = doPeriodo.filter((d) => MOTIVOS_PROPRIOS.includes(d.motivo)).length;
  const externa = linhas.filter((l) => l.grupo !== 'GIRO' && l.grupo !== 'LIBERADO' && !MOTIVOS_PROPRIOS.includes(l.codigo)).reduce((a, l) => a + l.dias, 0);
  const porTrilheiro = trilheiros.map((t) => {
    const deles = doPeriodo.filter((d) => d.trilheiro === t);
    const op = deles.filter((d) => !SEM_OPERACAO.includes(d.motivo)).length;
    const pr = deles.filter((d) => MOTIVOS_PROPRIOS.includes(d.motivo)).length;
    return { trilheiro: t, diasOperacao: op, propria: pr, fracao: op ? 1 - pr / op : 0 };
  });
  const disponibilidade = { diasOperacao, propria, externa, fracao: diasOperacao ? 1 - propria / diasOperacao : 0, porTrilheiro };
  return { diasComDescarga, diasSemDescarga: total, linhas, grupos, agravantes, disponibilidade };
}

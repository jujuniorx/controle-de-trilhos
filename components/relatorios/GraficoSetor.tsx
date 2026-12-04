import type { RelatorioSetor } from '@/lib/services/relatorioSetor';
import { ModeloRelatorioSvg } from '@/components/relatorios/modelo/ModeloRelatorio';
import { modeloDoSetor } from '@/lib/domain/modelos';
import { hojeSaoPaulo } from '@/lib/domain/curvaAno';
import { formatarNumero } from '@/lib/domain/modeloRelatorio';

export { formatarNumero };

/**
 * Relatório de um setor como SVG. Todos os setores usam o mesmo modelo de desenho (cabeçalho, cartões,
 * por unidade, observação, mapa de calor, curva do ano e rodapé); a imagem é a mesma na tela e no PNG.
 */
export function GraficoSetor({ r, id, observacao }: { r: RelatorioSetor; id: string; observacao?: string | null }) {
  return <ModeloRelatorioSvg m={modeloDoSetor(r, id, { hoje: hojeSaoPaulo(), observacao })} />;
}

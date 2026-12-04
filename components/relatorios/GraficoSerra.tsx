import type { RelatorioSerra } from '@/lib/domain/relatorioSerra';
import { ModeloRelatorioSvg } from '@/components/relatorios/modelo/ModeloRelatorio';
import { modeloRelatorioSerra } from '@/lib/domain/modelos/serraRelatorio';
import { hojeSaoPaulo } from '@/lib/domain/curvaAno';

/** "Trilhos 2026" para o gerente: no mesmo modelo de desenho de todos os relatórios em imagem. */
export function GraficoSerra({ r, id }: { r: RelatorioSerra; id?: string }) {
  return <ModeloRelatorioSvg m={modeloRelatorioSerra(r, id ?? 'grafico-serra', { hoje: hojeSaoPaulo() })} />;
}

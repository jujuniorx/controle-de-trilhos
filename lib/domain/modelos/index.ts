import type { RelatorioSetor } from '@/lib/services/relatorioSetor';
import type { ModeloRelatorio } from '@/lib/domain/modeloRelatorio';
import type { ContextoModelo } from '@/lib/domain/modelos/comum';
import { modeloCaminhoes } from '@/lib/domain/modelos/caminhoes';
import { modeloEstaleiro, modeloGeracao, modeloPatio, modeloSerra, modeloTrilheiros } from '@/lib/domain/modelos/setores';

/** Modelo do relatório de um setor: cada setor tem seu adaptador, o desenho é sempre o mesmo. */
export function modeloDoSetor(r: RelatorioSetor, id: string, ctx: ContextoModelo): ModeloRelatorio {
  switch (r.slug) {
    case 'patio': return modeloPatio(r, id, ctx);
    case 'serra': return modeloSerra(r, id, ctx);
    case 'geracao': return modeloGeracao(r, id, ctx);
    case 'estaleiro': return modeloEstaleiro(r, id, ctx);
    case 'trilheiros': return modeloTrilheiros(r, id, ctx);
    case 'caminhoes': return modeloCaminhoes(r, id, ctx);
  }
}

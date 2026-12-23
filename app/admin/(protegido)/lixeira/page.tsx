import { requireAdmin } from '@/lib/services/requireAdmin';
import { listarChegadasExcluidas, listarLixeira } from '@/lib/services/lixeira';
import { listarDescartados } from '@/lib/services/descarte';
import { prisma } from '@/lib/db';
import { restaurarDescartadoAction, restaurarMaterialDaLixeiraAction } from './actions';
import { BotaoRestaurarItem } from './BotaoRestaurarItem';
import { BotaoRestaurar } from './BotaoRestaurar';
import { BotaoRestaurarChegada } from './BotaoRestaurarChegada';

export const dynamic = 'force-dynamic';

export default async function LixeiraPage() {
  await requireAdmin();
  const [itens, chegadas, descartados, materiais] = await Promise.all([
    listarLixeira(),
    listarChegadasExcluidas(),
    listarDescartados(),
    prisma.estoqueMaterial.findMany({ where: { excluidoEm: { not: null } }, orderBy: { excluidoEm: 'desc' }, select: { id: true, nome: true, excluidoEm: true } }),
  ]);
  const quando = (d: Date) => d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
  const outros = [
    ...descartados.map((d) => ({ chave: d.id, tipo: d.tipo, rotulo: d.rotulo, por: d.excluidoPorNome, em: d.excluidoEm, restaurar: restaurarDescartadoAction.bind(null, d.id) })),
    ...materiais.map((m) => ({ chave: m.id, tipo: 'Material do estoque', rotulo: m.nome, por: '-', em: m.excluidoEm!, restaurar: restaurarMaterialDaLixeiraAction.bind(null, m.id) })),
  ].sort((a, b) => b.em.getTime() - a.em.getTime());

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6">
      <div>
        <h1 className="font-condensed text-2xl font-bold uppercase tracking-wide text-ink">Lixeira</h1>
        <p className="text-sm text-ink-muted">
          Tudo que foi excluído no sistema. Restaurar traz de volta como estava.
        </p>
      </div>
      {chegadas.length > 0 && (
        <div className="card tbl-cards overflow-hidden">
          <div className="p-3 font-condensed text-sm font-bold uppercase tracking-wide text-ink-muted">Chegadas excluídas pelo Pátio</div>
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className="p-3 text-left">Caminhão</th>
                <th className="p-3 text-left">Motivo</th>
                <th className="p-3 text-left">Excluída por</th>
                <th className="p-3 text-left">Quando</th>
                <th className="p-3 text-right">Ação</th>
              </tr>
            </thead>
            <tbody>
              {chegadas.map((c) => (
                <tr key={c.id}>
                  <td data-label="Caminhão" className="p-3 font-semibold">{[c.placaCarreta || c.placaCavalo, c.origem].filter(Boolean).join(' · ') || 'Chegada'}</td>
                  <td data-label="Motivo" className="p-3">{c.excluidaMotivo}</td>
                  <td data-label="Excluída por" className="p-3">{c.excluidaPor}</td>
                  <td data-label="Quando" className="p-3 font-mono">
                    {c.excluidaEm?.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })}
                  </td>
                  <td data-label="Ação" className="p-3 text-right"><BotaoRestaurarChegada chegadaId={c.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {outros.length > 0 && (
        <div className="card divide-y divide-line">
          {outros.map((o) => (
            <div key={o.chave} className="flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{o.rotulo}</p>
                <p className="text-xs text-ink-muted">{o.tipo} · {o.por} · {quando(o.em)}</p>
              </div>
              <BotaoRestaurarItem restaurar={o.restaurar} />
            </div>
          ))}
        </div>
      )}
      <div className="card tbl-cards overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="p-3 text-left">Item</th>
              <th className="p-3 text-left">Tipo</th>
              <th className="p-3 text-left">Excluído por</th>
              <th className="p-3 text-left">Quando</th>
              <th className="p-3 text-right">Ação</th>
            </tr>
          </thead>
          <tbody>
            {itens.length === 0 && (
              <tr>
                <td colSpan={5} className="p-4 text-center text-ink-muted">Nenhum recebido ou remetido excluído.</td>
              </tr>
            )}
            {itens.map((i) => (
              <tr key={i.id}>
                <td data-label="Item" className="p-3 font-semibold">
                  {i.rotulo}
                  {i.motivo && <span className="block text-xs font-normal text-ink-muted">Motivo: {i.motivo}</span>}
                </td>
                <td data-label="Tipo" className="p-3">{i.tipo === 'RECEBIMENTO' ? 'Recebido' : 'Remetido'}</td>
                <td data-label="Excluído por" className="p-3">{i.excluidoPorNome}</td>
                <td data-label="Quando" className="p-3 font-mono">
                  {i.excluidoEm.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })}
                </td>
                <td data-label="Ação" className="p-3 text-right"><BotaoRestaurar lixeiraId={i.id} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}

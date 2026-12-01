import { requirePortaria } from '@/lib/services/requirePortaria';
import { listarChegadasPortaria } from '@/lib/services/chegada';
import { listarOrigensUsadas } from '@/lib/services/origensUsadas';
import { AtualizarAuto } from '@/components/AtualizarAuto';
import { EstadoVazio } from '@/components/ui/EstadoVazio';
import { ContadorAnimado } from '@/components/ui/ContadorAnimado';
import { AtivarAvisos } from '@/components/patio/AtivarAvisos';
import { SaudacaoPortaria, linhaResumo } from '@/components/portaria/SaudacaoPortaria';
import { chavePublicaPush } from '@/lib/services/push';
import { BotaoNovaChegada } from './BotaoNovaChegada';
import { CartaoChegada } from './CartaoChegada';
import { SecaoLista } from '@/components/portaria/SecaoLista';

export const dynamic = 'force-dynamic';

export default async function PortariaRecebimentosPage() {
  const { nome } = await requirePortaria();
  const [itens, origens] = await Promise.all([listarChegadasPortaria(), listarOrigensUsadas()]);
  // Dentro de cada seção, quem chegou primeiro aparece primeiro (igual ao Pátio). Já saíram: a saída mais recente primeiro.
  const momento = (c: (typeof itens)[number]) => (c.liberadaEm ?? c.criadoEm).getTime();
  const doEstado = (e: (typeof itens)[number]['estado']) => itens.filter((i) => i.estado === e).sort((a, b) => momento(a) - momento(b));
  const descarregados = doEstado('RECEBIDA');
  const rascunhos = doEstado('AGUARDANDO_LIBERACAO');
  const noPatio = doEstado('LIBERADA');
  const sairam = itens.filter((i) => i.estado === 'SAIU').sort((a, b) => (b.saidaEm?.getTime() ?? 0) - (a.saidaEm?.getTime() ?? 0));
  const paraRegistrar = itens.filter((i) => i.estado === 'AGUARDANDO_LIBERACAO').length;
  const aguardandoPatio = itens.filter((i) => i.estado === 'LIBERADA').length;
  const podemSair = itens.filter((i) => i.estado === 'RECEBIDA').length;

  return (
    <div className="portaria-tela mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
      <AtualizarAuto segundos={20} />
      <SaudacaoPortaria
        nome={nome}
        linha={linhaResumo(
          [
            { n: podemSair, singular: 'pode sair', plural: 'podem sair' },
            { n: aguardandoPatio, singular: 'aguardando o Pátio', plural: 'aguardando o Pátio' },
          ],
          'Nenhum caminhão pedindo ação agora.',
        )}
      />

      <div className="space-y-1">
        <h1 className="page-title">Descarga</h1>
        <p className="text-sm text-ink-muted">Caminhões que chegam para descarregar. Toque num cartão para ver e preencher os dados.</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="stat-tile pend-tile">
          <p className="stat-label">Para registrar</p>
          <p className="stat-value">
            <ContadorAnimado valor={paraRegistrar} />
          </p>
          <p className="stat-unit">chegadas sem registro</p>
        </div>
        <div className="stat-tile pend-tile">
          <p className="stat-label">Aguardando o Pátio</p>
          <p className="stat-value">
            <ContadorAnimado valor={aguardandoPatio} />
          </p>
          <p className="stat-unit">já registradas</p>
        </div>
        <div className="stat-tile pend-tile">
          <p className="stat-label">Podem sair</p>
          <p className={`stat-value ${podemSair > 0 ? 'accent' : ''}`}>
            <ContadorAnimado valor={podemSair} />
          </p>
          <p className="stat-unit">já descarregados</p>
        </div>
      </div>


      <BotaoNovaChegada />

      <AtivarAvisos chavePublica={chavePublicaPush()} titulo="Avisos do Pátio" descricao="Receba um aviso neste aparelho quando o Pátio liberar uma carreta ou terminar de descarregar um caminhão." ocultarQuandoLigado />

      {itens.length === 0 ? (
        <EstadoVazio titulo="Nenhum caminhão aguardando" texto="Toque em “Nova chegada” quando um caminhão chegar." />
      ) : (
        <div className="space-y-6">
          <SecaoLista titulo="Descarregados — podem sair" cor="ok" quantidade={descarregados.length} explicacao="O Pátio terminou de descarregar. Quando o caminhão passar pelo portão, abra o cartão e toque em “Saída confirmada”.">
            {descarregados.map((item) => <CartaoChegada key={item.id} item={item} origens={origens} />)}
          </SecaoLista>
          <SecaoLista titulo="Para registrar a chegada" cor="info" quantidade={rascunhos.length} explicacao="Abra o cartão, digite o telefone do motorista (os dados aparecem se ele já veio antes) e toque em “Registrar chegada”.">
            {rascunhos.map((item) => <CartaoChegada key={item.id} item={item} origens={origens} />)}
          </SecaoLista>
          <SecaoLista titulo="Chegaram — aguardando o Pátio" cor="warn" quantidade={noPatio.length} explicacao="Na ordem de chegada. O Pátio vai descarregar; você recebe um aviso quando terminar.">
            {noPatio.map((item) => <CartaoChegada key={item.id} item={item} origens={origens} />)}
          </SecaoLista>
          <SecaoLista titulo="Já saíram" cor="muted" quantidade={sairam.length} explicacao="Só para consulta. A saída mais recente aparece primeiro.">
            {sairam.map((item) => <CartaoChegada key={item.id} item={item} origens={origens} />)}
          </SecaoLista>
        </div>
      )}
    </div>
  );
}

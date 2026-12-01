import { requirePortaria } from '@/lib/services/requirePortaria';
import { listarPortaria } from '@/lib/services/portaria';
import { listarOrigensUsadas } from '@/lib/services/origensUsadas';
import { AtualizarAuto } from '@/components/AtualizarAuto';
import { EstadoVazio } from '@/components/ui/EstadoVazio';
import { ContadorAnimado } from '@/components/ui/ContadorAnimado';
import { AtivarAvisos } from '@/components/patio/AtivarAvisos';
import { SaudacaoPortaria, linhaResumo } from '@/components/portaria/SaudacaoPortaria';
import { LembretesSaidaPortaria } from './LembretesSaidaPortaria';
import { chavePublicaPush } from '@/lib/services/push';
import { CartaoPortaria } from './CartaoPortaria';
import { NovoEnvioPortaria } from './NovoEnvioPortaria';
import { SecaoLista } from '@/components/portaria/SecaoLista';

export const dynamic = 'force-dynamic';

export default async function PortariaPage() {
  const { nome } = await requirePortaria();
  const [itens, origens] = await Promise.all([listarPortaria(), listarOrigensUsadas()]);
  // Dentro de cada seção, quem chegou primeiro aparece primeiro (igual ao Pátio). Já saíram: a saída mais recente primeiro.
  const chegada = (c: (typeof itens)[number]) => (c.chegadaPortariaEm ?? c.createdAt).getTime();
  const doEstado = (e: (typeof itens)[number]['estado']) => itens.filter((i) => i.estado === e).sort((a, b) => chegada(a) - chegada(b));
  const liberadas = doEstado('LIBERADA');
  const chegaram = doEstado('CHEGOU');
  const esperandoLista = doEstado('AGUARDANDO_CARRETA');
  const sairam = itens.filter((i) => i.estado === 'SAIU').sort((a, b) => (b.saidaPortariaEm?.getTime() ?? 0) - (a.saidaPortariaEm?.getTime() ?? 0));
  const esperando = itens.filter((i) => i.estado === 'AGUARDANDO_CARRETA').length;
  const aguardandoPatio = itens.filter((i) => i.estado === 'CHEGOU').length;
  const podemSair = itens.filter((i) => i.estado === 'LIBERADA').length;

  return (
    <div className="portaria-tela mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
      <AtualizarAuto segundos={15} />
      <SaudacaoPortaria
        nome={nome}
        linha={linhaResumo(
          [
            { n: podemSair, singular: 'pode sair', plural: 'podem sair' },
            { n: aguardandoPatio, singular: 'aguardando o Pátio', plural: 'aguardando o Pátio' },
          ],
          'Nenhuma carreta pedindo ação agora.',
        )}
      />

      <div className="space-y-1">
        <h1 className="page-title">Carga</h1>
        <p className="text-sm text-ink-muted">Carretas que saem carregadas. Toque num cartão para ver e preencher os dados.</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="stat-tile pend-tile">
          <p className="stat-label">Esperando chegar</p>
          <p className="stat-value">
            <ContadorAnimado valor={esperando} />
          </p>
          <p className="stat-unit">avisadas pelo Pátio</p>
        </div>
        <div className="stat-tile pend-tile">
          <p className="stat-label">Aguardando o Pátio</p>
          <p className="stat-value">
            <ContadorAnimado valor={aguardandoPatio} />
          </p>
          <p className="stat-unit">já chegaram</p>
        </div>
        <div className="stat-tile pend-tile">
          <p className="stat-label">Podem sair</p>
          <p className={`stat-value ${podemSair > 0 ? 'accent' : ''}`}>
            <ContadorAnimado valor={podemSair} />
          </p>
          <p className="stat-unit">liberadas pelo Pátio</p>
        </div>
      </div>


      <NovoEnvioPortaria origens={origens} />

      <AtivarAvisos chavePublica={chavePublicaPush()} titulo="Avisos do Pátio" descricao="Receba um aviso neste aparelho quando o Pátio liberar uma carreta ou terminar de descarregar um caminhão." ocultarQuandoLigado />

      {itens.length === 0 ? (
        <EstadoVazio titulo="Nenhuma carga em andamento" texto="Quando o Pátio cadastrar uma carga, ela aparece aqui." />
      ) : (
        <div className="space-y-6">
          <SecaoLista titulo="Podem sair" cor="ok" quantidade={liberadas.length} explicacao="O Pátio já liberou. Quando a carreta passar pelo portão, abra o cartão e toque em “Saída confirmada”.">
            {liberadas.map((item) => <CartaoPortaria key={item.id} item={item} origens={origens} />)}
          </SecaoLista>
          <SecaoLista titulo="Chegaram — aguardando o Pátio" cor="warn" quantidade={chegaram.length} explicacao="Na ordem de chegada. O Pátio vai carregar e liberar; você recebe um aviso quando puder sair.">
            {chegaram.map((item) => <CartaoPortaria key={item.id} item={item} origens={origens} />)}
          </SecaoLista>
          <SecaoLista titulo="Esperando a carreta chegar" cor="info" quantidade={esperandoLista.length} explicacao="Cargas que o Pátio avisou. Quando a carreta chegar, abra o cartão, confira os dados e toque em “Registrar chegada”.">
            {esperandoLista.map((item) => <CartaoPortaria key={item.id} item={item} origens={origens} />)}
          </SecaoLista>
          <SecaoLista titulo="Já saíram" cor="muted" quantidade={sairam.length} explicacao="Só para consulta. A saída mais recente aparece primeiro.">
            {sairam.map((item) => <CartaoPortaria key={item.id} item={item} origens={origens} />)}
          </SecaoLista>
        </div>
      )}
      <LembretesSaidaPortaria />
    </div>
  );
}

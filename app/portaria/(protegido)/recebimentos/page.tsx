import { requirePortaria } from '@/lib/services/requirePortaria';
import { listarChegadasPortaria } from '@/lib/services/chegada';
import { listarLocais } from '@/lib/services/locais';
import { AtualizarAuto } from '@/components/AtualizarAuto';
import { AtivarAvisos } from '@/components/patio/AtivarAvisos';
import { SaudacaoPortaria, linhaResumo } from '@/components/portaria/SaudacaoPortaria';
import { chavePublicaPush } from '@/lib/services/push';
import { BotaoNovaChegada } from './BotaoNovaChegada';
import { CartaoChegada } from './CartaoChegada';
import { AbasPortaria } from '@/components/portaria/AbasPortaria';

export const dynamic = 'force-dynamic';

export default async function PortariaRecebimentosPage() {
  const { nome } = await requirePortaria();
  const [itens, origens] = await Promise.all([listarChegadasPortaria(), listarLocais()]);
  // Dentro de cada seção, quem chegou primeiro aparece primeiro (igual ao Pátio). Já saíram: a saída mais recente primeiro.
  const momento = (c: (typeof itens)[number]) => (c.liberadaEm ?? c.criadoEm).getTime();
  const doEstado = (e: (typeof itens)[number]['estado']) => itens.filter((i) => i.estado === e).sort((a, b) => momento(a) - momento(b));
  // Carga e descarga: depois de descarregar, continua no pátio até o Pátio confirmar o carregamento.
  const faltaCarregar = (c: (typeof itens)[number]) => c.cargaDescarga && !c.cargaCarregadaEm;
  const podemIr = doEstado('RECEBIDA').filter((c) => !faltaCarregar(c));
  const rascunhos = doEstado('AGUARDANDO_LIBERACAO');
  const noPatio = [...doEstado('LIBERADA'), ...doEstado('RECEBIDA').filter(faltaCarregar)];
  const sairam = itens.filter((i) => i.estado === 'SAIU').sort((a, b) => (b.saidaEm?.getTime() ?? 0) - (a.saidaEm?.getTime() ?? 0));
  const aguardandoPatio = noPatio.length;
  const podemSair = podemIr.length;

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
        <p className="text-sm text-ink-muted">Caminhões que chegam para descarregar.</p>
      </div>

      <BotaoNovaChegada />

      <AbasPortaria
        abas={[
          {
            id: 'sair',
            rotulo: 'Podem sair',
            cor: 'ok',
            quantidade: podemIr.length,
            explicacao: 'O Pátio terminou. Quando o caminhão passar pelo portão, toque em “Confirmar saída”.',
            vazio: 'Nenhum caminhão pronto para sair agora.',
            conteudo: podemIr.map((item) => <CartaoChegada key={item.id} item={item} origens={origens} />),
          },
          {
            id: 'registrar',
            rotulo: 'Registrar',
            cor: 'info',
            quantidade: rascunhos.length,
            explicacao: 'Falta registrar a chegada. Comece pelo telefone do motorista: se ele já veio antes, os dados aparecem.',
            vazio: 'Nenhuma chegada para registrar. Quando um caminhão chegar, toque em “Nova chegada”.',
            conteudo: rascunhos.map((item) => <CartaoChegada key={item.id} item={item} origens={origens} />),
          },
          {
            id: 'patio',
            rotulo: 'No pátio',
            cor: 'warn',
            quantidade: noPatio.length,
            explicacao: 'Já chegaram. O Pátio descarrega na ordem; você não precisa fazer nada agora.',
            vazio: 'Nenhum caminhão no pátio agora.',
            conteudo: noPatio.map((item) => <CartaoChegada key={item.id} item={item} origens={origens} />),
          },
          {
            id: 'sairam',
            rotulo: 'Já saíram',
            cor: 'muted',
            quantidade: sairam.length,
            explicacao: 'Só para consulta. A saída mais recente aparece primeiro.',
            vazio: 'Nenhuma saída registrada ainda.',
            conteudo: sairam.map((item) => <CartaoChegada key={item.id} item={item} origens={origens} />),
          },
        ]}
      />

      <AtivarAvisos chavePublica={chavePublicaPush()} titulo="Avisos do Pátio" descricao="Receba um aviso neste aparelho quando o Pátio liberar uma carreta ou terminar de descarregar um caminhão." ocultarQuandoLigado />
    </div>
  );
}

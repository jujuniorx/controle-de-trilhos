import { requirePortaria } from '@/lib/services/requirePortaria';
import { listarPortaria } from '@/lib/services/portaria';
import { listarLocais } from '@/lib/services/locais';
import { AtualizarAuto } from '@/components/AtualizarAuto';
import { AtivarAvisos } from '@/components/patio/AtivarAvisos';
import { SaudacaoPortaria, linhaResumo } from '@/components/portaria/SaudacaoPortaria';
import { LembretesSaidaPortaria } from './LembretesSaidaPortaria';
import { chavePublicaPush } from '@/lib/services/push';
import { CartaoPortaria } from './CartaoPortaria';
import { NovoEnvioPortaria } from './NovoEnvioPortaria';
import { AbasPortaria } from '@/components/portaria/AbasPortaria';

export const dynamic = 'force-dynamic';

export default async function PortariaPage() {
  const { nome } = await requirePortaria();
  const [itens, origens] = await Promise.all([listarPortaria(), listarLocais()]);
  // Dentro de cada seção, quem chegou primeiro aparece primeiro (igual ao Pátio). Já saíram: a saída mais recente primeiro.
  const chegada = (c: (typeof itens)[number]) => (c.chegadaPortariaEm ?? c.createdAt).getTime();
  const doEstado = (e: (typeof itens)[number]['estado']) => itens.filter((i) => i.estado === e).sort((a, b) => chegada(a) - chegada(b));
  const liberadas = doEstado('LIBERADA');
  const chegaram = doEstado('CHEGOU');
  const esperandoLista = doEstado('AGUARDANDO_CARRETA');
  const sairam = itens.filter((i) => i.estado === 'SAIU').sort((a, b) => (b.saidaPortariaEm?.getTime() ?? 0) - (a.saidaPortariaEm?.getTime() ?? 0));
  const aguardandoPatio = chegaram.length;
  const podemSair = liberadas.length;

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
        <p className="text-sm text-ink-muted">Carretas que saem carregadas.</p>
      </div>

      <NovoEnvioPortaria origens={origens} />

      <AbasPortaria
        abas={[
          {
            id: 'sair',
            rotulo: 'Podem sair',
            cor: 'ok',
            quantidade: liberadas.length,
            explicacao: 'O Pátio já liberou. Quando a carreta passar pelo portão, toque em “Confirmar saída”.',
            vazio: 'Nenhuma carreta liberada agora. Quando o Pátio liberar, ela aparece aqui.',
            conteudo: liberadas.map((item) => <CartaoPortaria key={item.id} item={item} origens={origens} />),
          },
          {
            id: 'patio',
            rotulo: 'No pátio',
            cor: 'warn',
            quantidade: chegaram.length,
            explicacao: 'Já chegaram. O Pátio carrega e libera; você não precisa fazer nada agora.',
            vazio: 'Nenhuma carreta no pátio agora.',
            conteudo: chegaram.map((item) => <CartaoPortaria key={item.id} item={item} origens={origens} />),
          },
          {
            id: 'chegar',
            rotulo: 'Vão chegar',
            cor: 'info',
            quantidade: esperandoLista.length,
            explicacao: 'O Pátio avisou que estas vêm carregar. Quando a carreta chegar, toque em “Registrar chegada”.',
            vazio: 'Nenhuma carreta esperada. Se chegar uma sem aviso, toque em “Nova chegada”.',
            conteudo: esperandoLista.map((item) => <CartaoPortaria key={item.id} item={item} origens={origens} />),
          },
          {
            id: 'sairam',
            rotulo: 'Já saíram',
            cor: 'muted',
            quantidade: sairam.length,
            explicacao: 'Só para consulta. A saída mais recente aparece primeiro.',
            vazio: 'Nenhuma saída registrada ainda.',
            conteudo: sairam.map((item) => <CartaoPortaria key={item.id} item={item} origens={origens} />),
          },
        ]}
      />

      <AtivarAvisos chavePublica={chavePublicaPush()} titulo="Avisos do Pátio" descricao="Receba um aviso neste aparelho quando o Pátio liberar uma carreta ou terminar de descarregar um caminhão." ocultarQuandoLigado />
      <LembretesSaidaPortaria />
    </div>
  );
}

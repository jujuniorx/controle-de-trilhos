import { requirePatioAcesso } from '@/lib/services/requirePatioAcesso';
import Link from 'next/link';
import { listarAguardandoChegada } from '@/lib/services/remetido';
import { AtualizarAuto } from '@/components/AtualizarAuto';
import { AtivarAvisos } from '@/components/patio/AtivarAvisos';
import { listarChegadasLiberadas } from '@/lib/services/chegada';
import { listarCarretasNaPortaria } from '@/lib/services/portaria';
import { CarretaNaPortaria } from '@/components/patio/CarretaNaPortaria';
import { DescarregadoBotao } from '@/components/patio/DescarregadoBotao';
import { CarregadoBotao } from '@/components/patio/CarregadoBotao';
import { normalizarLocal } from '@/lib/domain/local';
import { chavePublicaPush } from '@/lib/services/push';
import { SoSemInternet } from '@/components/patio/SoSemInternet';
import { MaisAcoes } from '@/components/ui/MaisAcoes';
import { ExcluirPatioBotao } from '@/components/patio/ExcluirPatioBotao';
import { excluirChegadaPatioAction } from './recebimentos/actions';
import { SaudacaoSetor } from '@/components/ui/SaudacaoSetor';
import { CabecalhoTela } from '@/components/ui/CabecalhoTela';
import { AbasPortaria } from '@/components/portaria/AbasPortaria';
import { linhaResumo } from '@/lib/domain/linhaResumo';
import { ICONE_CARGA } from '@/components/patio/icones';

async function contarAguardando(): Promise<number> {
  try {
    return (await listarAguardandoChegada()).length;
  } catch {
    return 0; // o aviso é só um extra: nunca derruba a tela inicial do Pátio
  }
}

async function carregarLiberadas() {
  try {
    return await listarChegadasLiberadas();
  } catch {
    return []; // idem: o aviso é um extra
  }
}

async function carregarCarretas() {
  try {
    return await listarCarretasNaPortaria();
  } catch {
    return []; // idem
  }
}

/** Dados que o Pátio precisa para atender o caminhão, sem abrir o registro. */
function dadosCaminhao(c: { motoristaNome: string | null; motoristaTelefone: string | null; placaCavalo: string | null; placaCarreta: string | null; placaCarreta2: string | null; capacidadeCarga: unknown; comprimentoCarreta: unknown; transportadora: string | null }): { rotulo: string; valor: string }[] {
  const linhas: { rotulo: string; valor: string }[] = [];
  if (c.transportadora) linhas.push({ rotulo: 'Empresa', valor: c.transportadora });
  if (c.motoristaNome) linhas.push({ rotulo: 'Motorista', valor: c.motoristaNome + (c.motoristaTelefone ? ` · ${c.motoristaTelefone}` : '') });
  const placas = [c.placaCavalo, c.placaCarreta, c.placaCarreta2].filter(Boolean).join(' / ');
  if (placas) linhas.push({ rotulo: 'Placas', valor: placas });
  if (c.capacidadeCarga) linhas.push({ rotulo: 'Limite de carga', valor: `${Number(c.capacidadeCarga)} t` });
  if (c.comprimentoCarreta) linhas.push({ rotulo: 'Comprimento', valor: `${Number(c.comprimentoCarreta)} m` });
  return linhas;
}

function hora(d: Date | null): string {
  return d ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) : '';
}

type Chegada = Awaited<ReturnType<typeof carregarLiberadas>>[number];

/** Caminhão de descarga: o que fazer com ele muda conforme a etapa (descarregar, carregar ou medir). */
function CartaoCaminhao({ c, etapa }: { c: Chegada; etapa: 'descarregar' | 'carregar' | 'medir' }) {
  const placa = c.placaCarreta || c.placaCavalo || 'Caminhão';
  const destino = c.destinoCarga ? `Vai para ${normalizarLocal(c.destinoCarga)}` : null;
  const origem = c.origem ? `Vem de ${normalizarLocal(c.origem)}` : null;
  const abrir = `/patio/recebimentos/novo?chegada=${c.id}`;
  const selo = etapa === 'descarregar' ? (c.cargaDescarga ? 'Descarregar e carregar' : 'Descarregar') : etapa === 'carregar' ? 'Descarregado' : c.saidaEm ? 'Já saiu' : 'Descarregado';
  const principal = etapa === 'carregar' ? destino : origem;
  return (
    <div className="card cartao-lista space-y-3" data-tom={etapa === 'descarregar' ? 'info' : 'warn'}>
      <div className="space-y-1">
        <div className="flex items-start justify-between gap-2">
          <p className="cartao-placa">{placa}</p>
          <span className={`badge ${etapa === 'descarregar' ? 'badge-info' : 'badge-warn'}`}>{selo}</span>
        </div>
        <p className="text-[1.06rem] font-bold leading-tight text-ink">{principal ?? <span className="text-warn">{etapa === 'carregar' ? 'Destino não informado' : 'Origem não informada'}</span>}</p>
        <p className="text-[.94rem] leading-snug text-ink-muted">
          {[c.ordemDia ? `Caminhão nº ${c.ordemDia}` : '', etapa === 'descarregar' && c.cargaDescarga ? `Depois carrega para ${c.destinoCarga ? normalizarLocal(c.destinoCarga) : 'destino não informado'}` : '', c.materialPrevisto].filter(Boolean).join(' · ')}
        </p>
      </div>
      <dl className="cartao-dados">
        {dadosCaminhao(c).map((d) => (
          <div key={d.rotulo}>
            <dt>{d.rotulo}</dt>
            <dd>{d.valor}</dd>
          </div>
        ))}
      </dl>
      {c.observacao && <p className="text-sm text-warn">Portaria: {c.observacao}</p>}
      {etapa === 'descarregar' && <DescarregadoBotao id={c.id} cargaDescarga={c.cargaDescarga} />}
      {etapa === 'carregar' && <CarregadoBotao id={c.id} />}
      {etapa === 'medir' && <Link href={abrir} className="btn btn-primary h-12 w-full">Medir os trilhos</Link>}
      <MaisAcoes>
        {etapa !== 'medir' && <Link href={abrir} className="btn btn-ghost btn-sm">Abrir a descarga</Link>}
        <ExcluirPatioBotao nome={placa} oQue="esta chegada" alvoId={c.id} aoConfirmar={excluirChegadaPatioAction} />
      </MaisAcoes>
    </div>
  );
}

export default async function PatioHomePage() {
  await requirePatioAcesso(); // a trava do layout não cobre pedidos só do miolo da página
  const [aguardando, liberadas, carretas] = await Promise.all([contarAguardando(), carregarLiberadas(), carregarCarretas()]);
  const descarregar = liberadas.filter((c) => !c.descarregadaEm);
  // Carga e descarga: depois de descarregar, espera o carregamento antes de sair.
  const caminhoesCarregar = liberadas.filter((c) => c.cargaDescarga && c.descarregadaEm && !c.cargaCarregadaEm && !c.saidaEm);
  const medir = liberadas.filter((c) => c.descarregadaEm && !caminhoesCarregar.includes(c));
  const carretasCarregar = carretas.filter((c) => c.status === 'AGUARDANDO_CHEGADA');
  const liberar = carretas.filter((c) => c.status !== 'AGUARDANDO_CHEGADA');
  const carregar = carretasCarregar.length + caminhoesCarregar.length;

  const carreta = (c: (typeof carretas)[number]) => (
    <CarretaNaPortaria
      key={c.id}
      id={c.id}
      ordemDia={c.ordemDia}
      placaCarreta={c.placaCarreta}
      placaCavalo={c.placaCavalo}
      origem={c.origem ? normalizarLocal(c.origem) : null}
      destino={c.destino ? normalizarLocal(c.destino) : null}
      detalhe={c.reservaPedido ? `Reserva ${c.reservaPedido}` : ''}
      observacao={c.observacaoPortaria}
      dados={dadosCaminhao(c)}
      chegouAs={hora(c.chegadaPortariaEm)}
      faltaConfirmar={c.status === 'AGUARDANDO_CHEGADA'}
    />
  );

  return (
    <div className="patio-tela mx-auto w-full max-w-3xl space-y-5 p-4 sm:p-6">
      <AtualizarAuto segundos={20} />
      <SaudacaoSetor
        frase={linhaResumo(
          [
            { n: descarregar.length, singular: 'para descarregar', plural: 'para descarregar' },
            { n: carregar, singular: 'para carregar', plural: 'para carregar' },
          ],
          'Nenhum caminhão esperando agora.',
        )}
      />
      <CabecalhoTela titulo="Pátio" />

      <AbasPortaria
        ultimaConsulta={false}
        abas={[
          {
            id: 'descarregar',
            rotulo: 'Descarregar',
            cor: 'info',
            quantidade: descarregar.length,
            explicacao: 'Caminhões que chegaram. Descarregue e toque em “Confirmar descarga”.',
            vazio: 'Nenhum caminhão para descarregar agora.',
            conteudo: descarregar.map((c) => <CartaoCaminhao key={c.id} c={c} etapa="descarregar" />),
          },
          {
            id: 'carregar',
            rotulo: 'Carregar',
            cor: 'warn',
            quantidade: carregar,
            explicacao: 'Já estão aqui. Carregue e toque no botão do cartão.',
            vazio: 'Nenhuma carreta para carregar agora.',
            conteudo: [...carretasCarregar.map(carreta), ...caminhoesCarregar.map((c) => <CartaoCaminhao key={c.id} c={c} etapa="carregar" />)],
          },
          {
            id: 'medir',
            rotulo: 'Medir',
            cor: 'warn',
            quantidade: medir.length,
            explicacao: 'Já descarregados. Falta medir os trilhos.',
            vazio: 'Nenhuma descarga para medir.',
            conteudo: medir.map((c) => <CartaoCaminhao key={c.id} c={c} etapa="medir" />),
          },
          {
            id: 'liberar',
            rotulo: 'Liberar',
            cor: 'ok',
            quantidade: liberar.length,
            explicacao: 'Carga medida. Toque em “Liberar carreta” para a Portaria deixar sair.',
            vazio: 'Nenhuma carreta para liberar agora.',
            conteudo: liberar.map(carreta),
          },
        ]}
      />

      {aguardando > 0 && (
        <SoSemInternet>
          <Link href="/patio/remetidos" className="tarefa">
            <span className="tarefa-icone">{ICONE_CARGA(22)}</span>
            <span className="tarefa-texto">{aguardando} {aguardando === 1 ? 'carga aguardando' : 'cargas aguardando'}</span>
            <span className="tarefa-botao">Ver</span>
          </Link>
        </SoSemInternet>
      )}

      <AtivarAvisos chavePublica={chavePublicaPush()} titulo="Aviso de chegada na Portaria" descricao="Receba um aviso neste tablet quando a Portaria registrar a chegada de uma carreta ou de um caminhão." ocultarQuandoLigado />
    </div>
  );
}

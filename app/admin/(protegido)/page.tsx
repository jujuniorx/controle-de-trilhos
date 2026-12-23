import { diasTrilheiroSemMotivo } from '@/lib/services/motivosTrilheiro';
import { diasCaminhaoSemMotivo } from '@/lib/services/relatorioCaminhoes';
import { diasGeracaoSemMotivo } from '@/lib/services/relatorioGeracao';
import { diasSemCausa } from '@/lib/services/relatorioEstaleiro';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { listarPendentesConferencia } from '@/lib/services/movimentacao';
import { listarAguardandoChegada } from '@/lib/services/remetido';
import { FABRICANTE_REEMPREGO, SOLDAS_POR_TLS, buscarDia, horasDoDia, paradasDaLinha, paradasEmAndamento } from '@/lib/services/producao';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { defeitosAtuais, preventivas, situacaoDosTrilheiros } from '@/lib/services/manutencaoTrilheiro';
import { tempoParadoDoMes } from '@/lib/services/manutencaoExtras';
import { ehLobster, nomeDoDefeito, type Gravidade } from '@/lib/domain/manutencaoTrilheiro';
import { normalizarLocal } from '@/lib/domain/local';
import { listarPortaria } from '@/lib/services/portaria';
import { listarChegadasPortaria } from '@/lib/services/chegada';
import { AnelPrazo } from '@/components/manutencao/Anel';
import { SaudacaoSetor } from '@/components/ui/SaudacaoSetor';
import { ICONES_NAV } from '@/components/admin/navItens';

export const dynamic = 'force-dynamic';

function hojeSP(): string {
  return new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

type Tarefa = { href: string; texto: string; botao: string; urgente?: boolean };

/** "Requer atenção": cada linha é uma tarefa com o botão que leva a ela. */
function Tarefas({ itens }: { itens: Tarefa[] }) {
  if (itens.length === 0) return <p className="card text-ink">Tudo em dia. Nenhuma pendência no momento.</p>;
  return (
    <ul className="tarefas">
      {itens.map((t) => (
        <li key={t.texto}>
          <Link href={t.href} className="tarefa" data-urgente={t.urgente ? 'true' : undefined}>
            <span className="tarefa-icone">{ICONES_NAV[t.href]}</span>
            <span className="tarefa-texto">{t.texto}</span>
            <span className="tarefa-botao">{t.botao}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Numero({ href, valor, rotulo, tom }: { href: string; valor: ReactNode; rotulo: string; tom?: 'warn' | 'bad' }) {
  return (
    <Link href={href} className="numero" data-tom={tom}>
      <b>{valor}</b>
      <span>{rotulo}</span>
    </Link>
  );
}

/** Tela inicial do Administrativo: o resumo do dia e a entrada para cada seção. */
export default async function AdminInicioPage() {
  const { nome } = await requireAdmin();
  const hoje = new Date(`${hojeSP()}T00:00:00Z`);
  const [movimentacoes, aguardandoChegada, dia, carretas, caminhoes] = await Promise.all([listarPendentesConferencia(), listarAguardandoChegada(), buscarDia(hoje), listarPortaria(), listarChegadasPortaria()]);

  // Manutenção dos trilheiros: se falhar, o resto do início continua aparecendo.
  const manutencao = await (async () => {
    try {
      const situacoes = await situacaoDosTrilheiros();
      const [defeitos, prevs, parado] = await Promise.all([defeitosAtuais(), preventivas(situacoes), tempoParadoDoMes()]);
      return { situacoes, defeitos, prevs, parado };
    } catch {
      return null;
    }
  })();

  // Dias do estaleiro abaixo da meta sem causa: sem isso o relatório fica com perda em apuração.
  const [semCausa, semMotivo, semMotivoCw, semMotivoTr] = await Promise.all([diasSemCausa(hojeSP()).catch(() => null), diasGeracaoSemMotivo(hojeSP()).catch(() => null), diasCaminhaoSemMotivo(hojeSP()).catch(() => null), diasTrilheiroSemMotivo(hojeSP()).catch(() => null)]);

  const linhas = dia?.linhas ?? [];
  const horas = new Set(horasDoDia(hoje));
  const doDia = linhas.filter((l) => horas.has(l.hora));
  const cortes = doDia.reduce((t, l) => t + (l.cortes ?? 0), 0);
  const paradaMin = doDia.reduce((t, l) => t + paradasDaLinha(l.paradas).reduce((s, p) => s + p.minutos, 0), 0);
  const tempoParado = !paradaMin ? '0 min' : paradaMin < 60 ? `${paradaMin} min` : `${Math.floor(paradaMin / 60)}h${String(paradaMin % 60).padStart(2, '0')}`;
  const ultima = doDia.at(-1);
  const sobra = dia?.sobraSaida ?? 0;
  const paradaAberta = doDia.flatMap((l) => paradasEmAndamento(l.paradas)).at(-1);
  const emReemprego = ultima?.fabricante === FABRICANTE_REEMPREGO;

  // Quem está na usina agora: primeiro o que já pode sair.
  const agora = [
    ...carretas
      .filter((c) => c.estado === 'LIBERADA' || c.estado === 'CHEGOU')
      .map((c) => ({ id: c.id, placa: c.placaCarreta || c.placaCavalo || 'Sem placa', cidade: c.destino ? `Vai para ${normalizarLocal(c.destino)}` : 'Destino não informado', sai: c.estado === 'LIBERADA', texto: c.estado === 'LIBERADA' ? 'Liberada pelo Pátio' : c.status === 'AGUARDANDO_CHEGADA' ? 'Carregando no pátio' : 'Carga medida, falta liberar' })),
    ...caminhoes
      .filter((c) => c.estado === 'LIBERADA' || c.estado === 'RECEBIDA')
      .map((c) => {
        const carregar = c.cargaDescarga && !c.cargaCarregadaEm;
        const sai = c.estado === 'RECEBIDA' && !carregar;
        return { id: c.id, placa: c.placaCarreta || c.placaCavalo || 'Sem placa', cidade: c.origem ? `Veio de ${normalizarLocal(c.origem)}` : 'Origem não informada', sai, texto: sai ? 'Descarregado' : c.estado === 'RECEBIDA' ? 'Descarregado, falta carregar' : 'Aguardando descarga' };
      }),
  ].sort((a, b) => Number(b.sai) - Number(a.sai));

  const n = (q: number, um: string, varios: string) => `${q} ${q === 1 ? um : varios}`;
  const parados = (manutencao?.situacoes ?? []).filter((x) => manutencao?.defeitos.some((d) => d.trilheiro === x.trilheiro && d.status !== 'CONCLUIDO' && (d.gravidade as Gravidade) === 'PAROU')).map((x) => x.trilheiro);
  const preventivasPendentes = (manutencao?.prevs ?? []).filter((p) => p.situacao.estado !== 'EM_DIA').length;
  const tarefas: Tarefa[] = [
    ...(parados.length ? [{ href: '/admin/manutencao', texto: `${parados.join(', ')}: defeito que parou o equipamento`, botao: 'Ver', urgente: true }] : []),
    ...(movimentacoes.length ? [{ href: '/admin/pendencias', texto: `${n(movimentacoes.length, 'movimentação', 'movimentações')} para conferir`, botao: 'Conferir' }] : []),
    ...(semCausa?.quantos ? [{ href: `/admin/relatorios/setor/estaleiro?ano=${semCausa.mes!.slice(0, 4)}`, texto: `${n(semCausa.quantos, 'dia do estaleiro sem causa', 'dias do estaleiro sem causa')}`, botao: 'Informar' }] : []),
    ...(semMotivo?.quantos ? [{ href: `/admin/relatorios/setor/geracao?ano=${semMotivo.ano}`, texto: `${n(semMotivo.quantos, 'dia da geração sem motivo', 'dias da geração sem motivo')}`, botao: 'Informar' }] : []),
    ...(semMotivoTr?.quantos ? [{ href: `/admin/usina?setor=trilheiros&data=${semMotivoTr.data}`, texto: `${n(semMotivoTr.quantos, 'dia sem motivo nos trilheiros', 'dias sem motivo nos trilheiros')}`, botao: 'Informar' }] : []),
    ...(semMotivoCw?.quantos ? [{ href: `/admin/relatorios/setor/caminhoes?ano=${semMotivoCw.ano}`, texto: `${n(semMotivoCw.quantos, 'dia sem solda sem motivo nos caminhões', 'dias sem solda sem motivo nos caminhões')}`, botao: 'Informar' }] : []),
    ...(preventivasPendentes ? [{ href: '/admin/manutencao', texto: `${n(preventivasPendentes, 'preventiva pendente', 'preventivas pendentes')}`, botao: 'Ver' }] : []),
  ];

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6">
      <SaudacaoSetor
        nome={nome}
        frase={tarefas.length === 0 ? 'Tudo em dia por aqui.' : tarefas.length === 1 ? '1 item requer atenção.' : `${tarefas.length} itens requerem atenção.`}
      />

      <section className="space-y-3" aria-labelledby="inicio-agora">
        <h1 id="inicio-agora" className="rotulo-secao">Requer atenção</h1>
        <Tarefas itens={tarefas} />
      </section>

      <section className="space-y-3" aria-labelledby="inicio-hoje">
        <h2 id="inicio-hoje" className="rotulo-secao">Hoje</h2>
        <div className="numeros">
          <Numero href="/admin/producao" valor={dia ? dia.totalSoldas : '—'} rotulo={dia ? 'soldas até agora' : 'soldas, sem lançamento'} />
          <Numero href="/admin/producao" valor={!dia ? '—' : emReemprego ? sobra : `${sobra} de ${SOLDAS_POR_TLS}`} rotulo={dia ? `soldas no TLS aberto · ${dia.tlsFormados} TLS hoje` : 'soldas no TLS aberto'} />
          <Numero href="/admin/producao" valor={paradaAberta ? `Desde ${paradaAberta.inicio}` : tempoParado} rotulo={paradaAberta ? 'estaleiro parado agora' : `parado no estaleiro · ${cortes} ${cortes === 1 ? 'corte' : 'cortes'}`} tom={paradaAberta ? 'warn' : undefined} />
          <Numero href="/admin/pendencias" valor={aguardandoChegada.length} rotulo={aguardandoChegada.length === 1 ? 'remetido a caminho' : 'remetidos a caminho'} />
        </div>
      </section>

      {manutencao && (
        <section className="space-y-3" aria-labelledby="inicio-manutencao">
          <h2 id="inicio-manutencao" className="rotulo-secao">Trilheiros</h2>
          <div className="grade-trilheiros">
            {manutencao.situacoes.map((s) => {
              const todos = manutencao.defeitos.filter((d) => d.trilheiro === s.trilheiro && d.status !== 'CONCLUIDO');
              const abertos = todos.filter((d) => !ehLobster(d));
              const lobster = todos.filter(ehLobster);
              const parou = todos.filter((d) => (d.gravidade as Gravidade) === 'PAROU');
              const pendentes = manutencao.prevs.filter((p) => p.trilheiro === s.trilheiro && p.situacao.estado !== 'EM_DIA').length;
              const mes = manutencao.parado.trilheiros.find((x) => x.trilheiro === s.trilheiro);
              return (
                <Link key={s.trilheiro} href="/admin/manutencao" className="card trilheiro" data-parado={parou.length ? 'true' : undefined}>
                  <AnelPrazo dia={s.dia} prazo={s.prazo} estado={s.estado} tamanho={92} />
                  <span className="trilheiro-texto">
                    <span className="cartao-placa">{s.trilheiro}</span>
                    <b className={s.estado === 'ESTOUROU' ? 'text-bad' : s.estado === 'PERTO' ? 'text-warn' : s.estado ? 'text-ok' : 'text-ink-muted'}>{s.frase}</b>
                    {parou.length > 0 && <b className="text-bad">Parado: {parou.map((d) => nomeDoDefeito(d.parte, d.item)).join(', ')}</b>}
                    <span className="trilheiro-chips">
                      <i>{abertos.length ? `${abertos.length} ${abertos.length === 1 ? 'defeito' : 'defeitos'}` : 'Sem defeito'}</i>
                      {lobster.length > 0 && <i>Lobster: {lobster.length}</i>}
                      {pendentes > 0 && <i>{pendentes} {pendentes === 1 ? 'preventiva' : 'preventivas'}</i>}
                      {mes && mes.ms > 0 && <i>{mes.texto} parado no mês</i>}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="space-y-3" aria-labelledby="inicio-patio">
        <h2 id="inicio-patio" className="rotulo-secao">Portaria e pátio agora</h2>
        {agora.length === 0 ? (
          <p className="vazio-tracejado">Nenhum caminhão na usina agora.</p>
        ) : (
          <div className="grade-cartoes">
            {agora.slice(0, 6).map((c) => (
              <Link key={c.id} href="/admin/portaria" className="card cartao-lista" data-tom={c.sai ? 'ok' : 'warn'}>
                <span className="flex items-start justify-between gap-2">
                  <span className="cartao-placa">{c.placa}</span>
                  <span className={`badge ${c.sai ? 'badge-ok' : 'badge-warn'}`}>{c.sai ? 'Pode sair' : 'No pátio'}</span>
                </span>
                <b className="mt-1 block text-ink">{c.cidade}</b>
                <span className="block text-[.94rem] text-ink-muted">{c.texto}</span>
              </Link>
            ))}
          </div>
        )}
        {agora.length > 6 && <Link href="/admin/portaria" className="btn btn-ghost btn-sm">Ver os {agora.length}</Link>}
      </section>
    </main>
  );
}

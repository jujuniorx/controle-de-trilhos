import { TrilhoAoVivo } from '@/components/producao/TrilhoAoVivo';
import { rotuloPerfil } from '@/lib/domain/perfil';
import { redirect } from 'next/navigation';
import { podeLancarProducao } from '@/lib/services/producaoAcessoServidor';
import { RascunhoAutomatico } from '@/components/producao/RascunhoAutomatico';
import { Bloco } from '@/components/producao/Bloco';
import { ParadasDaHora } from '@/components/producao/ParadasDaHora';
import { MotivosParada } from '@/components/producao/MotivosParada';
import { REUNIAO_DDS } from '@/components/producao/motivos';
import { PerguntaTls } from '@/components/producao/PerguntaTls';
import { MAX_PARADAS_HORA, PERFIS_PRODUCAO, FABRICANTE_REEMPREGO, SOLDAS_POR_TLS, buscarDia, horasDoDia, paradasDaLinha, paradasEmAndamento, respostaTlsDaLinha, sobraAntesDe } from '@/lib/services/producao';
import { TrocaTopo } from '@/components/producao/TrocaTopo';
import { salvarProducaoAction } from './actions';
import { cadastros } from '@/lib/services/configuracao';
import { AlternarTema } from '@/components/ui/AlternarTema';
import { NavegacaoTopo } from '@/components/ui/NavegacaoTopo';
import { BotaoEnviar } from '@/components/ui/BotaoEnviar';
import { CelulasParada } from '@/components/producao/CelulasParada';
import { SaudacaoSetor } from '@/components/ui/SaudacaoSetor';
import { CabecalhoTela } from '@/components/ui/CabecalhoTela';
import { MarcaSetor } from '@/components/ui/MarcaSetor';
import { CampoContagem } from '@/components/producao/CampoContagem';
import { BotaoHoraAgora } from '@/components/producao/BotaoHoraAgora';
import { nomesDosSoldadores } from '@/lib/domain/soldadores';
import { FarolAmostras } from '@/components/producao/FarolAmostras';
import { carregarFarol } from '@/lib/services/farolAmostras';

export const dynamic = 'force-dynamic';

function hojeSP(): string {
  return new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export default async function ProducaoPage({ searchParams }: { searchParams: Promise<{ data?: string; ok?: string }> }) {
  if (!(await podeLancarProducao())) redirect('/producao/login');
  const params = await searchParams;
  const dataTexto = /^\d{4}-\d{2}-\d{2}$/.test(params.data ?? '') ? (params.data as string) : hojeSP();
  const data = new Date(`${dataTexto}T00:00:00Z`);
  const hoje = hojeSP();
  const [dia, sobraEntrada, farol] = await Promise.all([buscarDia(data), sobraAntesDe(data), carregarFarol(hoje)]);
  const horas = horasDoDia(data);
  // Marcas da tela Configurações > Cadastros; uma marca já gravada no dia continua aparecendo mesmo se saiu da lista.
  const marcasDoDia = [dia?.fabricante, ...(dia?.linhas ?? []).map((l) => l.fabricante)].filter((f): f is string => !!f);
  const FABRICANTES_PRODUCAO = [...new Set([...(await cadastros()).fabricantes, ...marcasDoDia])];
  const porHora = new Map((dia?.linhas ?? []).map((l) => [l.hora, l]));
  const tlsForm = {
    ajusteTls: dia?.ajusteTls ?? 0,
    horas,
    sobraEntrada,
    perfilSalvo: dia?.perfil ?? PERFIS_PRODUCAO[0],
    perfisSalvos: Object.fromEntries((dia?.linhas ?? []).map((l) => [l.hora, l.perfil])),
    fabricanteSalvo: dia?.fabricante ?? FABRICANTES_PRODUCAO[0],
    fabricantesSalvos: Object.fromEntries((dia?.linhas ?? []).map((l) => [l.hora, l.fabricante])),
  };
  // Dia lançado antes da separação do 60 continua mostrando o TR60 que já tinha, para não trocar sozinho.
  const perfisDoDia = [dia?.perfil, ...(dia?.linhas ?? []).map((l) => l.perfil)].filter((p): p is string => !!p && !(PERFIS_PRODUCAO as readonly string[]).includes(p));
  const opcoesPerfil: string[] = [...PERFIS_PRODUCAO, ...new Set(perfisDoDia)];
  const terminouEmReemprego = dia?.linhas.at(-1)?.fabricante === FABRICANTE_REEMPREGO;
  // Trocas salvas: a hora em que o trilho ou a marca mudou em relacao a hora anterior.
  const trocaPerfilHora = new Map<string, string>();
  const trocaFabricanteHora = new Map<string, string>();
  let perfilAnterior = dia?.perfil ?? PERFIS_PRODUCAO[0];
  let fabricanteAnterior = dia?.fabricante ?? FABRICANTES_PRODUCAO[0];
  for (const hora of horas) {
    const l = porHora.get(hora);
    if (!l) continue;
    if (l.perfil !== perfilAnterior) { trocaPerfilHora.set(hora, l.perfil); perfilAnterior = l.perfil; }
    if (l.fabricante !== fabricanteAnterior) { trocaFabricanteHora.set(hora, l.fabricante); fabricanteAnterior = l.fabricante; }
  }

  const nomesDoDia = nomesDosSoldadores(dia?.soldadores);
  // A hora de agora nasce aberta (fora do expediente ou em outro dia, nenhuma).
  const horaAgora = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(11, 13) + ':00';
  const horaAberta = dataTexto === hoje && horas.includes(horaAgora) ? horaAgora : null;
  // Quem lança a hora que acabou de passar também a encontra aberta, se ainda estiver em branco.
  const horaAntes = horaAberta ? horas[horas.indexOf(horaAberta) - 1] : undefined;
  const abertas = new Set([horaAberta, horaAntes && horaAntes !== '12:00' && !porHora.has(horaAntes) ? horaAntes : null].filter(Boolean));

  return (
    <div className="area-admin setor-producao min-h-screen">
      <header className="ct-topbar sticky top-0 z-30 flex items-center justify-between gap-3 px-4">
        <MarcaSetor setor="Produção" nome="Estaleiro de solda" />
        <div className="flex items-center gap-2">
          <NavegacaoTopo inicioArea="/admin" />
          <AlternarTema />
        </div>
      </header>
    <main className="mx-auto w-full max-w-3xl space-y-5 px-4 py-5">
      <SaudacaoSetor
        nomes={nomesDoDia}
        frase={dia ? `${dia.totalSoldas} ${dia.totalSoldas === 1 ? 'solda' : 'soldas'} no dia até agora.` : 'Informe o soldador para começar o dia.'}
      />
      <CabecalhoTela titulo={dataTexto === hoje ? 'Hoje' : dataTexto.split('-').reverse().join('/')} />
      {params.ok === '1' && <p role="status" className="rounded-lg border border-ok/40 bg-ok/10 p-3 text-sm">Dia salvo. Soldas: {dia?.totalSoldas ?? 0}, TLS formados: {dia?.tlsFormados ?? 0}, {terminouEmReemprego ? `TLS de reemprego em aberto: ${dia?.sobraSaida ?? 0} soldas.` : `sobra para amanhã: ${dia?.sobraSaida ?? 0} de ${SOLDAS_POR_TLS}.`}</p>}

      {farol && (
        <FarolAmostras
          farol={farol}
          formId={dataTexto === hoje ? 'form-producao' : undefined}
          hoje={hoje}
          perfilPadrao={rotuloPerfil(dia?.perfil ?? PERFIS_PRODUCAO[0])}
          opcoesPerfil={opcoesPerfil.map((v) => ({ valor: v, rotulo: rotuloPerfil(v) }))}
        />
      )}
      <form id="form-producao" action={salvarProducaoAction} className="space-y-6">
        <RascunhoAutomatico data={dataTexto} {...tlsForm} />
        {/* TLS em montagem ao vivo, preso no topo enquanto o soldador rola as horas. */}
        <TrilhoAoVivo formId="form-producao" data={dataTexto} {...tlsForm} />
        {/* Dados do dia: já preenchidos, viram uma linha. Abrem para corrigir ou trocar de trilho. */}
        <Bloco className="card prod-dia" aberto={!dia}>
          <summary>
            <span>
              <b>{dia ? `${dia.soldadores} · ${rotuloPerfil(dia.perfil)} · ${dia.fabricante}` : 'Informe o soldador e o trilho do dia'}</b>
              <small>{dataTexto.split('-').reverse().join('/')}{dia ? ' · toque para corrigir ou trocar o trilho' : ''}</small>
            </span>
          </summary>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="field"><label htmlFor="data">Data</label><input id="data" name="data" type="date" defaultValue={dataTexto} required className="h-11" /></div>
            <div className="field sm:col-span-2"><label htmlFor="soldadores">Soldador</label><input id="soldadores" name="soldadores" defaultValue={dia?.soldadores ?? ''} placeholder="Nome do soldador" required className="h-11" /></div>
            <TrocaTopo
              perfis={opcoesPerfil}
              fabricantes={FABRICANTES_PRODUCAO}
              perfilSalvo={dia?.perfil ?? PERFIS_PRODUCAO[0]}
              fabricanteSalvo={dia?.fabricante ?? FABRICANTES_PRODUCAO[0]}
              horas={horas}
            />
          </div>
        </Bloco>

        {dia && horaAberta && horaAberta !== '12:00' && <BotaoHoraAgora hora={horaAberta} />}

        <section className="space-y-3">
          <h2 className="section-title">Hora a hora</h2>
          <p className="text-sm text-ink-muted">{horaAberta ? 'A hora de agora já está aberta. Toque em outra para ver ou corrigir.' : 'Toque numa hora para ver ou corrigir.'}</p>
          {horas.map((hora) => {
            const l = porHora.get(hora);
            return (
              <Bloco key={hora} id={`hora_${hora}`} className="card prod-hora" aberto={abertas.has(hora)} data-lancada={l ? 'true' : undefined}>
                <summary>
                  <span className="prod-hora-faixa">{`${hora} às ${String(Number(hora.slice(0, 2)) + 1).padStart(2, '0')}:00`}</span>
                  {/* O resumo acompanha o que é digitado (RascunhoAutomatico escreve aqui). */}
                  <span className="prod-hora-resumo" id={`resumo_hora_${hora}`} data-vazio={hora === '12:00' ? 'Almoço' : 'Sem lançamento'} />
                </summary>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <p id={`aviso_hora_${hora}`} role="alert" hidden className="rounded-lg border border-bad/40 bg-bad/10 p-3 text-sm font-semibold text-bad col-span-2" />
                  <p id={`acum_hora_${hora}`} className="text-sm font-semibold text-ink-muted col-span-2" />
                  <div className="col-span-2 grid gap-3 sm:grid-cols-2">
                    <CampoContagem id={`soldas_${hora}`} rotulo="Soldas nesta hora" padrao={l?.soldas || ''} />
                    <CampoContagem id={`cortes_${hora}`} rotulo="Cortes nesta hora" padrao={l?.cortes || ''} />
                  </div>
                  <div className="col-span-2 empty:hidden"><PerguntaTls data={dataTexto} hora={hora} {...tlsForm} respostaSalva={respostaTlsDaLinha(l?.paradas)} /></div>
                  {/* Sem campo próprio: o motivo do corte vai na descrição da parada. O texto já salvo continua guardado. */}
                  <input type="hidden" name={`justificativa_${hora}`} value={l?.justificativaCorte ?? ''} />
                  <Bloco className="prod-mais col-span-2" aberto={paradasDaLinha(l?.paradas).length > 0 || paradasEmAndamento(l?.paradas).length > 0}>
                    <summary>Paradas nesta hora</summary>
                    <p className="mb-2 text-sm text-ink-muted">Informe o início e o fim. O tempo é calculado automaticamente. Depois, escolha o motivo.</p>
                    <ParadasDaHora data={dataTexto} hora={hora} salvas={paradasDaLinha(l?.paradas).length} maximo={MAX_PARADAS_HORA}>
                    <table className="tabela-paradas w-full text-sm">
                      <thead className="text-xs uppercase text-ink-muted">
                        <tr className="border-b border-line">
                          <th className="py-2 pr-2 text-left">Início da Parada</th>
                          <th className="py-2 pr-2 text-left">Fim da Parada</th>
                          <th className="py-2 pr-2 text-left">Tempo de Parada</th>
                          <th className="py-2 text-left">Descrição da Parada</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Array.from({ length: MAX_PARADAS_HORA }, (_, i) => i + 1).map((n) => {
                          const p = paradasDaLinha(l?.paradas)[n - 1];
                          return (
                            <tr key={n} className="border-b border-line">
                              <CelulasParada data={dataTexto} hora={hora} n={n} inicioPadrao={p?.inicio ?? ''} minutosPadrao={p?.minutos ?? 0} />
                              <td className="py-1 celula-parada celula-descricao" data-label="Descrição"><MotivosParada data={dataTexto} hora={hora} n={n} descricaoPadrao={p?.descricao ?? ''} padrao={hora === '07:00' && n === 1 ? [REUNIAO_DDS] : []} /></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    </ParadasDaHora>
                  </Bloco>
                  <Bloco className="prod-mais col-span-2" aberto={trocaPerfilHora.has(hora) || trocaFabricanteHora.has(hora)}>
                    <summary>Troca de trilho ou marca</summary>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="field"><label htmlFor={`troca_perfil_${hora}`}>Novo trilho</label>
                        <select id={`troca_perfil_${hora}`} name={`troca_perfil_${hora}`} defaultValue={trocaPerfilHora.get(hora) ?? ''} className="h-11"><option value="">Mantém</option>{opcoesPerfil.map((p) => <option key={p} value={p}>{rotuloPerfil(p)}</option>)}</select>
                      </div>
                      <div className="field"><label htmlFor={`troca_fabricante_${hora}`}>Nova marca</label>
                        <select id={`troca_fabricante_${hora}`} name={`troca_fabricante_${hora}`} defaultValue={trocaFabricanteHora.get(hora) ?? ''} className="h-11"><option value="">Mantém</option>{FABRICANTES_PRODUCAO.map((f) => <option key={f} value={f}>{f}</option>)}</select>
                      </div>
                    </div>
                  </Bloco>
                </div>
              </Bloco>
            );
          })}
        </section>

        <BotaoEnviar className="btn btn-primary h-12 w-full" enviando="Salvando…">Salvar o dia</BotaoEnviar>
      </form>
    </main>
    </div>
  );
}

import Link from 'next/link';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { cadastros, historicoConfiguracoes, metasDoAno, metasSalvasDoAno, parametros } from '@/lib/services/configuracao';
import { MetaCaminhoes, MetaEstaleiro, MetaGeracao, MetaSerra } from '@/components/configuracoes/EditorMetas';
import { CadastroCaminhoes, CadastroMarcas, EditorAvancado } from '@/components/configuracoes/EditorCadastros';
import { IconeAjustes, IconeAlvo, IconeHistorico, IconeLista } from '@/components/icones/Icones';
import type { ReactNode } from 'react';

export const dynamic = 'force-dynamic';

type Aba = 'metas' | 'cadastros' | 'avancado';
const ABAS: { valor: Aba; rotulo: string; icone: ReactNode; resumo: string }[] = [
  { valor: 'metas', rotulo: 'Metas', icone: <IconeAlvo size={17} />, resumo: 'por ano, de cada setor' },
  { valor: 'cadastros', rotulo: 'Cadastros', icone: <IconeLista size={17} />, resumo: 'caminhões e marcas' },
  { valor: 'avancado', rotulo: 'Avançado', icone: <IconeAjustes size={17} />, resumo: 'conversões e farol' },
];

/** Cores dos setores, as mesmas dos relatórios. */
const COR = { caminhao: '#ea580c', geracao: '#059669', serra: '#be123c', estaleiro: '#2563eb', neutro: '#64748b' };

function Secao({ cor, titulo, ondeAparece, children }: { cor: string; titulo: string; ondeAparece: string; children: ReactNode }) {
  return (
    <section className="card cfg-secao" style={{ ['--cfg-cor' as string]: cor }}>
      <header className="cfg-secao-topo">
        <span className="cfg-secao-marca" aria-hidden="true" />
        <div>
          <h3 className="cfg-secao-titulo">{titulo}</h3>
          <p className="cfg-onde">Aparece em: {ondeAparece}</p>
        </div>
      </header>
      {children}
    </section>
  );
}

const hojeSP = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const quando = (d: Date) =>
  d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });

export default async function ConfiguracoesPage({ searchParams }: { searchParams: Promise<{ aba?: string; ano?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const aba: Aba = sp.aba === 'cadastros' || sp.aba === 'avancado' ? sp.aba : 'metas';
  const anoAtual = Number(hojeSP().slice(0, 4));
  const anoPedido = Number(sp.ano);
  const ano = Number.isInteger(anoPedido) && anoPedido >= 2024 && anoPedido <= anoAtual + 1 ? anoPedido : anoAtual;

  const [metas, salvas, salvasAntes, cad, fat, historico] = await Promise.all([
    metasDoAno(ano),
    metasSalvasDoAno(ano),
    metasSalvasDoAno(ano - 1),
    cadastros(),
    parametros(),
    historicoConfiguracoes(15),
  ]);
  const origem = salvas ? null : salvasAntes ? `Ainda não salvas para ${ano}: estão copiadas de ${ano - 1}. Ao salvar qualquer seção, ${ano} passa a ter as suas.` : `Valores padrão do sistema. Ao salvar, ${ano} passa a ter metas próprias.`;
  const link = (a: Aba, y = ano) => `/admin/configuracoes?aba=${a}${a === 'metas' ? `&ano=${y}` : ''}`;

  return (
    <main className="mx-auto w-full max-w-5xl space-y-5 cfg-pagina">
      <header className="page-header">
        <div>
          <h1 className="page-title">Configurações</h1>
          <p className="text-sm text-ink-muted">Metas, cadastros e valores que o sistema usa nos relatórios e telas. O que mudar aqui vale na hora, para todo mundo.</p>
        </div>
      </header>

      <nav className="cfg-abas" aria-label="Partes das configurações">
        {ABAS.map((a) => (
          <Link key={a.valor} href={link(a.valor)} className="cfg-aba" aria-current={a.valor === aba ? 'page' : undefined}>
            <span className="cfg-aba-icone">{a.icone}</span>
            <span>
              <span className="cfg-aba-rotulo">{a.rotulo}</span>
              <span className="cfg-aba-resumo">{a.resumo}</span>
            </span>
          </Link>
        ))}
      </nav>

      <div className="cfg-grade">
        <div className="space-y-5">
          {aba === 'metas' && (
            <>
              <div className="cfg-anos">
                <div className="cfg-anos-seletor" role="group" aria-label="Ano das metas">
                  {ano > 2024 ? (
                    <Link href={link('metas', ano - 1)} className="cfg-ano-seta" aria-label={`Metas de ${ano - 1}`}>
                      ←
                    </Link>
                  ) : (
                    <span className="cfg-ano-seta" aria-hidden="true" />
                  )}
                  <span className="cfg-ano">{ano}</span>
                  {ano < anoAtual + 1 ? (
                    <Link href={link('metas', ano + 1)} className="cfg-ano-seta" aria-label={`Metas de ${ano + 1}`}>
                      →
                    </Link>
                  ) : (
                    <span className="cfg-ano-seta" aria-hidden="true" />
                  )}
                </div>
                <p className={`cfg-origem ${origem ? 'cfg-origem--herdada' : ''}`}>{origem ?? `Metas próprias de ${ano}. Mudar ${ano} não mexe nos outros anos.`}</p>
              </div>

              <Secao cor={COR.caminhao} titulo="Caminhões de solda" ondeAparece="relatório dos caminhões (destaques, curva do ano e barras por caminhão)">
                <MetaCaminhoes key={`cw-${ano}`} ano={ano} inicial={metas.caminhao} caminhoes={cad.caminhoes} />
              </Secao>
              <Secao cor={COR.geracao} titulo="Geração de trilho" ondeAparece="Usina > Geração, na barra de meta do mês de cada equipe">
                <MetaGeracao key={`ger-${ano}`} ano={ano} inicial={metas.geracao.meses} />
              </Secao>
              <Secao cor={COR.serra} titulo="Recolhimento da serra" ondeAparece="informativo do trilho, relatório da serra e resumo da serra">
                <MetaSerra key={`serra-${ano}`} ano={ano} inicial={metas.serra.metaAnoM} />
              </Secao>
              <Secao cor={COR.estaleiro} titulo="Estaleiro de solda" ondeAparece="relatório do estaleiro e causa do dia no lançamento">
                <MetaEstaleiro key={`est-${ano}`} ano={ano} inicial={metas.estaleiro} />
              </Secao>
            </>
          )}

          {aba === 'cadastros' && (
            <>
              <Secao cor={COR.caminhao} titulo="Caminhões de solda" ondeAparece="lançamento da Usina, relatório gerencial e relatório dos caminhões">
                <CadastroCaminhoes inicial={cad.caminhoes} />
              </Secao>
              <Secao cor={COR.estaleiro} titulo="Marcas de trilho" ondeAparece="Produção do estaleiro (marca do dia e troca de marca)">
                <CadastroMarcas inicial={cad.fabricantes} />
              </Secao>
              <section className="card cfg-limites">
                <h3 className="cfg-secao-titulo">O que ainda precisa de programação</h3>
                <ul>
                  <li>
                    <b>Caminhão, trilheiro ou composição com código novo</b> (ex.: CW04, E50, W63): o banco guarda esses códigos numa lista fixa. Nome, cor e
                    ligar/desligar já são por aqui.
                  </li>
                  <li>
                    <b>Motivos de parada</b> do trilheiro e do caminhão: o sistema lê esses motivos das mensagens do grupo, então mudar a lista mexe na leitura.
                  </li>
                  <li>
                    <b>Regra do TLS</b> (12 soldas por TLS, 312 m): mudar isso recalcularia toda a produção já lançada.
                  </li>
                </ul>
              </section>
            </>
          )}

          {aba === 'avancado' && (
            <Secao cor={COR.neutro} titulo="Valores de conta" ondeAparece="informativo, relatórios da serra, trilheiros, farol de amostras e manutenção">
              <p className="cfg-aviso cfg-aviso--topo">Mexa só quando a regra mudar de verdade. Os relatórios passam a fazer a conta com o valor novo, inclusive os de meses anteriores.</p>
              <EditorAvancado inicial={fat} />
            </Secao>
          )}
        </div>

        <aside className="card cfg-historico" aria-labelledby="cfg-hist">
          <h2 id="cfg-hist" className="cfg-historico-titulo">
            <IconeHistorico size={16} /> Últimas alterações
          </h2>
          {historico.length === 0 ? (
            <p className="cfg-vazio">Nada alterado ainda. Tudo o que for salvo aqui aparece nesta lista, com quem mudou e quando.</p>
          ) : (
            <ol className="cfg-historico-lista">
              {historico.map((h) => (
                <li key={h.id}>
                  <p className="cfg-historico-texto">{h.descricao}</p>
                  <p className="cfg-historico-quem">
                    {h.usuarioNome} · {quando(h.criadoEm)}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>
    </main>
  );
}

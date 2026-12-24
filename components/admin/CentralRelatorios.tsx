'use client';

import { useState } from 'react';
import Link from 'next/link';

export interface RelatorioDaCentral {
  chave: string;
  grupo: 'setor' | 'planilha';
  titulo: string;
  descricao: string;
  formato: string;
  /** Só nos relatórios por setor: o endereço /admin/relatorios/setor/[slug]. */
  slug?: string;
}

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

/** Primeiro e último dia do período (ano inteiro ou um mês), sem passar de hoje. */
function intervalo(ano: number, mes: number | null, hoje: string): { inicio: string; fim: string } {
  const p = (n: number) => String(n).padStart(2, '0');
  const inicio = mes ? `${ano}-${p(mes)}-01` : `${ano}-01-01`;
  const ultimoDia = mes ? new Date(Date.UTC(ano, mes, 0)).getUTCDate() : 31;
  const fimCheio = mes ? `${ano}-${p(mes)}-${p(ultimoDia)}` : `${ano}-12-31`;
  return { inicio, fim: fimCheio > hoje ? hoje : fimCheio };
}

function CartaoRelatorio({ r, ativo, aoEscolher }: { r: RelatorioDaCentral; ativo: boolean; aoEscolher: () => void }) {
  return (
    <button type="button" className={`rel-card${ativo ? ' ativo' : ''}`} aria-pressed={ativo} onClick={aoEscolher}>
      <span className="rel-card-titulo">{r.titulo}</span>
      <span className="rel-card-desc">{r.descricao}</span>
      <span className="rel-card-fmt">{r.formato}</span>
    </button>
  );
}

export function CentralRelatorios({ relatorios, anos, hoje }: { relatorios: RelatorioDaCentral[]; anos: number[]; hoje: string }) {
  const [escolhido, setEscolhido] = useState<string>(relatorios[0]?.chave ?? '');
  const [ano, setAno] = useState<number>(anos[0]);
  const [mes, setMes] = useState<number | null>(Number(hoje.slice(5, 7)));
  const [ate, setAte] = useState<string>(hoje);

  // O RDE fecha no dia anterior (D-1).
  const ontem = new Date(Date.parse(`${hoje}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);
  const atual = relatorios.find((r) => r.chave === escolhido);
  const setores = relatorios.filter((r) => r.grupo === 'setor');
  const planilhas = relatorios.filter((r) => r.grupo === 'planilha');
  const { inicio, fim } = intervalo(ano, mes, hoje);
  const qsPeriodo = `dataInicio=${inicio}&dataFim=${fim}`;

  const painel = atual && (
    <div className="painel-gerar" aria-live="polite">
      <p className="field-label">{atual.titulo} · período</p>
      {atual.chave === 'serra' || atual.chave === 'estoque' || atual.chave === 'rde' || atual.chave === 'dashboard-usina' || atual.chave === 'trilho-infra' ? (
        <div className="painel-gerar-campos">
          <label className="flex flex-col gap-1">
            <span className="field-label">{atual.chave === 'serra' || atual.chave === 'dashboard-usina' || atual.chave === 'trilho-infra' ? 'Até o dia' : 'Posição em'}</span>
            <input type="date" value={atual.chave === 'rde' && ate > ontem ? ontem : ate} max={atual.chave === 'rde' ? ontem : hoje} onChange={(e) => setAte(e.target.value || hoje)} className="h-11" />
          </label>
          <Link href={`/admin/relatorios/${atual.chave}?ate=${atual.chave === 'rde' && ate > ontem ? ontem : ate}`} className="btn btn-primary h-11">
            Gerar relatório
          </Link>
        </div>
      ) : (
        <div className="painel-gerar-campos">
          <label className="flex flex-col gap-1">
            <span className="field-label">Ano</span>
            <select value={ano} onChange={(e) => setAno(Number(e.target.value))} className="h-11">
              {anos.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="field-label">Mês</span>
            <select value={mes ?? ''} onChange={(e) => setMes(e.target.value ? Number(e.target.value) : null)} className="h-11">
              <option value="">Ano inteiro</option>
              {MESES.map((m, i) => (
                <option key={m} value={i + 1}>{m}</option>
              ))}
            </select>
          </label>
          {atual.grupo === 'setor' && atual.slug ? (
            <div className="flex flex-wrap gap-2">
              <Link href={`/admin/relatorios/setor/${atual.slug}?ano=${ano}${mes ? `&mes=${mes}` : ''}`} className="btn btn-primary h-11">
                Gerar relatório
              </Link>
              {atual.slug === 'caminhoes' && (
                <a href={`/api/relatorios/caminhoes/exportar?ano=${ano}${mes ? `&mes=${mes}` : ''}`} className="btn btn-secondary h-11">
                  Baixar Excel
                </a>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <a href={`/api/relatorios/exportar?${qsPeriodo}`} className="btn btn-primary h-11">Baixar Excel</a>
              <a href={`/api/relatorios/pdf?${qsPeriodo}`} className="btn btn-secondary h-11">Baixar PDF</a>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="central-rel">
      <section className="space-y-3" aria-labelledby="rel-setores">
        <h2 id="rel-setores" className="card-title">Por setor · imagem para mandar no grupo</h2>
        <div className="rel-cards">
          {setores.map((r) => (
            <CartaoRelatorio key={r.chave} r={r} ativo={r.chave === escolhido} aoEscolher={() => setEscolhido(r.chave)} />
          ))}
        </div>
        {atual?.grupo === 'setor' && painel}
      </section>

      <section className="space-y-3" aria-labelledby="rel-planilhas">
        <h2 id="rel-planilhas" className="card-title">Outros relatórios</h2>
        <div className="rel-cards">
          {planilhas.map((r) => (
            <CartaoRelatorio key={r.chave} r={r} ativo={r.chave === escolhido} aoEscolher={() => setEscolhido(r.chave)} />
          ))}
        </div>
        {atual?.grupo === 'planilha' && painel}
      </section>
    </div>
  );
}

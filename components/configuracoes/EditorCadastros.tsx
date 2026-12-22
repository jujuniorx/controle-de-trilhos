'use client';

import { useState } from 'react';
import { CampoNumero, Chave, FormConfig } from '@/components/configuracoes/FormConfig';
import { IconeFechar, IconeMais } from '@/components/icones/Icones';
import { limparLista, PARAMETROS_PADRAO, type Cadastros, type Parametros } from '@/lib/config/padroes';
import { salvarCadastrosAction, salvarParametrosAction } from '@/app/admin/(protegido)/configuracoes/actions';

export function CadastroCaminhoes({ inicial }: { inicial: Cadastros['caminhoes'] }) {
  const [cws, setCws] = useState(inicial);
  const mudar = (i: number, campo: 'apelido' | 'cor' | 'ativo', v: string | boolean) => setCws((l) => l.map((c, j) => (j === i ? { ...c, [campo]: v } : c)));
  return (
    <FormConfig acao={salvarCadastrosAction} payload={{ caminhoes: cws }} aoDesfazer={() => setCws(inicial)} rotuloSalvar="Salvar caminhões">
      <ul className="cfg-cadastro">
        {cws.map((c, i) => (
          <li key={c.codigo} className={`cfg-cadastro-item ${c.ativo ? '' : 'cfg-cadastro-item--off'}`}>
            <span className="cfg-codigo" style={{ ['--cor' as string]: c.cor }}>
              {c.codigo}
            </span>
            <label className="cfg-texto">
              <span>Nome nos relatórios</span>
              <input value={c.apelido} maxLength={40} onChange={(e) => mudar(i, 'apelido', e.target.value)} />
            </label>
            <label className="cfg-cor">
              <span>Cor</span>
              <input type="color" value={c.cor} onChange={(e) => mudar(i, 'cor', e.target.value)} />
            </label>
            <Chave ligado={c.ativo} aoMudar={(v) => mudar(i, 'ativo', v)} rotulo={c.ativo ? 'Em uso' : 'Desligado'} descricao={c.ativo ? 'aparece no lançamento' : 'some do lançamento'} />
          </li>
        ))}
      </ul>
      <p className="cfg-ajuda">Desligar não apaga nada: o caminhão só some da tela de lançamento, e os relatórios antigos continuam com ele.</p>
    </FormConfig>
  );
}

export function CadastroMarcas({ inicial }: { inicial: string[] }) {
  const [marcas, setMarcas] = useState(inicial);
  const [nova, setNova] = useState('');
  const adicionar = () => {
    const lista = limparLista([...marcas, nova]);
    setMarcas(lista);
    setNova('');
  };
  const repetida = nova.trim() && marcas.some((m) => m.toLowerCase() === nova.trim().toLowerCase());
  return (
    <FormConfig acao={salvarCadastrosAction} payload={{ fabricantes: marcas }} aoDesfazer={() => setMarcas(inicial)} rotuloSalvar="Salvar marcas">
      <ul className="cfg-chips" aria-label="Marcas de trilho da produção">
        {marcas.map((m) => (
          <li key={m} className="cfg-chip">
            {m}
            {m === 'Reemprego' ? (
              <span className="cfg-chip-fixo" title="Reemprego tem regra própria na produção e não sai da lista">fixa</span>
            ) : (
              <button type="button" aria-label={`Tirar ${m}`} onClick={() => setMarcas((l) => l.filter((x) => x !== m))}>
                <IconeFechar size={13} />
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="cfg-adicionar-linha">
        <label className="cfg-texto">
          <span>Nova marca</span>
          <input
            value={nova}
            maxLength={40}
            placeholder="Ex.: Jindal"
            onChange={(e) => setNova(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (nova.trim() && !repetida) adicionar();
              }
            }}
          />
        </label>
        <button type="button" className="btn btn-secondary btn-sm" disabled={!nova.trim() || !!repetida} onClick={adicionar}>
          <IconeMais size={15} /> Adicionar
        </button>
      </div>
      {repetida && <p className="cfg-aviso">Essa marca já está na lista.</p>}
      <p className="cfg-ajuda">É a lista que a Produção escolhe no topo do dia e na troca de marca. Tirar uma marca não muda os dias já lançados com ela.</p>
    </FormConfig>
  );
}

type Grupo = { titulo: string; itens: { chave: keyof Parametros; rotulo: string; unidade: string; casas: number; ajuda: string }[] };

const GRUPOS: Grupo[] = [
  {
    titulo: 'Conversões de trilho',
    itens: [
      { chave: 'metrosPorBarra', rotulo: 'Metros por barra de W61 e W62', unidade: 'm', casas: 2, ajuda: 'Transforma barras recolhidas em metros no informativo e nos relatórios da serra.' },
      { chave: 'metrosPorUnidade', rotulo: 'Metros por unidade da serra', unidade: 'm', casas: 2, ajuda: 'Recolhimento lançado em unidades: cada unidade vale isto em metros.' },
      { chave: 'barrasPorTrilheiro', rotulo: 'Barras por trilheiro', unidade: 'barras', casas: 0, ajuda: 'Quanto um trilheiro leva quando o carregado não é informado.' },
    ],
  },
  {
    titulo: 'Farol de amostras',
    itens: [
      { chave: 'farolCiclo', rotulo: 'Uma amostra a cada', unidade: 'soldas', casas: 0, ajuda: 'Vale para os próximos pontos; os já marcados continuam onde estão.' },
      { chave: 'farolAmarelo', rotulo: 'Fica amarelo faltando', unidade: 'soldas', casas: 0, ajuda: 'Aviso de que a amostra está chegando.' },
      { chave: 'farolVermelho', rotulo: 'Fica vermelho faltando', unidade: 'soldas', casas: 0, ajuda: 'Precisa ser menor que o amarelo.' },
    ],
  },
  {
    titulo: 'Manutenção dos trilheiros',
    itens: [
      { chave: 'prazoUsinaTrilheiro', rotulo: 'Prazo na usina', unidade: 'dias', casas: 0, ajuda: 'Conta a partir da chegada. Passou disso, o trilheiro fica vermelho no painel da manutenção.' },
    ],
  },
];

export function EditorAvancado({ inicial }: { inicial: Parametros }) {
  const [p, setP] = useState(inicial);
  const fmt = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  return (
    <FormConfig acao={salvarParametrosAction} payload={p} aoDesfazer={() => setP(inicial)} rotuloSalvar="Salvar valores">
      {GRUPOS.map((g) => (
        <div key={g.titulo} className="cfg-bloco">
          <h4 className="cfg-subtitulo">{g.titulo}</h4>
          <ul className="cfg-parametros">
            {g.itens.map((it) => {
              const padrao = PARAMETROS_PADRAO[it.chave];
              return (
                <li key={it.chave} className="cfg-parametro">
                  <div className="cfg-parametro-texto">
                    <p className="cfg-parametro-rotulo">{it.rotulo}</p>
                    <p className="cfg-ajuda">{it.ajuda}</p>
                  </div>
                  <div className="cfg-parametro-campo">
                    <CampoNumero id={`p-${it.chave}`} rotulo={it.rotulo} ocultarRotulo valor={p[it.chave]} unidade={it.unidade} casas={it.casas} largura="curta" aoMudar={(n) => setP((v) => ({ ...v, [it.chave]: n }))} />
                    {p[it.chave] !== padrao ? (
                      <button type="button" className="cfg-link" onClick={() => setP((v) => ({ ...v, [it.chave]: padrao }))}>
                        voltar ao padrão ({fmt(padrao)})
                      </button>
                    ) : (
                      <span className="cfg-padrao">padrão</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </FormConfig>
  );
}

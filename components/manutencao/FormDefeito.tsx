'use client';

import { useActionState, useRef, useState } from 'react';
import { IconeCamera } from '@/components/icones/Icones';
import { relatarDefeitoAction, type ResultadoManut } from '@/app/manutencao/(protegido)/actions';

const GRAVIDADES = [
  { id: 'PAROU', nome: 'Parou o trilheiro' },
  { id: 'RESTRICAO', nome: 'Funciona com restrição' },
  { id: 'AVISO', nome: 'Só aviso' },
] as const;

/** Reduz a foto no próprio celular (lado maior 1280 px, JPEG): sobe rápido mesmo com sinal fraco. */
async function reduzirFoto(arquivo: File): Promise<string> {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise<HTMLImageElement>((ok, falha) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => falha(new Error('foto'));
      i.src = url;
    });
    const escala = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * escala);
    canvas.height = Math.round(img.naturalHeight * escala);
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
    let qualidade = 0.72;
    let dados = canvas.toDataURL('image/jpeg', qualidade);
    while (dados.length > 700_000 && qualidade > 0.35) {
      qualidade -= 0.12;
      dados = canvas.toDataURL('image/jpeg', qualidade);
    }
    return dados;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function FormDefeito({
  trilheiros,
  partes,
  itensLobster,
  inicial,
  parteInicial = null,
  nome,
}: {
  trilheiros: { cod: string; sub: string }[];
  partes: { id: string; nome: string; sub: string }[];
  itensLobster: { id: string; nome: string; sub: string }[];
  inicial: string | null;
  /** Veio do botão "Problema da Lobster": já abre com a Lobster escolhida. */
  parteInicial?: string | null;
  nome: string;
}) {
  const [estado, acao, enviando] = useActionState<ResultadoManut | null, FormData>(relatarDefeitoAction, null);
  const [trilheiro, setTrilheiro] = useState<string | null>(inicial);
  const [parte, setParte] = useState<string | null>(parteInicial);
  const [item, setItem] = useState<string | null>(null);
  const lobster = parte === 'LOBSTER';
  const [gravidade, setGravidade] = useState<string | null>(null);
  const [foto, setFoto] = useState('');
  const [erroFoto, setErroFoto] = useState('');
  const arquivo = useRef<HTMLInputElement>(null);

  async function escolherFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setErroFoto('');
    try {
      setFoto(await reduzirFoto(f));
    } catch {
      setErroFoto('Não consegui abrir essa foto. Tente outra.');
    }
  }

  const falta = !trilheiro ? 'Escolha o trilheiro.' : !parte ? 'Escolha onde está o problema.' : lobster && !item ? 'Escolha o que deu na Lobster.' : !gravidade ? (lobster ? 'Diga como está a Lobster.' : 'Diga como está o trilheiro.') : null;

  return (
    <form action={acao} className="mt-form">
      <input type="hidden" name="trilheiro" value={trilheiro ?? ''} />
      <input type="hidden" name="parte" value={parte ?? ''} />
      <input type="hidden" name="item" value={lobster ? (item ?? '') : ''} />
      <input type="hidden" name="gravidade" value={gravidade ?? ''} />
      <input type="hidden" name="foto" value={foto} />

      <div>
        <p className="mt-passo">1. Qual trilheiro?</p>
        <div className="mt-opcoes mt-opcoes--3">
          {trilheiros.map((t) => (
            <button key={t.cod} type="button" className="mt-opcao" aria-pressed={trilheiro === t.cod} onClick={() => setTrilheiro(t.cod)}>
              <b className="mt-opcao-cod">{t.cod}</b>
              <span>{t.sub}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mt-passo">2. Onde está o problema?</p>
        <div className="mt-opcoes">
          {partes.map((p) => (
            <button key={p.id} type="button" className="mt-opcao" aria-pressed={parte === p.id} onClick={() => { setParte(p.id); if (p.id !== 'LOBSTER') setItem(null); }}>
              <b>{p.nome}</b>
              <span>{p.sub}</span>
            </button>
          ))}
        </div>
      </div>

      {lobster && (
        <div>
          <p className="mt-passo">O que deu na Lobster?</p>
          <div className="mt-opcoes">
            {itensLobster.map((i) => (
              <button key={i.id} type="button" className="mt-opcao" aria-pressed={item === i.id} onClick={() => setItem(i.id)}>
                <b>{i.nome}</b>
                <span>{i.sub}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <p className="mt-passo">3. {lobster ? 'Como está a Lobster?' : 'Como está o trilheiro?'}</p>
        <div className="mt-opcoes mt-opcoes--3">
          {GRAVIDADES.map((g) => (
            <button key={g.id} type="button" className={`mt-opcao mt-opcao--${g.id}`} aria-pressed={gravidade === g.id} onClick={() => setGravidade(g.id)}>
              <span className={`mt-ponto mt-cor--${g.id}`} />
              <b>{lobster && g.id === 'PAROU' ? 'Parou a Lobster' : g.nome}</b>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-campo">
        <label htmlFor="descricao">4. O que aconteceu?</label>
        <textarea id="descricao" name="descricao" required minLength={3} maxLength={1000} placeholder={lobster ? 'Ex.: na última barra a Lobster começou a perder força e travar.' : 'Ex.: gerador não dá partida, faz barulho e apaga.'} />
      </div>

      <input ref={arquivo} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void escolherFoto(e)} />
      {foto ? (
        <div className="mt-foto-previa">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={foto} alt="Foto do defeito" />
          <button type="button" className="mt-btn mt-btn--sec mt-btn--pequeno" onClick={() => setFoto('')}>
            Remover foto
          </button>
        </div>
      ) : (
        <button type="button" className="mt-foto-botao" onClick={() => arquivo.current?.click()}>
          <IconeCamera size={18} /> Tirar foto (opcional)
        </button>
      )}
      {erroFoto && <p className="mt-erro">{erroFoto}</p>}

      {estado?.erro && (
        <p role="alert" className="mt-erro">
          {estado.erro}
        </p>
      )}
      <div className="mt-rodape-fixo">
        <div className="mt-form" style={{ gap: 6 }}>
          <button type="submit" className="mt-btn mt-btn--cheio" disabled={enviando || !!falta}>
            {enviando ? 'Enviando...' : 'Enviar para a manutenção'}
          </button>
          <p className="mt-meta" style={{ textAlign: 'center', margin: 0 }}>
            {falta ?? `Fica registrado: ${nome}, agora.`}
          </p>
        </div>
      </div>
    </form>
  );
}

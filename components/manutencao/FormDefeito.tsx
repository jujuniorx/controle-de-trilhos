'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { IconeCamera } from '@/components/icones/Icones';
import { reduzirFoto } from './foto';
import { enviarRelatoAction, type DadosRelato } from '@/app/manutencao/(protegido)/actions';
import { GravarAudio } from './GravarAudio';
import { guardarRelato, novoClienteId } from './filaOffline';

const GRAVIDADES = [
  { id: 'PAROU', nome: 'Parou o trilheiro' },
  { id: 'RESTRICAO', nome: 'Funciona com restrição' },
  { id: 'AVISO', nome: 'Apenas aviso' },
] as const;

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
  const router = useRouter();
  const [clienteId, setClienteId] = useState(() => novoClienteId());
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [guardado, setGuardado] = useState(false);
  const [descricao, setDescricao] = useState('');
  const [audio, setAudio] = useState('');
  const [segundos, setSegundos] = useState(0);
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
      setErroFoto('Não foi possível abrir a foto. Tente outra.');
    }
  }

  const falta = !trilheiro
    ? 'Escolha o trilheiro.'
    : !parte
      ? 'Escolha onde está o problema.'
      : lobster && !item
        ? 'Escolha o problema da Lobster.'
        : !gravidade
          ? lobster
            ? 'Informe como está a Lobster.'
            : 'Informe como está o trilheiro.'
          : descricao.trim().length < 3 && !audio
            ? 'Escreva o que aconteceu ou grave um áudio.'
            : null;

  /** Com sinal, envia na hora. Sem sinal (ou se o envio cair), guarda no celular e envia depois. */
  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (falta || enviando || !trilheiro || !parte || !gravidade) return;
    setErro('');
    setEnviando(true);
    const dados: DadosRelato = {
      clienteId,
      trilheiro: trilheiro as DadosRelato['trilheiro'],
      parte,
      item: lobster ? (item ?? '') : '',
      gravidade: gravidade as DadosRelato['gravidade'],
      descricao: descricao.trim(),
      foto,
      audio,
      segundos,
    };
    const guardar = async () => {
      try {
        await guardarRelato({
          clienteId,
          dados,
          resumo: `${trilheiro} · ${partes.find((p) => p.id === parte)?.nome ?? parte}`,
          guardadoEm: Date.now(),
        });
        setGuardado(true);
      } catch {
        setErro('Sem sinal, e não foi possível guardar no celular. Tente de novo quando houver sinal.');
      }
    };
    try {
      if (!navigator.onLine) {
        await guardar();
        return;
      }
      let r: Awaited<ReturnType<typeof enviarRelatoAction>>;
      try {
        r = await enviarRelatoAction(dados);
      } catch {
        await guardar();
        return;
      }
      if (r.ok) router.push(`/manutencao/defeito/${r.id}?novo=1`);
      else setErro(r.erro);
    } finally {
      setEnviando(false);
    }
  }

  function relatarOutro() {
    setGuardado(false);
    setClienteId(novoClienteId());
    setParte(parteInicial);
    setItem(null);
    setGravidade(null);
    setDescricao('');
    setFoto('');
    setAudio('');
    setSegundos(0);
  }

  if (guardado) {
    return (
      <div className="mt-card mt-form" role="status" style={{ alignItems: 'center', textAlign: 'center' }}>
        <b className="mt-h2">Guardado no celular</b>
        <p className="mt-sub" style={{ margin: 0 }}>
          Sem sinal no momento. O relato está guardado e será enviado quando o sinal voltar e o sistema for aberto.
        </p>
        <button type="button" className="mt-btn mt-btn--cheio" onClick={relatarOutro}>
          Relatar outro problema
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void enviar(e)} className="mt-form">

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
          <p className="mt-passo">Qual é o problema na Lobster?</p>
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
        <label htmlFor="descricao">4. O que aconteceu? Escreva ou grave um áudio</label>
        <textarea id="descricao" name="descricao" maxLength={1000} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder={lobster ? 'Ex.: na última barra a Lobster começou a perder força e travar.' : 'Ex.: gerador não dá partida, faz barulho e apaga.'} />
        <GravarAudio
          audio={audio}
          onPronto={(a, seg) => {
            setAudio(a);
            setSegundos(seg);
          }}
          onApagar={() => {
            setAudio('');
            setSegundos(0);
          }}
        />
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
          <IconeCamera size={18} /> Adicionar foto, se quiser
        </button>
      )}
      {erroFoto && <p className="mt-erro">{erroFoto}</p>}

      {erro && (
        <p role="alert" className="mt-erro">
          {erro}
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

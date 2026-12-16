'use client';

import { useEffect, useState } from 'react';
import { ROTULO_SERIE, SERIES, estadoSerie, type FaixaFarol, type FarolServidor } from '@/lib/domain/farolAmostras';
import { somaHojeDoForm } from '@/lib/farolForm';
import { RetiradaAmostra } from '@/components/producao/RetiradaAmostra';

// Farol de amostras no topo da Produção: quanto falta para cada amostra (0,20 cm e 1,50 cm).
// No dia de hoje o contador soma, ao vivo, o que está sendo digitado nas horas (sem esperar salvar).

const n = (v: number) => v.toLocaleString('pt-BR');

const CHIP: Record<FaixaFarol, string> = {
  verde: 'No prazo',
  amarelo: 'Atenção',
  vermelho: 'Está chegando',
  agora: 'Tirar agora',
  atrasada: 'Atrasada',
};

const LUZ: Record<FaixaFarol, 0 | 1 | 2> = { vermelho: 0, agora: 0, atrasada: 0, amarelo: 1, verde: 2 };

export function FarolAmostras(p: {
  farol: FarolServidor;
  /** Formulário do dia de hoje; sem ele o farol mostra só o que já está salvo. */
  formId?: string;
  hoje: string;
  perfilPadrao: string;
  opcoesPerfil: { valor: string; rotulo: string }[];
  /** Tela do escritório: sem botão de retirada. */
  somenteLeitura?: boolean;
}) {
  const [hojeDigitado, setHojeDigitado] = useState(p.farol.hojeSalvo);

  useEffect(() => {
    if (!p.formId) return;
    const form = document.getElementById(p.formId) as HTMLFormElement | null;
    if (!form) return;
    let quadro = 0;
    const atualizar = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => setHojeDigitado(somaHojeDoForm(form)));
    };
    atualizar();
    form.addEventListener('input', atualizar);
    form.addEventListener('change', atualizar);
    // O rascunho do aparelho preenche campos sem disparar eventos: confere de novo de vez em quando.
    const relogio = window.setInterval(atualizar, 1500);
    return () => {
      form.removeEventListener('input', atualizar);
      form.removeEventListener('change', atualizar);
      window.clearInterval(relogio);
      cancelAnimationFrame(quadro);
    };
  }, [p.formId]);

  const contador = p.farol.contadorAteOntem + (p.formId ? hojeDigitado : p.farol.hojeSalvo);
  const series = SERIES.map((serie) => {
    const base = p.farol.series.find((s) => s.serie === serie);
    return base ? estadoSerie({ serie, alvo: base.alvo, contador, mediaDia: p.farol.mediaDia, regras: p.farol.regras }) : null;
  }).filter((s): s is NonNullable<typeof s> => s !== null);

  return (
    <section className="farol" aria-label="Farol de amostras">
      <div className="farol-topo">
        <div>
          <p className="farol-sobre">Estaleiro · Schlatter</p>
          <h2 className="farol-titulo">Farol de amostras</h2>
        </div>
        <p className="farol-contador">
          {p.formId && <span className="farol-vivo" aria-hidden />}
          Contador <b>{n(contador)}</b> soldas
        </p>
      </div>
      <div className="farol-grade">
        {series.map((s) => {
          const luz = LUZ[s.faixa];
          const cheios = Math.min(20, Math.floor(s.progresso * 20));
          const urgente = s.faixa === 'agora' || s.faixa === 'atrasada';
          return (
            <article key={s.serie} className={`farol-cartao faixa-${s.faixa}${urgente ? ' farol-urgente' : ''}`}>
              <div className="farol-poste" aria-hidden>
                {[0, 1, 2].map((k) => <span key={k} className={`farol-luz luz-${k}${luz === k ? ' acesa' : ''}`} />)}
              </div>
              <div className="farol-corpo">
                <div className="farol-cab">
                  <p className="farol-nome">Amostra <span>{ROTULO_SERIE[s.serie]}</span></p>
                  <span className="farol-chip">{CHIP[s.faixa]}</span>
                </div>
                <p className="farol-num">
                  <b>{s.faltam < 0 ? `+${n(-s.faltam)}` : n(s.faltam)}</b>
                  <span>{s.faltam < 0 ? 'soldas além do ponto' : s.faltam === 0 ? `chegou na solda ${n(s.alvo)}` : s.faltam === 1 ? 'solda para a amostra' : 'soldas para a amostra'}</span>
                </p>
                <p className="farol-sub">
                  {s.faltam < 0 ? <>Deveria ter saído na solda <b>{n(s.alvo)}</b></>
                    : s.faltam === 0 ? <>Separar a amostra desta solda antes de seguir</>
                    : <>Retirar na solda <b>{n(s.alvo)}</b>{s.diasEstimados != null && <> · ≈ <b>{s.diasEstimados} {s.diasEstimados === 1 ? 'dia' : 'dias'}</b> no ritmo atual</>}</>}
                </p>
                <div className="farol-trilha" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(s.progresso * 100)} aria-label={`Ciclo da amostra ${ROTULO_SERIE[s.serie]}`}>
                  {Array.from({ length: 20 }, (_, k) => <i key={k} className={k < cheios ? 'f' : k === cheios && s.progresso < 1 ? 'p' : ''} />)}
                </div>
                <div className="farol-rodape">
                  <span>{n(s.alvo - 1000)}</span>
                  <span>{s.faltam < 0 ? 'passou do ciclo' : `${Math.floor(s.progresso * 100)}% do ciclo`}</span>
                  <span>{n(s.alvo)}</span>
                </div>
                {!p.somenteLeitura && (
                  <div className="farol-acoes">
                    <RetiradaAmostra
                      serie={s.serie}
                      rotulo={ROTULO_SERIE[s.serie]}
                      hoje={p.hoje}
                      contador={contador}
                      perfilPadrao={p.perfilPadrao}
                      opcoesPerfil={p.opcoesPerfil}
                      destaque={s.faixa !== 'verde'}
                    />
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

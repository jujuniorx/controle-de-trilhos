import './folha-checklist.css';
import { resumirChecklist } from '@/lib/domain/resumoChecklist';
import type { DadosImagemChecklist } from '@/components/admin/BaixarImagemChecklist';

function Sinal({ ruim }: { ruim: boolean }) {
  return (
    <i className="fc-sinal" aria-hidden>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        <path d={ruim ? 'M12 6v7M12 17.5v.1' : 'm5 12.5 4.5 4.5L19 7.5'} />
      </svg>
    </i>
  );
}

/** O checklist respondido como folha: fundo branco em qualquer tema, na tela e no PDF. */
export function FolhaChecklist({ dados: d }: { dados: DadosImagemChecklist }) {
  const r = resumirChecklist(d);
  let numero = 0;
  return (
    <div data-envio className="folha-checklist">
      <div className="fc-faixa">
        <div className="fc-topo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-rumo-relatorio.png" alt="Rumo" className="fc-logo" />
          <span className="fc-sistema">Controle de Trilhos</span>
        </div>
        <div className="fc-capa">
          <div>
            <small>Manutenção dos trilheiros</small>
            <div className="fc-titulo" role="heading" aria-level={1}>
              {d.titulo}
            </div>
          </div>
          <b className="fc-trilheiro">{d.trilheiro}</b>
        </div>
      </div>
      <div className="fc-corpo">
        <dl className="fc-dados">
          {r.dados.map(([rotulo, valor]) => (
            <div key={rotulo}>
              <dt>{rotulo}</dt>
              <dd>{valor}</dd>
            </div>
          ))}
        </dl>
        {r.avaliados.length > 0 && (
          <div className="fc-placar">
            <b>
              {r.conformes}/{r.avaliados.length}
            </b>
            <div>
              <span>{r.frase}</span>
              <p aria-hidden>
                {r.avaliados.map((valor, i) => (
                  <u key={i} className={valor === 'OK' ? undefined : valor === 'PROBLEMA' ? 'fc-u-ruim' : 'fc-u-vazio'} />
                ))}
              </p>
            </div>
          </div>
        )}
        {r.grupos.map((g) => (
          <section key={g.nome}>
            <h2>{g.nome}</h2>
            <ul className="fc-itens">
              {g.itens.map((item) => {
                numero += 1;
                const marcado = item.tipo === 'OK_PROBLEMA';
                const ruim = marcado && item.valor === 'PROBLEMA';
                const bom = marcado && item.valor === 'OK';
                return (
                  <li key={numero} className={ruim ? 'fc-ruim' : undefined}>
                    <s>{String(numero).padStart(2, '0')}</s>
                    <div>
                      {item.texto}
                      {item.detalhe && <small>{item.detalhe}</small>}
                    </div>
                    <em className={ruim ? 'fc-e-ruim' : bom ? 'fc-e-bom' : undefined}>
                      {ruim ? 'Problema' : bom ? 'Conforme' : marcado ? 'Sem resposta' : item.valor || '—'}
                    </em>
                    {(ruim || bom) && <Sinal ruim={ruim} />}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <div className="fc-obs">
          <span>Observações</span>
          <p>{d.observacoes || 'Sem observações.'}</p>
        </div>
        <div className="fc-assinaturas">
          {r.assinaturas.map(([cargo, nome]) => (
            <div key={cargo}>
              <b>{nome}</b>
              {cargo}
            </div>
          ))}
        </div>
        <p className="fc-rodape">Controle de Trilhos · Usina de Trilhos ZTP · Bauru</p>
      </div>
    </div>
  );
}

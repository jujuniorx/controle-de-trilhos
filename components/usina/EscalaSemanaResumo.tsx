import { ITENS_ESCALA, SIGLA_DIA, diaDaSemana, ehFimDeSemana, estiloCelula, situacao, type EscalaSemanaDados } from '@/lib/usina/escala';

/** A semana da escala só para ver: as mesmas cores da escala do mês, sem edição. */
export function EscalaSemanaResumo({ semana, hoje }: { semana: EscalaSemanaDados; hoje: string }) {
  return (
    <div className="escala-rolagem">
      <table className="escala-tabela w-full">
        <thead>
          <tr>
            <th className="escala-nome" scope="col">
              <span className="sr-only">Quem</span>
            </th>
            {semana.dias.map((iso) => (
              <th key={iso} scope="col" className="escala-cab" data-fds={ehFimDeSemana(iso) ? 'true' : undefined} data-hoje={iso === hoje ? 'true' : undefined}>
                <span className="escala-sigla">{SIGLA_DIA[diaDaSemana(iso)]}</span>
                <span className="escala-numero inline-flex items-center justify-center">{Number(iso.slice(8))}</span>
              </th>
            ))}
          </tr>
          <tr>
            <th scope="row" className="escala-nome escala-rotulo-linha">Fim de semana</th>
            {semana.dias.slice(0, 5).map((iso) => (
              <td key={iso} className="escala-resp-vazio" />
            ))}
            <td colSpan={2} className="escala-resp text-center text-sm font-bold">{semana.responsavel || '-'}</td>
          </tr>
        </thead>
        <tbody>
          {ITENS_ESCALA.map((item) => (
            <tr key={item.id}>
              <th scope="row" className="escala-nome">
                <span className="escala-item">{item.rotulo}</span>
                {item.detalhe && <span className="escala-detalhe">{item.detalhe}</span>}
              </th>
              {semana.dias.map((iso) => {
                const c = semana.celulas[item.id]?.[iso] ?? '';
                const est = estiloCelula(c);
                return (
                  <td key={iso} className="escala-celula" data-fds={ehFimDeSemana(iso) ? 'true' : undefined} data-hoje={iso === hoje ? 'true' : undefined}>
                    <span
                      className="inline-flex h-[30px] w-full min-w-[30px] items-center justify-center rounded-md text-xs font-extrabold"
                      style={est.style}
                      title={situacao(c)?.rotulo ?? 'Sem marcação'}
                    >
                      {est.letra}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

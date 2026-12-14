import { FormularioUsina } from '@/components/usina/FormularioUsina';
import { BotaoApagarRegistro } from '@/components/usina/BotaoApagarRegistro';
import { salvarCargaGiroAction, apagarGiroAction } from '@/app/admin/(protegido)/usina/actions';
import { CARGAS_GIRO, type GiroComId } from '@/lib/services/relatorioTrilheiros';

const br = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/**
 * Giros do período pelo dia do B.O. (do acompanhamento diário ou lançados como giro). Para cada um, o escritório
 * lança quantas barras de cada perfil o trilheiro levou; é isso que monta o "O que foi levado" do relatório.
 */
export function GirosDoBo({ giros }: { giros: GiroComId[] }) {
  return (
    <div className="card space-y-3">
      <div>
        <h3 className="card-title">Giros pelo dia do B.O. ({giros.length})</h3>
        <p className="text-sm text-ink-muted">
          Os giros são gerados a partir do B.O. e do total informados no acompanhamento semanal. Informe as barras por perfil de cada giro para compor o relatório.
        </p>
      </div>
      {giros.length === 0 && <p className="text-sm text-ink-muted">Nenhum giro com B.O. neste período.</p>}
      {giros.map((g) => {
        const qtd = (perfil: string, reemprego: boolean) =>
          g.cargas.find((c) => c.perfil === perfil && c.reemprego === reemprego)?.quantidade ?? '';
        const soma = g.cargas.reduce((a, c) => a + c.quantidade, 0);
        const confere = g.cargas.length > 0 && soma === g.carregados;
        return (
          <div key={`${g.trilheiro}-${g.boEm}`} className="rounded-xl border border-line p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">
                <span className="font-mono">{g.trilheiro}</span> · B.O. {br(g.boEm)} · {g.carregados} barras ({g.descarregados} descarregadas)
              </p>
              <div className="flex items-center gap-3">
                <span className={`text-sm ${g.cargas.length === 0 ? 'text-amber-500' : confere ? 'text-emerald-500' : 'text-red-500'}`}>
                  {g.cargas.length === 0 ? 'Perfis pendentes' : confere ? 'Perfis conferidos' : `Divergência: perfis somam ${soma} de ${g.carregados} barras`}
                </span>
                {g.id && <BotaoApagarRegistro acao={apagarGiroAction} campos={{ id: g.id }} />}
              </div>
            </div>
            <FormularioUsina acao={salvarCargaGiroAction} rotuloBotao="Salvar perfis">
              <input type="hidden" name="trilheiro" value={g.trilheiro} />
              <input type="hidden" name="boEm" value={g.boEm} />
              <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {CARGAS_GIRO.map((c) => (
                  <label key={c.campo} className="field">
                    <span>{c.rotulo}</span>
                    <input
                      name={c.campo}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={100}
                      defaultValue={qtd(c.perfil, c.reemprego)}
                      className="h-11 w-full"
                    />
                  </label>
                ))}
              </div>
            </FormularioUsina>
          </div>
        );
      })}
    </div>
  );
}

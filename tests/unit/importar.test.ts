import { describe, expect, it } from 'vitest';
import { lerWhatsApp } from '@/lib/domain/importar/whatsapp';
import { lerPlanilha } from '@/lib/domain/importar/planilha';

const ESTALEIRO = `[12/21/26, 9:11:43 PM] +55 41 8877-0504: ✍🏻 Responsável: Marcelo
✍🏻 Data: 21/12/2026

🚂 *SOLDA (Roberval)*
Quantidade: 0
Cortes: 2
Obs: Manutenção STA.

🚜 *EQUIPAMENTO PESADO*
Corte: 46`;

const CAMINHOES = `[12/22/26, 7:00:00 PM] Fulano: 22/12/2026

CW01 - (E17 SP CENTRO T2)

Folga

CW02 - (E18 - SP NORTE T3)

Produção: 03 soldas ✅

Retirado: trilho quebrado (entalado)

Soldas:

1ª 12h25 km 96+376
2ª 12h50 km 96+380
3ª 13h20 km 96+391 (fechamento) ❌

Solda de fechamento reprovada, foi entalada

Intervalo: 12h00 até 14h00 entregue dentro do combinado`;

describe('colar do WhatsApp', () => {
  it('estaleiro: só o bloco da solda', () => {
    expect(lerWhatsApp(ESTALEIRO).itens).toEqual([{ tipo: 'estaleiro', data: '2026-12-21', soldas: 0, cortes: 2, observacao: 'Manutenção STA.' }]);
  });
  it('caminhões: produção, reprovadas e observação', () => {
    const { itens } = lerWhatsApp(CAMINHOES);
    expect(itens).toEqual([
      { tipo: 'caminhao', data: '2026-12-22', caminhao: 'CW01', soldas: null, reprovadas: null, observacao: 'Folga' },
      { tipo: 'caminhao', data: '2026-12-22', caminhao: 'CW02', soldas: 3, reprovadas: 1, observacao: 'Retirado: trilho quebrado (entalado). Solda de fechamento reprovada, foi entalada' },
    ]);
  });
  it('sem data avisa em vez de chutar', () => expect(lerWhatsApp('CW01\nFolga').avisos).toHaveLength(1));
});

const d = (s: string) => new Date(`${s}T00:00:00Z`);
describe('planilhas', () => {
  it('geração: junta as linhas do dia e pula o fim de semana vazio', () => {
    const { itens } = lerPlanilha(
      [{ nome: 'Jean', linhas: [
        ['DATA', 'LOCAL', 'CORTE', 'CARREGAMENTO', 'PERFIL', 'QUANTIDADE', 'DEIXADA NA VIA', 'OBS'],
        [d('2026-12-15'), 'ZPT', 340, 100, 'TR60', 10, null, 'Recolhimento'],
        [d('2026-12-15'), null, null, 50.5, 'TR57', 5, 20, null],
        [d('2026-12-19'), null, null, null, null, null, null, 'Sábado'],
        [d('2026-12-30'), 'ZPT', 1, null, null, null, null, 'futuro'],
      ] }],
      '2026-12-23',
    );
    expect(itens).toEqual([
      { tipo: 'geracao', data: '2026-12-15', lider: 'BRUNO', local: 'ZPT', corteM: 340, observacao: 'Recolhimento', carretas: [
        { perfis: ['TR60'], quantidade: 10, carregamentoM: 100, deixadaViaM: null },
        { perfis: ['TR57'], quantidade: 5, carregamentoM: 50.5, deixadaViaM: 20 },
      ] },
    ]);
  });
  it('trilheiro: barras do dia, local e status', () => {
    const { itens } = lerPlanilha(
      [{ nome: 'E42', linhas: [
        ['DATA', 'Barras Descarregadas', 'Barras Restantes', 'Local Atual', 'Escala Equipe', 'Status'],
        [d('2026-12-21'), 3, 0, 'ZRX', '5x2', 'Descarga de 3 TLSs'],
      ] }],
      '2026-12-23',
    );
    expect(itens).toEqual([{ tipo: 'trilheiro', data: '2026-12-21', trilheiro: 'E42', barras: 3, local: 'ZRX', observacao: 'Descarga de 3 TLSs' }]);
  });
  it('arquivo de outra coisa avisa', () => expect(lerPlanilha([{ nome: 'Plan1', linhas: [] }], '2026-12-23').avisos).toHaveLength(1));
});

describe('CW03 e datas', () => {
  const texto = `[12/21/26, 8:30:47 AM] +55 41 8877-0504: 11/12/2026

CW03 - (USINA PONTA GROSSA)

- PRODUÇÃO: 36 soldas (1502 a 1538)
- 1 corte
- HORIMETRO: 1696,55

2º turno

- PRODUÇÃO: 48 soldas (1539 a 1586)`;
  it('soma os dois turnos, conta o corte e avisa da data distante do envio', () => {
    const r = lerWhatsApp(texto);
    expect(r.itens[0]).toMatchObject({ caminhao: 'CW03', data: '2026-12-11', soldas: 84, reprovadas: 1, observacao: null });
    expect(r.avisos[0]).toContain('enviada em 21/12');
  });
});

import { describe, expect, it } from 'vitest';
import { lancamentosDeMovimentacao, type MovFonte } from '@/lib/estoque/derivacoes';
import { posicaoNoEstoque, rotuloPerfilEstoque } from '@/lib/estoque/trilhos';
import { PERFIS_ESCOLHA, opcoesPerfil, rotuloPerfil } from '@/lib/domain/perfil';

const grupo = (perfil: string, tipoMaterial: string, classificacao: string | null) => ({
  tipoMaterial,
  perfil,
  classificacao,
  fabricante: tipoMaterial === 'NOVO' ? 'NIPPON' : null,
  formaNovo: tipoMaterial === 'NOVO' ? 'LISA' : null,
  metrosTotal: 240,
  medicoes: tipoMaterial === 'SUCATA' ? [{ metros: 240, classificacaoSC: 'SC1' }] : [],
});
const mov = (g: ReturnType<typeof grupo>): MovFonte =>
  ({ id: 'm1', tipo: 'RECEBIMENTO', status: 'CONFERIDO', data: '2026-12-08', rotulo: 'Recebimento', grupos: [g] }) as unknown as MovFonte;
const perfilNoEstoque = (g: ReturnType<typeof grupo>) => lancamentosDeMovimentacao(mov(g)).map((l) => `${l.secao} ${l.perfil} ${l.classe}`);

describe('60 separado em UIC 60 e GB 60', () => {
  it('reemprego G1 fica no perfil escolhido (foi contado separado)', () => {
    expect(perfilNoEstoque(grupo('UIC60', 'REEMPREGO', 'G1'))).toEqual(['REEMPREGO UIC60 G1']);
    expect(perfilNoEstoque(grupo('GB60', 'REEMPREGO', 'G1'))).toEqual(['REEMPREGO GB60 G1']);
  });

  it('o resto do 60 (G2, G3, novo, sucata) entra no TR60 diversos até a contagem', () => {
    expect(perfilNoEstoque(grupo('GB60', 'REEMPREGO', 'G2'))).toEqual(['REEMPREGO TR60 G2']);
    expect(perfilNoEstoque(grupo('UIC60', 'REEMPREGO', 'G3'))).toEqual(['REEMPREGO TR60 G3']);
    expect(perfilNoEstoque(grupo('UIC60', 'NOVO', null))).toEqual(['NOVO TR60 NORMAL']);
    expect(perfilNoEstoque(grupo('GB60', 'SUCATA', null))).toEqual(['SUCATA TR60 SC1']);
  });

  it('TLS de reemprego fica separado; outros perfis não mudam', () => {
    expect(posicaoNoEstoque({ secao: 'REEMPREGO', perfil: 'GB60', tipo: 'TLS', fabricante: null, classe: 'TLS' }).perfil).toBe('GB60');
    expect(posicaoNoEstoque({ secao: 'REEMPREGO', perfil: 'TR68', tipo: 'BARRA', fabricante: null, classe: 'G2' }).perfil).toBe('TR68');
  });

  it('o Pátio escolhe UIC 60 ou GB 60, nunca TR60; um TR60 já gravado continua aparecendo', () => {
    expect(PERFIS_ESCOLHA.includes('TR60' as never)).toBe(false);
    expect(PERFIS_ESCOLHA.includes('UIC60')).toBe(true);
    expect(PERFIS_ESCOLHA.includes('GB60')).toBe(true);
    expect(opcoesPerfil('TR60').includes('TR60')).toBe(true);
    expect(opcoesPerfil('UIC60').includes('TR60')).toBe(false);
  });

  it('nomes para mostrar', () => {
    expect(rotuloPerfil('UIC60')).toBe('UIC 60');
    expect(rotuloPerfil('GB60')).toBe('GB 60');
    expect(rotuloPerfil('TR68')).toBe('TR68');
    expect(rotuloPerfilEstoque('TR60')).toBe('TR60 diversos');
  });
});

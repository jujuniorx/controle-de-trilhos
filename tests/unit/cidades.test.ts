import { describe, expect, it } from 'vitest';
import { buscarCidades, cidadesDoCadastro, reconhecerCidade } from '@/lib/domain/cidades';

const CADASTRO = ['EMBU-GUAÇU', 'EVANGELISTA', 'FERNANDO PRESTES', 'ITU', 'BAURU', 'ALTO TAQUARI', 'RESENDE'];
const nome = (t: string) => reconhecerCidade(t, CADASTRO).nome;

describe('reconhecer a cidade digitada', () => {
  it('põe o acento sozinho', () => {
    expect(nome('MATAO')).toBe('MATÃO');
    expect(nome('sao jose do rio preto')).toBe('SÃO JOSÉ DO RIO PRETO');
    expect(nome('Sao Paulo - SP')).toBe('SÃO PAULO');
    expect(nome('tres lagoas ms')).toBe('TRÊS LAGOAS');
  });
  it('a própria usina é Bauru', () => {
    for (const t of ['USINA DE TRILHO BAURU', 'Usina de Trilhos', 'ZTP', 'usina ztp']) expect(nome(t)).toBe('BAURU');
  });
  it('corrige erro de digitação', () => {
    expect(nome('FEENANDO PRESTES')).toBe('FERNANDO PRESTES');
    expect(nome('IBUGUACU-SP')).toBe('EMBU-GUAÇU');
    expect(nome('ARARAQUAARA')).toBe('ARARAQUARA');
    expect(nome('VOTUPORAGA')).toBe('VOTUPORANGA');
  });
  it('não troca uma cidade que existe por outra parecida', () => {
    for (const t of ['ITUPEVA', 'ITAPEVA', 'ITAPEVI', 'JAÚ', 'IPERÓ', 'SOROCABA', 'TAQUARI']) expect(reconhecerCidade(t, CADASTRO)).toEqual({ nome: t, reconhecida: true });
  });
  it('reconhece a sigla da estação da Rumo', () => {
    expect(nome('JAR')).toBe('ARAÇATUBA');
  });
  it('lugar desconhecido fica como foi digitado', () => {
    expect(reconhecerCidade('Pedreira do Zé', CADASTRO)).toEqual({ nome: 'PEDREIRA DO ZÉ', reconhecida: false });
    expect(reconhecerCidade('', CADASTRO).reconhecida).toBe(false);
  });
  it('busca enquanto digita, com o estado', () => {
    expect(buscarCidades('mata', CADASTRO)[0]).toEqual({ nome: 'MATÃO', uf: 'SP', sigla: 'ZMA' });
    expect(buscarCidades('mata', CADASTRO).map((x) => x.nome)).toContain('MATA');
    expect(buscarCidades('fer', CADASTRO)[0]!.nome).toBe('FERNANDO PRESTES');
    expect(buscarCidades('', CADASTRO)).toEqual([]);
  });
  it('acha a cidade pela sigla e mostra a sigla de cada uma', () => {
    expect(buscarCidades('zpt', CADASTRO)[0]).toMatchObject({ nome: 'PARATINGA', sigla: 'ZPT' });
    expect(buscarCidades('ztp', CADASTRO)[0]).toMatchObject({ nome: 'BAURU' });
    expect(buscarCidades('ztp', CADASTRO)[0]!.sigla).toContain('ZTP');
    expect(cidadesDoCadastro(CADASTRO).find((c) => c.nome === 'EMBU-GUAÇU')!.sigla).toBe('ZEM');
  });
});

import { describe, expect, it } from 'vitest';
import { buscarLocais, chaveBusca, distancia, mesmoLocal, sugerirLocal } from '@/lib/domain/locais';

const LISTA = ['EMBU-GUAÇU', 'EVANGELISTA', 'FERNANDO PRESTES', 'INOCÊNCIA', 'ITU', 'PONTA GROSSA', 'RESENDE', 'SANTA ADÉLIA', 'CAUCAIA DO ALTO', 'BAURU'];

describe('cadastro de locais', () => {
  it('a mesma cidade escrita de vários jeitos tem a mesma chave', () => {
    expect(chaveBusca('Itu - SP')).toBe('ITU');
    expect(chaveBusca('ITU SP')).toBe('ITU');
    expect(chaveBusca('EMBUGUACU-SP')).toBe(chaveBusca('EMBU-GUAÇU'));
    expect(chaveBusca('INOCÊNCIA-MS MS')).toBe(chaveBusca('inocencia'));
    expect(chaveBusca('Ponta grossa')).toBe('PONTAGROSSA');
  });

  it('mesmo local acha a grafia oficial', () => {
    expect(mesmoLocal('embuguacu', LISTA)).toBe('EMBU-GUAÇU');
    expect(mesmoLocal('Evangelista-SP', LISTA)).toBe('EVANGELISTA');
    expect(mesmoLocal('SOROCABA', LISTA)).toBeNull();
  });

  it('erro de digitação vira sugestão', () => {
    expect(sugerirLocal('FEENANDO PRESTES', LISTA)).toBe('FERNANDO PRESTES');
    expect(sugerirLocal('IBUGUACU-SP', LISTA)).toBe('EMBU-GUAÇU');
    expect(sugerirLocal('REZENDE', LISTA)).toBe('RESENDE');
    expect(sugerirLocal('SANTA ADELIA', LISTA)).toBe('SANTA ADÉLIA');
    expect(sugerirLocal('SOROCABA', LISTA)).toBeNull();
    expect(sugerirLocal('ITUPEVA', LISTA)).toBeNull();
  });

  it('busca enquanto digita: começa igual, depois contém, depois parecido', () => {
    expect(buscarLocais('pon', LISTA)[0]).toBe('PONTA GROSSA');
    expect(buscarLocais('grossa', LISTA)).toEqual(['PONTA GROSSA']);
    expect(buscarLocais('embuga', LISTA)[0]).toBe('EMBU-GUAÇU');
    expect(buscarLocais('ibuguac', LISTA)[0]).toBe('EMBU-GUAÇU');
    expect(buscarLocais('', LISTA, 3)).toEqual(['BAURU', 'CAUCAIA DO ALTO', 'EMBU-GUAÇU']);
  });

  it('distância entre textos', () => {
    expect(distancia('REZENDE', 'RESENDE')).toBe(1);
    expect(distancia('', 'ABC')).toBe(3);
  });
});

describe('mais de um destino no mesmo campo', () => {
  it('separa por barra ou por "E" entre nomes', async () => {
    const { separarLocais } = await import('@/lib/domain/locais');
    expect(separarLocais('SÃO VICENTE / PARATINGA')).toEqual(['SÃO VICENTE', 'PARATINGA']);
    expect(separarLocais('FEENANDO PRESTES/CATIGUA')).toEqual(['FEENANDO PRESTES', 'CATIGUA']);
    expect(separarLocais('FERNANDO PRESTES E CÂNDIDO RODRIGUES')).toEqual(['FERNANDO PRESTES', 'CÂNDIDO RODRIGUES']);
    expect(separarLocais('ITU')).toEqual(['ITU']);
    expect(separarLocais('')).toEqual([]);
  });

  it('junta sem repetir a mesma cidade', async () => {
    const { juntarLocais } = await import('@/lib/domain/locais');
    expect(juntarLocais(['São Vicente', 'PARATINGA', 'sao vicente'])).toBe('SÃO VICENTE / PARATINGA');
  });
});

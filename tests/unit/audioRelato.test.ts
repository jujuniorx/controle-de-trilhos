import { describe, expect, it } from 'vitest';
import { lerAudioDataUrl } from '@/lib/domain/audioRelato';

describe('lerAudioDataUrl', () => {
  it('aceita o cabeçalho com espaço que o celular mandou (webm; codecs=opus)', () => {
    const r = lerAudioDataUrl('data:audio/webm; codecs=opus;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZwH');
    expect(r).toEqual({ mime: 'audio/webm', base64: 'GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZwH' });
  });
  it('aceita os formatos de sempre', () => {
    expect(lerAudioDataUrl('data:audio/webm;codecs=opus;base64,AAAA')?.mime).toBe('audio/webm');
    expect(lerAudioDataUrl('data:audio/mp4;base64,AAAA')?.mime).toBe('audio/mp4');
    expect(lerAudioDataUrl('data:audio/mp4;codecs=mp4a.40.2;base64,AAAA')?.mime).toBe('audio/mp4');
    expect(lerAudioDataUrl('DATA:AUDIO/OGG ;  codecs=opus ; base64,AAAA')?.mime).toBe('audio/ogg');
  });
  it('recusa o que não é áudio em base64', () => {
    expect(lerAudioDataUrl('data:text/html;base64,AAAA')).toBeNull();
    expect(lerAudioDataUrl('data:audio/webm;base64,')).toBeNull();
    expect(lerAudioDataUrl('data:audio/webm;base64,AA AA')).toBeNull();
    expect(lerAudioDataUrl('data:audio/webm;base64,AA$A')).toBeNull();
    expect(lerAudioDataUrl('data:audio/webm,AAAA')).toBeNull();
    expect(lerAudioDataUrl('')).toBeNull();
  });
});

import { guessMethod, methodLabel } from './methods';

describe('catch methods', () => {
  it('reads the specific lure before the general one', () => {
    expect(guessMethod('Squid jig, pink, 3.0')).toBe('lure:Squid jig');
    expect(guessMethod('1/8 oz jig head')).toBe('lure:Jig');
    expect(guessMethod('Slip float with PowerBait')).toBe('bait:Dough bait');
    expect(guessMethod('')).toBe('');
  });

  it('shows a stored method in words and keeps an unknown one as written', () => {
    expect(methodLabel('lure:Squid jig')).toBe('Lure · Squid jig');
    expect(methodLabel('bait:')).toBe('Bait');
    expect(methodLabel('bank:float')).toBe('bank:float');
  });
});

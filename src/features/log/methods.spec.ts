import { guessMethod, methodLabel } from './methods';

describe('catch methods', () => {
  it('reads the specific lure before the general one', () => {
    expect(guessMethod('Squid jig, pink, 3.0')).toBe('lure:Squid jig');
    expect(guessMethod('1/8 oz jig head')).toBe('lure:Jig');
    expect(guessMethod('Slip float with PowerBait')).toBe('bait:Dough bait');
    expect(guessMethod('')).toBe('');
  });

  it('does not take a live minnow for the minnow lure, or "egi" inside another word for a squid jig', () => {
    expect(guessMethod('Live minnow under a slip float')).toBe('bait:Live bait');
    expect(guessMethod('Suspending minnow, 110 mm')).toBe('lure:Jerkbait');
    expect(guessMethod('Squarebill crankbait, sexy shiner')).toBe('lure:Crankbait');
    expect(guessMethod('Golden shiner on a circle hook')).toBe('bait:Live bait');
    expect(guessMethod('Begin with a 1/4 oz spoon in this region')).toBe('lure:Spoon');
    expect(guessMethod('Egi 3.5, orange')).toBe('lure:Squid jig');
    expect(guessMethod('Lake Monroe: nightcrawler on a split shot')).toBe('bait:Worms');
    expect(guessMethod('Cured roe under a float')).toBe('bait:Roe / eggs');
  });

  it('shows a stored method in words and keeps an unknown one as written', () => {
    expect(methodLabel('lure:Squid jig')).toBe('Lure · Squid jig');
    expect(methodLabel('bait:')).toBe('Bait');
    expect(methodLabel('bank:float')).toBe('bank:float');
  });
});

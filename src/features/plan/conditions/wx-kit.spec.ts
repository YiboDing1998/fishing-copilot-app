import { wxKit } from './wx-logic';

describe('conditions units and clock', () => {
  it('converts °F readings and server sentences when °C is picked', () => {
    const c = wxKit('C', '-08:00');
    expect(c.tv(50)).toBeCloseTo(10);
    expect(c.tv(undefined)).toBeNull();
    expect(c.degText('Water 48–52 °F, air 32 °F')).toBe('Water 9–11 °C, air 0 °C');
    expect(wxKit('F', '-08:00').degText('Water 48 °F')).toBe('Water 48 °F');
  });

  it("shows times at the spot's own offset, not the phone's", () => {
    const ms = Date.parse('2026-12-12T14:00:00Z');
    expect(wxKit('F', '-06:00').time(ms, { hour: 'numeric', hour12: false })).toBe('08');
    expect(wxKit('F', '-08:00').time(ms, { hour: 'numeric', hour12: false })).toBe('06');
  });
});

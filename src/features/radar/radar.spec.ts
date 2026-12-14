import { miles, ring } from './radar';

describe('catch radar geometry', () => {
  // A wrong distance would list posts outside the 50 miles or hide ones inside.
  it('measures miles between two points', () => {
    expect(Math.round(miles({ lat: 47.6062, lon: -122.3321 }, { lat: 47.2529, lon: -122.4443 }))).toBe(25); // Seattle to Tacoma
  });
  it('draws the circle 50 miles out', () => {
    const c = { lat: 47.6, lon: -122.3 };
    for (const [lon, lat] of ring(c)) expect(Math.round(miles(c, { lat, lon }))).toBe(50);
  });
});

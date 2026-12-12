import { cellsIn, toContours, zoomOf } from './map';

describe('map cells', () => {
  it('covers the view with the server cells, south-west corners rounded', () => {
    expect(cellsIn({ south: 47.3, west: -122.6, north: 47.7, east: -122.1 }, 0.5)).toEqual([
      [47, -123],
      [47, -122.5],
      [47.5, -123],
      [47.5, -122.5],
    ]);
  });

  it('asks for nothing when zoomed out over too many cells', () => {
    expect(cellsIn({ south: 40, west: -125, north: 49, east: -110 }, 0.5)).toEqual([]);
  });

  it('turns GeoJSON lines into contours and skips the rest', () => {
    const got = toContours('47,-122', {
      features: [
        {
          geometry: {
            type: 'LineString',
            coordinates: [
              [-122, 47],
              [-122.1, 47.1],
            ],
          },
          properties: { depth: 20 },
        },
        { geometry: { type: 'Point', coordinates: [-122, 47] }, properties: { depth: 5 } },
      ],
    });
    expect(got).toHaveLength(1);
    expect(got[0].depth).toBe(20);
    expect(Math.round(zoomOf(0.35))).toBe(10);
  });
});

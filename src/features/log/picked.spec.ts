import { exifPoint, exifTime, localNow } from './picked';

describe('what a photo says', () => {
  it('reads the camera time and leaves a photo without one empty', () => {
    expect(exifTime({ DateTimeOriginal: '2026:12:10 07:40:12' })).toBe('2026-12-10T07:40');
    expect(exifTime({})).toBe('');
    expect(exifTime(null)).toBe('');
  });

  it('puts a western point west (iOS and Android shapes)', () => {
    expect(exifPoint({ '{GPS}': { Latitude: 47.6, LatitudeRef: 'N', Longitude: 122.3, LongitudeRef: 'W' } })).toEqual({ lat: 47.6, lon: -122.3 });
    expect(exifPoint({ GPSLatitude: 47.6, GPSLatitudeRef: 'N', GPSLongitude: 122.3, GPSLongitudeRef: 'W' })).toEqual({ lat: 47.6, lon: -122.3 });
    expect(exifPoint({ '{GPS}': { Latitude: 0, Longitude: 0 } })).toBeNull();
  });

  it('writes the local time the server takes', () => {
    expect(localNow(new Date(2026, 11, 3, 9, 5))).toBe('2026-12-03T09:05');
  });
});

import { lookAt, phaseAt } from './sky';

// Seattle on 2026-12-20: sunrise 07:55, sunset 16:20 (UTC-8).
const at = (hour: number, minute = 0, day = 20) => Date.UTC(2026, 11, day, hour + 8, minute);
const sunrise = at(7, 55);
const sunset = at(16, 20);

describe('the time of day the pond shows', () => {
  it('follows the place’s sunrise and sunset, not fixed hours', () => {
    expect(phaseAt(at(6, 0), sunrise, sunset)).toBe('night');
    expect(phaseAt(at(7, 20), sunrise, sunset)).toBe('night');
    expect(phaseAt(at(7, 30), sunrise, sunset)).toBe('dawn');
    expect(phaseAt(at(8, 35), sunrise, sunset)).toBe('dawn');
    expect(phaseAt(at(8, 45), sunrise, sunset)).toBe('day');
    expect(phaseAt(at(15, 50), sunrise, sunset)).toBe('day');
    expect(phaseAt(at(16, 0), sunrise, sunset)).toBe('dusk');
    expect(phaseAt(at(17, 0), sunrise, sunset)).toBe('dusk');
    expect(phaseAt(at(17, 10), sunrise, sunset)).toBe('night');
    expect(phaseAt(at(23, 30), sunrise, sunset)).toBe('night');
  });

  it('still tells night from day with sun times cached two days ago', () => {
    expect(phaseAt(at(12, 0, 22), sunrise, sunset)).toBe('day');
    expect(phaseAt(at(2, 0, 22), sunrise, sunset)).toBe('night');
    expect(phaseAt(at(12, 0, 18), sunrise, sunset)).toBe('day');
  });

  it('shows rain and snow under the overcast pictures and a clear sky under the clear ones', () => {
    expect(lookAt(at(12), { kind: 'clear', sunrise, sunset })).toEqual({ look: 'day-clear', phase: 'day', falling: null });
    expect(lookAt(at(12), { kind: 'cloudy', sunrise, sunset })).toEqual({ look: 'day-overcast', phase: 'day', falling: null });
    expect(lookAt(at(16), { kind: 'rain', sunrise, sunset })).toEqual({ look: 'dusk-overcast', phase: 'dusk', falling: 'rain' });
    expect(lookAt(at(22), { kind: 'snow', sunrise, sunset })).toEqual({ look: 'night-overcast', phase: 'night', falling: 'snow' });
  });

  it('goes by the phone’s clock under a clear sky when the server has no answer', () => {
    const local = (hour: number) => new Date(2026, 11, 20, hour, 0).getTime();
    expect(lookAt(local(12), null).look).toBe('day-clear');
    expect(lookAt(local(23), undefined).look).toBe('night-clear');
    expect(lookAt(local(7), { kind: 'rain', sunrise: null, sunset: null })).toEqual({ look: 'dawn-overcast', phase: 'dawn', falling: 'rain' });
  });
});

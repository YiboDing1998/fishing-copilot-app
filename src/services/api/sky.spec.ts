import { skyApi } from './sky';

const answer = (body: unknown) => {
  globalThis.fetch = jest.fn().mockResolvedValue({ status: 200, ok: true, json: () => Promise.resolve(body) }) as unknown as typeof fetch;
  return skyApi.now();
};

describe('the sky where the angler is', () => {
  it('reads the weather and the sun times with the place’s own offset', async () => {
    const sky = await answer({ located: true, kind: 'snow', sunrise: '2026-12-20T07:55-08:00', sunset: '2026-12-20T16:20-08:00' });
    expect(sky).toEqual({ kind: 'snow', sunrise: Date.UTC(2026, 11, 20, 15, 55), sunset: Date.UTC(2026, 11, 21, 0, 20) });
  });

  it('is unknown without a stored place or with a sky this version cannot show', async () => {
    expect(await answer({ located: false })).toBeNull();
    expect(await answer({ located: true, kind: 'sandstorm', sunrise: null, sunset: null })).toBeNull();
    expect(await answer({})).toBeNull();
  });

  it('keeps the weather when the sun times are missing or unreadable', async () => {
    expect(await answer({ located: true, kind: 'rain', sunrise: null, sunset: null })).toEqual({ kind: 'rain', sunrise: null, sunset: null });
    expect(await answer({ located: true, kind: 'rain', sunrise: 'soon', sunset: '2026-12-20T16:20-08:00' })).toEqual({ kind: 'rain', sunrise: null, sunset: null });
  });
});

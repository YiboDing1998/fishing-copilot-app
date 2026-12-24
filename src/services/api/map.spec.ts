import { mapRead } from './map';

const answer = (status: number, body: unknown) =>
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: status < 400, status, json: async () => body } as Response);

describe('reads for the map page', () => {
  afterEach(() => jest.restoreAllMocks());

  it("passes on the map's data", async () => {
    answer(200, { items: [1] });
    expect(await mapRead('/api/map/places?lat=47.01&lon=-122.49')).toEqual({ status: 200, data: { items: [1] } });
  });

  it('answers a failed read, so the page does not wait for ever', async () => {
    answer(500, {});
    expect((await mapRead('/api/config/map')).status).toBe(500);
  });

  it('never reads account data for the page', async () => {
    const fetched = answer(200, {});
    for (const path of ['/api/auth', '/api/messages', '/api/map/../auth', '/api/posts/photos/../../auth', 'https://example.com/api/map/'])
      expect((await mapRead(path)).status).toBe(403);
    expect(fetched).not.toHaveBeenCalled();
  });
});

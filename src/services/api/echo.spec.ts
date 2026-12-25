import { echoApi } from './echo';

const reply = (body: unknown) => jest.fn().mockResolvedValue({ status: 200, ok: true, json: () => Promise.resolve(body) });

describe('reminder settings from the server', () => {
  it('shows a kind the server did not mention as on, which is what the server does with it', async () => {
    globalThis.fetch = reply({ prefs: { licenses: false }, onboarded: true }) as unknown as typeof fetch;
    expect(await echoApi.reminderPrefs()).toEqual({
      prefs: { spots: true, licenses: false, seasons: true, trip: true },
      onboarded: true,
      location: null,
    });
  });

  it('reads an account that never opened the reminders as all on and without a location', async () => {
    globalThis.fetch = reply({}) as unknown as typeof fetch;
    expect(await echoApi.reminderPrefs()).toEqual({
      prefs: { spots: true, licenses: true, seasons: true, trip: true },
      onboarded: false,
      location: null,
    });
  });
});

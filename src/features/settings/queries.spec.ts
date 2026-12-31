import { MutationObserver, QueryClient, QueryObserver } from '@tanstack/react-query';
import { settingMutation } from './queries';

jest.mock('react-native', () => ({ Alert: { alert: jest.fn() } }));
jest.mock('@/i18n', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('@/services/api/echo', () => ({ echoApi: {} }));
jest.mock('@/services/api/memory', () => ({ memoryApi: {} }));
jest.mock('@/services/api/messages', () => ({ messagesApi: {} }));
jest.mock('@/services/api/people', () => ({ peopleApi: {} }));
jest.mock('@/services/api/posts', () => ({ postsApi: {} }));

type Prefs = { daily: boolean; rules: boolean };
const KEY = ['reminders', 'prefs'];

// Lets everything already due run: promise callbacks and the query client's own scheduling.
const settled = () => new Promise<void>((resolve) => setImmediate(() => resolve()));

describe('two switches of one settings page flipped in a row', () => {
  const client = new QueryClient();
  let stop = () => {};
  // Dropped even when the test fails: a watched query and a cached one hold timers that keep the test worker alive.
  afterEach(() => {
    stop();
    client.clear();
  });

  it('both stay off when the first answer comes back last, as they are on the server', async () => {
    const server: Prefs = { daily: true, rules: true };
    const answers: (() => void)[] = [];
    // The server applies a change when it arrives and answers with the record as it was then; the answer is held back.
    const save = jest.fn((change: Partial<Prefs>) => {
      Object.assign(server, change);
      const then = { ...server };
      return new Promise<Prefs>((resolve) => answers.push(() => resolve(then)));
    });
    const read = () => Promise.resolve({ ...server });
    stop = new QueryObserver<Prefs>(client, { queryKey: KEY, queryFn: read }).subscribe(() => undefined);
    await settled();
    const options = settingMutation<Prefs, Partial<Prefs>>(client, KEY, save, (now, change) => ({ ...now, ...change }));
    const change = (value: Partial<Prefs>) => new MutationObserver<Prefs, Error, Partial<Prefs>>(client, options).mutate(value);

    const first = change({ daily: false });
    const second = change({ rules: false });
    await settled();
    expect(save).toHaveBeenCalledTimes(2);
    expect(client.getQueryData(KEY)).toEqual({ daily: false, rules: false });

    // The second answer first; then the first one, which still says "rules: on".
    answers[1]();
    await second;
    expect(client.getQueryData(KEY)).toEqual({ daily: false, rules: false });
    answers[0]();
    await first;
    await settled();

    expect(client.getQueryData(KEY)).toEqual({ daily: false, rules: false });
  });

  it('both go back on when neither reached the server', async () => {
    // The network is down for the changes and for the read that follows them.
    let online = true;
    const read = () => (online ? Promise.resolve({ daily: true, rules: true }) : Promise.reject(new Error('Could not reach the server.')));
    stop = new QueryObserver<Prefs>(client, { queryKey: KEY, queryFn: read, retry: false }).subscribe(() => undefined);
    await settled();
    online = false;
    const fails: ((err: Error) => void)[] = [];
    const save = jest.fn(() => new Promise<Prefs>((_resolve, reject) => fails.push(reject)));
    const options = settingMutation<Prefs, Partial<Prefs>>(client, KEY, save, (now, change) => ({ ...now, ...change }));
    const change = (value: Partial<Prefs>) => new MutationObserver<Prefs, Error, Partial<Prefs>>(client, options).mutate(value).catch(() => undefined);

    const first = change({ daily: false });
    const second = change({ rules: false });
    await settled();
    expect(client.getQueryData(KEY)).toEqual({ daily: false, rules: false });

    fails[0](new Error('Could not reach the server.'));
    await first;
    fails[1](new Error('Could not reach the server.'));
    await second;
    await settled();

    expect(client.getQueryData(KEY)).toEqual({ daily: true, rules: true });
  });
});

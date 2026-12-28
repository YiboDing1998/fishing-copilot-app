import * as Sentry from '@sentry/react-native';
import { ApiError } from './api/api-error';
import { scrubReport, startErrorReports } from './error-reports';

jest.mock('@sentry/react-native', () => ({ init: jest.fn() }));

const init = Sentry.init as jest.Mock;

describe('crash reports', () => {
  afterEach(() => {
    delete process.env.EXPO_PUBLIC_SENTRY_DSN;
    init.mockReset();
  });

  it('sends nothing from a build that has no Sentry address', () => {
    startErrorReports();
    expect(init).not.toHaveBeenCalled();
  });

  it('never asks Sentry for personal data, a trail of actions or screenshots', () => {
    process.env.EXPO_PUBLIC_SENTRY_DSN = 'https://key@o1.ingest.sentry.io/1';
    startErrorReports();
    expect(init).toHaveBeenCalledWith(
      expect.objectContaining({ sendDefaultPii: false, maxBreadcrumbs: 0, attachScreenshot: false, attachViewHierarchy: false }),
    );
  });

  it('cuts the account, the request and the trail off a report before it leaves the phone', () => {
    const sent = scrubReport(
      {
        type: undefined,
        exception: { values: [{ type: 'TypeError', value: 'undefined is not a function' }] },
        user: { id: '42', email: 'angler@example.com' },
        request: { url: 'https://fish.example/api/posts/feed?scope=nearby&lat=47.6&lon=-122.3', cookies: { session: 'abc' } },
        extra: { draft: 'caught two at the dock' },
        breadcrumbs: [{ category: 'console', message: 'angler@example.com signed in' }],
        contexts: { device: { name: 'Jimmy’s iPhone', model: 'iPhone17,1' } },
      },
      new TypeError('undefined is not a function'),
    );
    expect(sent).toEqual({
      type: undefined,
      exception: { values: [{ type: 'TypeError', value: 'undefined is not a function' }] },
      contexts: { device: { model: 'iPhone17,1' } },
    });
  });

  it('does not send a failed server call as a crash', () => {
    expect(scrubReport({ type: undefined }, new ApiError('Wrong email or password.', 401))).toBeNull();
  });
});

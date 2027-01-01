import * as React from 'react';
import { Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import * as Sentry from '@sentry/react-native';
import { ApiError } from './api/api-error';
import { ErrorBoundary, scrubReport, startErrorReports } from './error-reports';

// The real Sentry library runs here; only the network is replaced. What `fetch` is handed is what would leave the phone.
// `init` is the real one too, wrapped so that a test can read the settings it was given.
jest.mock('@sentry/react-native', () => {
  // The library starts a repeating timer as it loads. Loaded under fake timers, that one never keeps the run open.
  jest.useFakeTimers();
  const real = jest.requireActual('@sentry/react-native');
  jest.useRealTimers();
  return { ...real, init: jest.fn(real.init) };
});
type Sent = { url: string; items: { type: string; payload: Record<string, unknown> }[] };
const sent: Sent[] = [];
globalThis.fetch = jest.fn(async (url: unknown, init?: { body?: unknown }) => {
  const body = typeof init?.body === 'string' ? init.body : new TextDecoder().decode(init?.body as Uint8Array);
  const lines = body.split('\n').filter(Boolean).map((line) => JSON.parse(line));
  const items = [];
  for (let i = 1; i < lines.length; i += 2) items.push({ type: lines[i].type, payload: lines[i + 1] });
  sent.push({ url: String(url), items });
  return { status: 200, headers: { get: () => null } };
}) as unknown as typeof fetch;

function Broken(): React.ReactElement {
  throw new TypeError('cannot draw');
}

describe('crash reports', () => {
  it('sets nothing up in a build that has no Sentry address', () => {
    startErrorReports();
    expect(Sentry.getClient()).toBeUndefined();
  });

  describe('in a build with a Sentry address', () => {
    beforeAll(() => {
      process.env.EXPO_PUBLIC_SENTRY_DSN = 'https://key@o1.ingest.sentry.io/1';
      startErrorReports();
    });
    afterAll(async () => {
      delete process.env.EXPO_PUBLIC_SENTRY_DSN;
      await Sentry.close();
    });

    it('does not turn on tracing, which would put Sentry’s headers on every request the app makes', () => {
      expect(Sentry.getClient()!.getIntegrationByName('ReactNativeTracing')).toBeUndefined();
    });

    it('asks Sentry for JavaScript errors only: no native half, sessions, personal data, trail of actions or screenshots', () => {
      // Every setting, so that one added later (a sample rate, a replay) has to be written here as well.
      expect(jest.mocked(Sentry.init).mock.calls).toEqual([
        [
          {
            dsn: 'https://key@o1.ingest.sentry.io/1',
            environment: 'development',
            release: expect.stringMatching(/^fishing-copilot-app@/),
            enableNative: false,
            enableAutoSessionTracking: false,
            sendClientReports: false,
            tracePropagationTargets: [],
            sendDefaultPii: false,
            maxBreadcrumbs: 0,
            attachScreenshot: false,
            attachViewHierarchy: false,
            enableCaptureFailedRequests: false,
            beforeSend: expect.any(Function),
          },
        ],
      ]);
    });

    it('shows the fallback when a screen fails to draw, and reports the error with the allowed fields and no others', async () => {
      const quiet = jest.spyOn(console, 'error').mockImplementation(() => {}); // React prints the error it caught
      await render(
        <ErrorBoundary fallback={<Text>Something went wrong</Text>}>
          <Broken />
        </ErrorBoundary>,
      );
      quiet.mockRestore();
      expect(screen.getByText('Something went wrong')).toBeTruthy();

      await Sentry.flush();
      expect(sent).toHaveLength(1);
      expect(sent[0].url).toContain('https://o1.ingest.sentry.io/api/1/envelope/');
      expect(sent[0].items).toEqual([
        {
          type: 'event',
          payload: {
            event_id: expect.any(String),
            timestamp: expect.any(Number),
            platform: 'javascript',
            level: 'error',
            environment: 'development',
            release: expect.stringMatching(/^fishing-copilot-app@/),
            exception: {
              values: [
                {
                  type: 'TypeError',
                  value: 'cannot draw',
                  stacktrace: { frames: expect.any(Array) },
                  mechanism: { type: 'auto.function.react.error_boundary', handled: true },
                },
                // Which components were being drawn, as a second stack.
                { type: 'React ErrorBoundary TypeError', value: 'cannot draw', stacktrace: { frames: expect.any(Array) } },
              ],
            },
            contexts: { os: {}, device: {} },
            debug_meta: expect.any(Object),
            // `infer_ip: never` tells Sentry not to keep the address the report came from.
            sdk: expect.objectContaining({ name: 'sentry.javascript.react-native', settings: { infer_ip: 'never' } }),
          },
        },
      ]);
    });

    it('does not send a failed server call as a crash', async () => {
      sent.length = 0;
      Sentry.captureException(new ApiError('Wrong email or password.', 401));
      await Sentry.flush();
      expect(sent).toEqual([]);
    });
  });

  it('builds what is sent from the allowed fields, so anything else on a report stays on the phone', () => {
    const report = {
      type: undefined,
      event_id: 'e1',
      timestamp: 1,
      platform: 'javascript',
      level: 'fatal' as const,
      environment: 'production',
      release: 'fishing-copilot-app@1.0.0',
      exception: {
        values: [
          {
            type: 'TypeError',
            value: 'undefined is not a function',
            stacktrace: { frames: [{ filename: 'app:///main.jsbundle', function: 'open', lineno: 3, colno: 9 }] },
            mechanism: { type: 'onerror', handled: false, data: { draft: 'caught two at the dock' } },
          },
        ],
      },
      contexts: {
        os: { name: 'iOS', version: '27.4', build: '24E5' },
        device: { name: 'Jimmy’s iPhone', model: 'iPhone17,1', memory_size: 8 },
        expo_constants: { session_id: 'a-session' },
        trace: { trace_id: 't1', span_id: 's1' },
      },
      debug_meta: { images: [] },
      sdk: { name: 'sentry.javascript.react-native', version: '8.28.1' },
      user: { id: '42', email: 'angler@example.com' },
      request: { url: 'https://fish.example/api/posts/feed?scope=nearby&lat=47.6&lon=-122.3', cookies: { session: 'abc' } },
      extra: { draft: 'caught two at the dock' },
      breadcrumbs: [{ category: 'console', message: 'angler@example.com signed in' }],
      tags: { handle: 'angler' },
      transaction: '/user/42',
      a_field_a_later_sentry_adds: 'anything',
    };
    expect(scrubReport(report, new TypeError('undefined is not a function'))).toEqual({
      type: undefined,
      event_id: 'e1',
      timestamp: 1,
      platform: 'javascript',
      level: 'fatal',
      environment: 'production',
      release: 'fishing-copilot-app@1.0.0',
      exception: {
        values: [
          {
            type: 'TypeError',
            value: 'undefined is not a function',
            stacktrace: { frames: [{ filename: 'app:///main.jsbundle', function: 'open', lineno: 3, colno: 9 }] },
            mechanism: { type: 'onerror', handled: false },
          },
        ],
      },
      contexts: { os: { name: 'iOS', version: '27.4' }, device: { model: 'iPhone17,1' } },
      debug_meta: { images: [] },
      sdk: { name: 'sentry.javascript.react-native', version: '8.28.1' },
    });
  });

  it('drops a report that carries no error', () => {
    expect(scrubReport({ type: undefined, message: 'angler@example.com could not sign in' }, undefined)).toBeNull();
  });
});

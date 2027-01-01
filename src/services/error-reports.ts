/**
 * Crash reports to Sentry: JavaScript errors nothing caught, promise rejections nothing handled, and a screen that
 * failed to draw (`ErrorBoundary`, placed around the app in the root layout).
 *
 * - Off unless the build has EXPO_PUBLIC_SENTRY_DSN (see .env.example). Without it nothing is set up and nothing is sent.
 * - Starts when this file is first imported, so the root layout imports it before anything else: an error while the
 *   rest of the app loads is then reported too.
 * - A report is the error (type, message, stack), the app version, and the system version and device model where
 *   Sentry's JavaScript half can read them (in Expo Go). It never says who is signed in: no account, no cookie, no
 *   request, no typed text, no location. `scrubReport` builds what is sent from a list of allowed fields, so a field
 *   that a later Sentry version or a later change adds to a report stays on the phone until it is listed there.
 * - A failed server call (ApiError) is not a crash and is not sent: the page already shows the server's sentence, and
 *   the server has its own monitoring.
 *
 * Left out on purpose:
 * - Sentry's native half (`enableNative: false`). It would send native crash reports and session counts of its own,
 *   and those never pass `scrubReport`: the library drops `beforeSend` before it starts the native side. So a crash
 *   in native code is not reported. Turn it on only together with the same list of fields applied on the native side.
 * - No trail of earlier actions (breadcrumbs). A trail holds console lines and request addresses, and those carry
 *   handles, ids and map coordinates. Add one only together with a list of what may stay in an address.
 * - No performance tracing, screenshots or session replay. Tracing would also add Sentry's headers to every request
 *   the app makes, the ones to map and weather services included.
 * - No source map upload. In Expo Go a stack already has real file names; a store build needs the Sentry config plugin
 *   (`@sentry/react-native` in app.json `plugins`) and an upload token at build time. Add both with the first EAS build.
 */
import * as Sentry from '@sentry/react-native';
import type { ErrorEvent } from '@sentry/react-native';
import Constants from 'expo-constants';
import { ApiError } from './api/api-error';

/**
 * What leaves the phone: `null` drops the report; otherwise a new report with the fields named here and no others.
 * To send one more field, add it here and to the test, and bring the privacy policy in the app in step.
 */
export function scrubReport(report: ErrorEvent, cause: unknown): ErrorEvent | null {
  if (cause instanceof ApiError || !report.exception?.values?.length) return null;
  const { os, device } = report.contexts ?? {};
  return {
    type: undefined,
    event_id: report.event_id,
    timestamp: report.timestamp,
    platform: report.platform,
    level: report.level,
    environment: report.environment,
    release: report.release,
    exception: {
      values: report.exception.values.map(({ type, value, stacktrace, mechanism }) => ({
        type,
        value,
        stacktrace,
        mechanism: mechanism && { type: mechanism.type, handled: mechanism.handled },
      })),
    },
    contexts: { os: { name: os?.name, version: os?.version }, device: { model: device?.model } },
    debug_meta: report.debug_meta, // which bundle the stack belongs to, for source maps
    sdk: report.sdk, // the Sentry library's own name, version and settings
  };
}

/** Runs once, when this file is first imported (bottom of the file). */
export function startErrorReports(): void {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (!dsn) return;
  Sentry.init({
    dsn,
    environment: __DEV__ ? 'development' : 'production',
    release: `fishing-copilot-app@${Constants.expoConfig?.version ?? '0'}`,
    // JavaScript errors only, and nothing else leaves: see "Left out on purpose" above.
    enableNative: false,
    enableAutoSessionTracking: false, // on the web the library would count sessions
    sendClientReports: false, // counts of reports that were dropped, such as failed server calls
    // No `tracesSampleRate`, not even 0: any number there turns tracing on. Should tracing ever be turned on, the empty
    // list still keeps Sentry's headers off the app's requests.
    tracePropagationTargets: [],
    // Written out even where they repeat the library's defaults, so an update cannot change them.
    sendDefaultPii: false,
    maxBreadcrumbs: 0,
    attachScreenshot: false,
    attachViewHierarchy: false,
    enableCaptureFailedRequests: false,
    beforeSend: (report, hint) => scrubReport(report, hint.originalException),
  });
}

/** Catches an error thrown while a screen draws, reports it, and shows `fallback` in place of what is inside. */
export const ErrorBoundary = Sentry.ErrorBoundary;

startErrorReports();

/**
 * Crash reports to Sentry: JavaScript errors nothing caught, and promise rejections nothing handled.
 *
 * - Off unless the build has EXPO_PUBLIC_SENTRY_DSN (see .env.example). Without it nothing is set up and nothing is sent.
 * - A report is the error (type, message, stack) plus what Sentry reads about the app and the phone: app version,
 *   system version, device model. It never says who is signed in: no account, no cookie, no request, no typed text,
 *   no location. `sendDefaultPii` stays false, which also tells Sentry not to keep the sender's IP address.
 * - A failed server call (ApiError) is not a crash and is not sent: the page already shows the server's sentence, and
 *   the server has its own monitoring.
 *
 * Left out on purpose:
 * - No trail of earlier actions (breadcrumbs). A trail holds console lines and request addresses, and those carry
 *   handles, ids and map coordinates. Add one only together with a list of what may stay in an address.
 * - No performance tracing, screenshots or session replay.
 * - No source map upload. In Expo Go a stack already has real file names; a store build needs the Sentry config plugin
 *   (`@sentry/react-native` in app.json `plugins`) and an upload token at build time. Add both with the first EAS build.
 */
import * as Sentry from '@sentry/react-native';
import type { ErrorEvent } from '@sentry/react-native';
import Constants from 'expo-constants';
import { ApiError } from './api/api-error';

/** What leaves the phone: `null` drops the report; otherwise everything that could name a person is cut off first. */
export function scrubReport(report: ErrorEvent, cause: unknown): ErrorEvent | null {
  if (cause instanceof ApiError) return null;
  delete report.user;
  delete report.request;
  delete report.extra;
  delete report.breadcrumbs;
  delete report.contexts?.device?.name; // "Jimmy's iPhone"
  return report;
}

/** Called once, before the first screen. */
export function startErrorReports(): void {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (!dsn) return;
  Sentry.init({
    dsn,
    environment: __DEV__ ? 'development' : 'production',
    release: `fishing-copilot-app@${Constants.expoConfig?.version ?? '0'}`,
    // The privacy settings are written out even where they repeat the SDK's defaults, so an SDK update cannot change them.
    sendDefaultPii: false,
    maxBreadcrumbs: 0,
    attachScreenshot: false,
    attachViewHierarchy: false,
    enableCaptureFailedRequests: false,
    tracesSampleRate: 0,
    beforeSend: (report, hint) => scrubReport(report, hint.originalException),
  });
}

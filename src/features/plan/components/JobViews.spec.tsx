import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import '@/i18n';
import { postsApi } from '@/services/api/posts';
import { toJob } from '@/services/api/plans';
import { ThemeProvider } from '@/theme';
import { logFromPlan } from '../../log/from-plan';
import { AnswerView } from './JobViews';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: () => null }));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@/services/push', () => ({}));
jest.mock('../../log/from-plan', () => ({ logFromPlan: jest.fn() }));

const trip = { conversation_id: 'c1', water: 'Green Lake', date: '2026-12-27', state: 'Washington' };
const receipt = toJob({ id: 'j1', status: 'answered', state: { answer: 'Want to log the trip?', trip_response: { log_draft: trip } } });

async function show(saved: object[]) {
  jest.spyOn(postsApi, 'mine').mockResolvedValue(saved as never);
  // gcTime: no timer is left running when the test ends
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <AnswerView job={receipt} onSend={jest.fn()} feedback={false} />
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => jest.clearAllMocks());

// The fault: Echo asked "want to log the trip?" after its card was closed, and the app had nothing to tap: the form could
// only be opened empty from another page, not tied to the trip.
it('under the receipt of a trip, a button opens the log form of that trip', async () => {
  await show([]);
  await fireEvent.press(screen.getByText('Log this trip'));
  expect(logFromPlan).toHaveBeenCalledWith('c1', trip);
});

it('once that trip is logged the button opens the log, so the chat opened again cannot log it twice', async () => {
  await show([
    { id: 'p0', conversation_id: 'c1', fished_on: '2026-12-20' },
    { id: 'p1', conversation_id: 'c1', fished_on: '2026-12-27' },
  ]);
  await waitFor(() => expect(screen.getByText('Logged. Open the log')).toBeTruthy());
  await fireEvent.press(screen.getByText('Logged. Open the log'));
  expect(logFromPlan).not.toHaveBeenCalled();
  expect(router.push).toHaveBeenCalledWith({ pathname: '/post/[id]', params: { id: 'p1' } });
});

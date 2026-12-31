import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import '@/i18n';
import { plansApi, toJob } from '@/services/api/plans';
import { ThemeProvider } from '@/theme';
import { SpotScreen } from './SpotScreen';

const mockScroll = { scrollToEnd: jest.fn(), scrollTo: jest.fn() };
const mockRoute: { id: string; plan_job_id?: string } = { id: 'c1' };
jest.mock('react-native-keyboard-controller', () => {
  const { useImperativeHandle } = jest.requireActual('react');
  const { ScrollView, View } = jest.requireActual('react-native');
  return {
    KeyboardStickyView: View,
    KeyboardChatScrollView: ({ ref, ...props }: { ref: React.Ref<unknown> }) => {
      useImperativeHandle(ref, () => mockScroll);
      return <ScrollView testID="page" {...props} />;
    },
  };
});
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-router', () => ({
  router: {},
  useLocalSearchParams: () => mockRoute,
  useFocusEffect: (run: () => void) => jest.requireActual('react').useEffect(run, [run]),
}));
jest.mock('@/services/api/watches', () => ({ fisheryKey: () => '', watchesApi: { list: async () => [] } }));
jest.mock('@/services/api/echo-pictures', () => ({ echoPicturesApi: { sent: async () => ({}) } }));
jest.mock('@/components/ui/nav-header', () => ({ NavHeader: () => null }));
jest.mock('@/components/app/show-error', () => ({ showError: jest.fn(), needsAccount: () => false }));
jest.mock('@/components/app/quota-estimate', () => ({ QuotaEstimate: () => null }));
jest.mock('../echo/Composer', () => ({ Composer: () => null, useComposer: () => ({ clear: jest.fn(), put: jest.fn() }) }));
jest.mock('./components/PlanDashboard', () => {
  const { Text } = jest.requireActual('react-native');
  return { PlanDashboard: ({ jobId, onSend }: { jobId: string; onSend: (msg: string) => void }) =>
    <Text onPress={() => onSend('What about the rig?')}>{jobId}</Text> };
});
jest.mock('./plan-text', () => ({ usePlanInLanguage: (job: unknown) => job, usePlanTextRetry: () => ({}) }));
jest.mock('./components/JobViews', () => {
  const { Text } = jest.requireActual('react-native');
  return { ProgressView: () => <Text>progress</Text>, UserBubble: () => null, FeedbackBar: () => null, FoundReports: () => null };
});

const plan = toJob({ id: 'p1', status: 'done', state: { trip: { date: '2099-01-01', species: 'perch' }, candidates: [{ id: 'a' }], recommendation: { kind: 'fishing' } } });
const running = (state: object) => toJob({ id: 'j2', status: 'running', state });
const conversation = (...more: object[]) => ({
  id: 'c1',
  title: 'Fish Lake',
  messages: [{ role: 'user', content: 'plan', job_id: 'p1' }, { role: 'assistant', content: '', job_id: 'p1' }, ...more],
});

const at = (y: number) =>
  fireEvent.scroll(screen.getByTestId('page'), {
    nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 400, height: 3000 }, layoutMeasurement: { width: 400, height: 800 } },
  });
// In small steps: the page is drawn again only at the end of an act, so one long one would hide what each poll does.
const wait = async (ms: number) => {
  for (let t = 0; t < ms; t += 100) await act(async () => void (await jest.advanceTimersByTimeAsync(100)));
};

function serve(job: ReturnType<typeof running>) {
  const asked = { role: 'user', content: 'more', job_id: 'j2' };
  jest.spyOn(plansApi, 'get').mockResolvedValue({ conversation: conversation(asked), jobs: { p1: plan, j2: job } } as never);
  // Each poll brings a new object, as from the server.
  return jest.spyOn(plansApi, 'job').mockImplementation(async () => ({ ...job }));
}

beforeEach(() => {
  delete mockRoute.plan_job_id;
  jest.useFakeTimers();
  jest.clearAllMocks();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

// 12/28: after "Get the latest intel" every poll took the page to its end, away from the progress at the top.
it('an update goes to its progress once and then leaves the page where the angler scrolls', async () => {
  const started = serve(running({ refresh: { date: '2099-01-01' } }));
  jest.spyOn(plansApi, 'get').mockResolvedValueOnce({ conversation: conversation(), jobs: { p1: plan } } as never);
  jest.spyOn(plansApi, 'refresh').mockResolvedValue({ conversation_id: 'c1', job_id: 'j2' });
  await render(<SpotScreen />, { wrapper: ThemeProvider });
  await wait(100);
  await fireEvent.press(screen.getByText('⟳ Get the latest intel'));
  await wait(100);
  expect(mockScroll.scrollTo).toHaveBeenCalledTimes(1);
  expect(mockScroll.scrollTo).toHaveBeenCalledWith({ y: 0, animated: true });
  expect(screen.getByText('progress')).toBeTruthy();
  // The button stays off while the update runs.
  await fireEvent.press(screen.getByText('Updating…'));
  expect(plansApi.refresh).toHaveBeenCalledTimes(1);
  await at(2200); // its end
  await wait(6000);
  expect(started.mock.calls.length).toBeGreaterThan(3);
  expect(mockScroll.scrollTo).toHaveBeenCalledTimes(1);
  expect(mockScroll.scrollToEnd).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText(/Progress is at the top/));
  expect(mockScroll.scrollTo).toHaveBeenCalledTimes(2);
});

it('an answer being written keeps the page at its end, but not after the angler scrolled up', async () => {
  serve(running({ mode: 'chat' }));
  await render(<SpotScreen />, { wrapper: ThemeProvider });
  await wait(100);
  await at(2200);
  await wait(3000);
  expect(mockScroll.scrollToEnd.mock.calls.length).toBeGreaterThan(1);
  await at(1500);
  mockScroll.scrollToEnd.mockClear();
  await wait(6000);
  expect(mockScroll.scrollToEnd).not.toHaveBeenCalled();
});

it('opens a log on its exact plan, scopes questions to that plan, and leaves ordinary browsing on the latest one', async () => {
  const saved = { ...plan, state: { ...plan.state, trip: { ...plan.state.trip, waterbody: 'West River' } } };
  const later = { ...plan, id: 'p2', state: { ...plan.state, trip: { ...plan.state.trip, waterbody: 'Cove Lake' } } };
  const both = conversation({ role: 'user', content: 'plan 2', job_id: 'p2' }, { role: 'assistant', content: '', job_id: 'p2' });
  jest.spyOn(plansApi, 'get').mockResolvedValue({ conversation: both, jobs: { p1: saved, p2: later } } as never);
  const start = jest.spyOn(plansApi, 'start').mockRejectedValue(new Error('offline'));
  mockRoute.plan_job_id = 'p1';
  const page = await render(<SpotScreen />, { wrapper: ThemeProvider });
  await wait(100);
  expect(screen.queryByText('p2')).toBeNull();
  await fireEvent.press(screen.getByText('p1'));
  expect(start).toHaveBeenCalledWith(expect.objectContaining({ conversationId: 'c1', contextPlanJobId: 'p1' }));
  expect(start.mock.calls[0][0].planJobId).toBeUndefined();
  await page.unmount();
  delete mockRoute.plan_job_id;
  await render(<SpotScreen />, { wrapper: ThemeProvider });
  await wait(100);
  expect(screen.queryByText('p1')).toBeNull();
  expect(screen.getByText('p2')).toBeTruthy();
});

it('does not open the latest dashboard if a linked trip has disappeared', async () => {
  mockRoute.plan_job_id = 'missing';
  jest.spyOn(plansApi, 'get').mockResolvedValue({ conversation: conversation(), jobs: { p1: plan } } as never);
  await render(<SpotScreen />, { wrapper: ThemeProvider });
  await wait(100);
  expect(screen.queryByText('p1')).toBeNull();
  expect(screen.getByText(/This trip changed/)).toBeTruthy();
});

import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import '@/i18n';
import { plansApi, toJob } from '@/services/api/plans';
import type { JobState } from '@/services/api/plan-types';
import { ThemeProvider } from '@/theme';
import { SpotScreen } from './SpotScreen';

const mockScroll = { scrollToEnd: jest.fn(), scrollTo: jest.fn() };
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
  useLocalSearchParams: () => ({ id: 'c1' }),
  useFocusEffect: (run: () => void) => jest.requireActual('react').useEffect(run, [run]),
}));
jest.mock('@/services/api/watches', () => ({ fisheryKey: () => '', watchesApi: { list: async () => [] } }));
jest.mock('@/services/api/echo-pictures', () => ({ echoPicturesApi: { sent: async () => ({}) } }));
jest.mock('@/components/ui/nav-header', () => ({ NavHeader: () => null }));
jest.mock('@/components/app/show-error', () => ({ showError: jest.fn(), needsAccount: () => false }));
jest.mock('@/components/app/quota-estimate', () => ({ QuotaEstimate: () => null }));
jest.mock('../echo/Composer', () => ({ Composer: () => null, useComposer: () => ({ clear: jest.fn(), put: jest.fn() }) }));
jest.mock('./components/VerdictCard', () => ({ VerdictCard: () => null }));
jest.mock('./components/PlanHeader', () => ({ PlanHeader: () => null }));
// The plan itself, as one of its sentences: enough to see which language it is in.
jest.mock('./components/PlanDashboard', () => {
  const { Text } = jest.requireActual('react-native');
  return { PlanDashboard: ({ state }: { state: JobState }) => <Text>{`plan: ${state.recommendation?.why?.join(' ')}`}</Text> };
});
jest.mock('./components/JobViews', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    ProgressView: () => <Text>progress</Text>,
    UserBubble: () => null,
    FeedbackBar: () => null,
    FoundReports: () => null,
    AssistantBlock: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    DoneAction: ({ text }: { text: string }) => <Text>{`done: ${text}`}</Text>,
  };
});

const why = ['Fish the inlet early.', 'Small spoons work.'];
const planState = { trip: { date: '2099-01-01', species: 'perch' }, candidates: [{ id: 'a' }], recommendation: { kind: 'fishing', why }, language: 'en' };
const plan = toJob({ id: 'p1', status: 'done', state: planState });
const chatRetry = { stage: 'chat', token: 't1', message: 'I couldn’t finish writing this reply.', label: 'Retry' };
const asked = { role: 'user', content: 'stop following it and tell me about the rig', job_id: 'j2' };
const conversation = (...more: object[]) => ({
  id: 'c1',
  title: 'Fish Lake',
  messages: [{ role: 'user', content: 'plan', job_id: 'p1' }, { role: 'assistant', content: '', job_id: 'p1' }, ...more],
});
const serve = (messages: object[], jobs: object) => jest.spyOn(plansApi, 'get').mockResolvedValue({ conversation: conversation(...messages), jobs } as never);

const wait = async (ms: number) => {
  for (let t = 0; t < ms; t += 100) await act(async () => void (await jest.advanceTimersByTimeAsync(100)));
};
const show = async () => {
  // gcTime: no timer is left running when the test ends
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <SpotScreen />
      </ThemeProvider>
    </QueryClientProvider>,
  );
  await wait(200);
};

let translate: jest.SpyInstance;
beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  translate = jest.spyOn(plansApi, 'translate').mockResolvedValue({ texts: {} });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

// The fault (owner 12/31, and the server's V1.4 answer to it): under a plan, an answer that failed showed one red line.
// The web page has the server's Retry button there and lists what Echo had already done; the app had neither.
it('a failed answer under a plan shows what was done and Retry; the tap tries that same job again and the page follows it', async () => {
  const failed = toJob({
    id: 'j2',
    status: 'failed',
    error: chatRetry.message,
    state: { retry: chatRetry, echo: { done: [{ text: 'Stopped following Fish Lake' }] } },
  });
  serve([asked, { role: 'assistant', content: chatRetry.message, job_id: 'j2' }], { p1: plan, j2: failed });
  const retry = jest.spyOn(plansApi, 'retry').mockImplementation(async () => {
    // The server takes its failed answer out of the conversation and the job runs again.
    serve([asked], { p1: plan, j2: toJob({ id: 'j2', status: 'running', state: { mode: 'chat' } }) });
    return { job_id: 'j2', conversation_id: 'c1' };
  });
  const polled = jest.spyOn(plansApi, 'job').mockImplementation(async () => toJob({ id: 'j2', status: 'running', state: { mode: 'chat' } }));
  const start = jest.spyOn(plansApi, 'start');
  await show();
  expect(screen.getByText(chatRetry.message)).toBeTruthy();
  expect(screen.getByText('done: Stopped following Fish Lake')).toBeTruthy();
  expect(screen.queryByText(/Research failed/)).toBeNull();
  await wait(3000);
  expect(retry).not.toHaveBeenCalled(); // opening the page and waiting on it never retries
  await fireEvent.press(screen.getByText('Retry'));
  await wait(200);
  expect(retry).toHaveBeenCalledTimes(1);
  expect(retry).toHaveBeenCalledWith('j2', 't1');
  expect(screen.queryByText(chatRetry.message)).toBeNull();
  expect(screen.getByText('progress')).toBeTruthy();
  expect(polled).toHaveBeenCalledWith('j2'); // the job that failed, not a new one
  expect(start).not.toHaveBeenCalled(); // the user's words are not sent again as a new question
});

it('a refused retry leaves the server’s reason at the button and reads the conversation again', async () => {
  const failed = toJob({ id: 'j2', status: 'failed', state: { retry: chatRetry } });
  const read = serve([asked, { role: 'assistant', content: chatRetry.message, job_id: 'j2' }], { p1: plan, j2: failed });
  jest.spyOn(plansApi, 'retry').mockRejectedValue(new Error('This step has changed. Refresh the conversation.'));
  await show();
  expect(read).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByText('Retry'));
  await wait(200);
  expect(screen.getByText('This step has changed. Refresh the conversation.')).toBeTruthy();
  expect(read).toHaveBeenCalledTimes(2); // the conversation is read again, as the server asks
  expect(screen.queryByText('progress')).toBeNull();
});

it('a failed answer saved before the server had retries reads as it always did', async () => {
  serve([asked, { role: 'assistant', content: '', job_id: 'j2' }], { p1: plan, j2: toJob({ id: 'j2', status: 'failed', error: 'boom', state: {} }) });
  await show();
  expect(screen.getByText('Research failed: boom')).toBeTruthy();
  expect(screen.queryByText('Retry')).toBeNull();
});

// A plan whose last step (writing the recommendation) failed keeps what it found. The app asked for its translation at
// once, got "nothing yet" and kept that for good: after a retry that worked, the plan would have stayed untranslated.
it('a plan whose recommendation failed shows Retry over what it found, and its translation is not asked for yet', async () => {
  const problem = { stage: 'recommend', token: 't2', message: '这次没能写完推荐。已经查到的资料都保留了。', label: '重试' };
  const half = toJob({ id: 'p1', status: 'failed', error: problem.message, state: { ...planState, language: 'zh', retry: problem } });
  serve([], { p1: half });
  const retry = jest.spyOn(plansApi, 'retry').mockResolvedValue({ job_id: 'p1', conversation_id: 'c1' });
  jest.spyOn(plansApi, 'job').mockImplementation(async () => toJob({ id: 'p1', status: 'running', state: planState }));
  await show();
  expect(screen.getByText(problem.message)).toBeTruthy();
  expect(screen.getByText(`plan: ${why.join(' ')}`)).toBeTruthy();
  expect(translate).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('重试'));
  await wait(200);
  expect(retry).toHaveBeenCalledWith('p1', 't2');
});

// The fault: a plan with sentences the server could not translate read as finished. Now the server's notice shows over
// it; its Retry sends the token once and then only asks; the sentences translated already never go back to English.
it('a plan with a part of its translation missing shows the notice; Retry sends the token once and keeps what is translated', async () => {
  const problem = { stage: 'translate', token: 't9', message: '这次没能译完方案。你仍然可以查看原文。', label: '重试' };
  serve([], { p1: toJob({ id: 'p1', status: 'done', state: { ...planState, language: 'zh' } }) });
  translate.mockResolvedValue({ texts: { [why[0]]: '清晨钓进水口。' }, retry: problem });
  await show();
  expect(screen.getByText(problem.message)).toBeTruthy();
  expect(screen.getByText(`plan: 清晨钓进水口。 ${why[1]}`)).toBeTruthy();
  await wait(9000);
  expect(translate.mock.calls.every((call) => call[2] === undefined)).toBe(true); // an open page never retries by itself

  const before = translate.mock.calls.length;
  translate
    .mockResolvedValueOnce({ texts: null }) // the tap: the server starts on the rest
    .mockResolvedValueOnce({ texts: null }) // 4 s later: still at it
    .mockResolvedValue({ texts: { [why[0]]: '清晨钓进水口。', [why[1]]: '小亮片好用。' } });
  await fireEvent.press(screen.getByText('重试'));
  await wait(4500);
  expect(screen.getByText(`plan: 清晨钓进水口。 ${why[1]}`)).toBeTruthy(); // still in Chinese while the rest is written
  await wait(4500);
  expect(screen.getByText('plan: 清晨钓进水口。 小亮片好用。')).toBeTruthy();
  expect(screen.queryByText(problem.message)).toBeNull();
  const tokens = translate.mock.calls.slice(before).map((call) => call[2]);
  expect(tokens).toEqual(['t9', undefined, undefined]);
});

it('a retry of the translation that fails again shows the notice with the new token', async () => {
  const problem = { stage: 'translate', token: 't9', message: '这次没能译完方案。你仍然可以查看原文。', label: '重试' };
  serve([], { p1: toJob({ id: 'p1', status: 'done', state: { ...planState, language: 'zh' } }) });
  translate.mockResolvedValue({ texts: { [why[0]]: '清晨钓进水口。' }, retry: problem });
  await show();
  translate.mockResolvedValue({ texts: { [why[0]]: '清晨钓进水口。' }, retry: { ...problem, token: 't10' } });
  await fireEvent.press(screen.getByText('重试'));
  await wait(200);
  await fireEvent.press(screen.getByText('重试'));
  await wait(200);
  expect(translate.mock.calls.map((call) => call[2]).filter(Boolean)).toEqual(['t9', 't10']);
  expect(screen.getByText(problem.message)).toBeTruthy();
});

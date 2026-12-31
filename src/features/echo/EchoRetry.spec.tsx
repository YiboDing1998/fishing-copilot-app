import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import '@/i18n';
import { echoApi } from '@/services/api/echo';
import { plansApi, toJob } from '@/services/api/plans';
import { ThemeProvider } from '@/theme';
import { EchoScreen } from './EchoScreen';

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
jest.mock('react-native-svg', () => ({ __esModule: true, default: () => null, Path: () => null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useLocalSearchParams: () => ({}),
  useFocusEffect: (run: () => void) => jest.requireActual('react').useEffect(run, [run]),
}));
jest.mock('@/components/ui/tab-bar-space', () => ({ useTabBarSpace: () => 0 }));
jest.mock('@/components/app/show-error', () => ({ showError: jest.fn(), needsAccount: () => false }));
jest.mock('@/services/api/watches', () => ({ watchesApi: { today: async () => ({ watches: [], notices: [], statewide: null, rules: [] }) } }));
jest.mock('@/services/api/echo-pictures', () => ({ echoPicturesApi: { sent: async () => ({}) } }));
jest.mock('@/storage', () => ({ prefs: { get: () => true } }));
jest.mock('./Composer', () => ({ Composer: () => null, useComposer: () => ({ clear: jest.fn(), put: jest.fn() }) }));
jest.mock('./HeroArt', () => ({ HeroArt: () => null }));
jest.mock('./EchoAvatar', () => ({ EchoAvatar: () => null }));
jest.mock('./useOpeningQuestions', () => ({ useOpeningQuestions: () => undefined }));
jest.mock('./RemindersIntro', () => ({ INTRO_SEEN: 'seen', RemindersIntro: () => null, sendLocation: async () => undefined }));
jest.mock('./EchoCards', () => ({
  EchoSaid: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  DigestView: () => null,
  EcButton: () => null,
  EchoCard: () => null,
  PendingCard: () => null,
  ReminderCard: () => null,
  TripChoices: () => null,
}));
jest.mock('../plan/Markdown', () => ({ openLink: jest.fn() }));
jest.mock('../plan/components/JobViews', () => {
  const { createContext } = jest.requireActual('react');
  const { Text } = jest.requireActual('react-native');
  return {
    InEcho: createContext(false),
    ProgressView: () => <Text>progress</Text>,
    UserBubble: ({ text }: { text: string }) => <Text>{`me: ${text}`}</Text>,
    AnswerView: () => null,
    ClarifyCard: () => null,
    DoneAction: ({ text }: { text: string }) => <Text>{`done: ${text}`}</Text>,
  };
});

const problem = { stage: 'chat', token: 't1', message: '这次没能写完回答。', label: '重试' };
const asked = { role: 'user', content: '取消关注 Fish Lake，再说说这周钓什么', job_id: 'j1', created: 10 };
const serve = (messages: object[], job: object) =>
  jest.spyOn(plansApi, 'get').mockResolvedValue({ conversation: { id: 'echo', title: 'Echo', messages }, jobs: { j1: toJob(job) } } as never);
const wait = async (ms: number) => {
  for (let t = 0; t < ms; t += 100) await act(async () => void (await jest.advanceTimersByTimeAsync(100)));
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  jest
    .spyOn(echoApi, 'state')
    .mockResolvedValue({ name: 'Echo', conversation_id: 'echo', tracking: [], next_briefing: '', pending: [], permissions: {} } as never);
  jest.spyOn(echoApi, 'reminders').mockResolvedValue([]);
  jest.spyOn(echoApi, 'reminderPrefs').mockResolvedValue({ onboarded: true, location: { at: Date.now() / 1000 } } as never);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

// The fault (owner 12/31): Echo's answer failed and the page showed "Research failed" with nothing to do but type the
// question again; Echo had already stopped following the spot, and nothing said so. The server (V1.4) now sends a Retry
// for the same answer and what was done before it failed; the web page shows both.
it('a failed answer in Echo shows what Echo had done and Retry; the tap writes that same answer again', async () => {
  const failed = { id: 'j1', status: 'failed', error: problem.message, state: { retry: problem, echo: { done: [{ text: '已取消关注 Fish Lake' }] } } };
  serve([asked, { role: 'assistant', content: problem.message, job_id: 'j1', created: 11 }], failed);
  const retry = jest.spyOn(plansApi, 'retry').mockImplementation(async () => {
    serve([asked], { id: 'j1', status: 'queued', state: {} }); // the server takes the failed answer out and runs the job again
    return { job_id: 'j1', conversation_id: 'echo' };
  });
  const polled = jest.spyOn(plansApi, 'job').mockImplementation(async () => toJob({ id: 'j1', status: 'running', state: { mode: 'chat' } }));
  const start = jest.spyOn(plansApi, 'start');
  await render(<EchoScreen />, { wrapper: ThemeProvider });
  await wait(300);
  expect(screen.getByText('这次没能写完回答。')).toBeTruthy();
  expect(screen.getByText('done: 已取消关注 Fish Lake')).toBeTruthy();
  expect(screen.queryByText(/Research failed|研究失败/)).toBeNull();
  await wait(3000);
  expect(retry).not.toHaveBeenCalled(); // an open page never retries by itself

  await fireEvent.press(screen.getByText('重试'));
  await wait(300);
  expect(retry).toHaveBeenCalledTimes(1);
  expect(retry).toHaveBeenCalledWith('j1', 't1');
  expect(polled).toHaveBeenCalledWith('j1');
  expect(screen.getByText('progress')).toBeTruthy();
  expect(screen.queryByText('这次没能写完回答。')).toBeNull();
  expect(start).not.toHaveBeenCalled(); // the question is not sent again: no second answer, no second unfollow
});

it('a failed answer from before the server had retries reads as it always did', async () => {
  serve([asked, { role: 'assistant', content: '', job_id: 'j1', created: 11 }], { id: 'j1', status: 'failed', error: 'boom', state: {} });
  await render(<EchoScreen />, { wrapper: ThemeProvider });
  await wait(300);
  expect(screen.getByText('Research failed: boom')).toBeTruthy();
  expect(screen.queryByText('重试')).toBeNull();
});

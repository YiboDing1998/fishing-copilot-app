import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import '@/i18n';
import { showError } from '@/components/app/show-error';
import { ThemeProvider } from '@/theme';
import { RetryPanel } from './RetryPanel';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: () => null }));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@/services/push', () => ({}));
jest.mock('@/components/app/show-error', () => ({
  showError: jest.fn(),
  needsAccount: (err: { code?: string }) => err.code === 'signup_required',
}));

const problem = { stage: 'chat', token: 't1', message: '这次没能写完回答。', label: '重试' };
const show = (onRetry: () => Promise<void>, done?: { text: string; link?: string }[]) =>
  render(<RetryPanel problem={problem} done={done} onRetry={onRetry} />, { wrapper: ThemeProvider });

beforeEach(() => jest.clearAllMocks());

// The fault (owner 12/31): an answer that failed left the user with one line and nothing to tap; and when Echo had
// already stopped following a spot before the answer failed, nothing on the page said so.
it('shows the server’s message, what Echo had already done and the server’s button; showing it tries nothing', async () => {
  const onRetry = jest.fn(async () => undefined);
  await show(onRetry, [{ text: '已取消关注 Fish Lake', link: '#/c/9a8b7c' }, { text: '已记住：常用路亚' }]);
  expect(screen.getByText('这次没能写完回答。')).toBeTruthy();
  expect(screen.getByText('重试')).toBeTruthy();
  expect(screen.getByText('已记住：常用路亚')).toBeTruthy();
  expect(onRetry).not.toHaveBeenCalled();
  // What was done opens its plan, as under an answer that did not fail.
  await fireEvent.press(screen.getByText('已取消关注 Fish Lake'));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/spot/[id]', params: { id: '9a8b7c' } });
});

// The server refuses a second retry of the same step: two quick taps must not turn into "This step has changed".
it('one tap tries once, however often the button is tapped while the try is on its way', async () => {
  let finish = () => undefined as void;
  const onRetry = jest.fn(() => new Promise<void>((done) => (finish = done)));
  await show(onRetry);
  await fireEvent.press(screen.getByText('重试'));
  await fireEvent.press(screen.getByText('重试'));
  expect(onRetry).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button').props.accessibilityState).toMatchObject({ disabled: true, busy: true });
  await act(async () => finish());
  expect(screen.getByRole('button').props.accessibilityState).toMatchObject({ disabled: false });
});

it('a refusal shows the server’s words in place of the message and the button can be tapped again', async () => {
  const onRetry = jest.fn().mockRejectedValueOnce(new Error('这一步已更新，请刷新对话。')).mockResolvedValueOnce(undefined);
  await show(onRetry);
  await fireEvent.press(screen.getByText('重试'));
  expect(screen.getByText('这一步已更新，请刷新对话。')).toBeTruthy();
  expect(screen.queryByText('这次没能写完回答。')).toBeNull();
  await fireEvent.press(screen.getByText('重试'));
  expect(onRetry).toHaveBeenCalledTimes(2);
  expect(screen.getByText('这次没能写完回答。')).toBeTruthy();
});

it('a guest out of allowance gets the same sign-up dialog as for a new question', async () => {
  const refusal = Object.assign(new Error('Sign up to keep going'), { code: 'signup_required' });
  await show(jest.fn().mockRejectedValue(refusal));
  await fireEvent.press(screen.getByText('重试'));
  expect(showError).toHaveBeenCalledWith(refusal);
  expect(screen.getByText('这次没能写完回答。')).toBeTruthy();
});

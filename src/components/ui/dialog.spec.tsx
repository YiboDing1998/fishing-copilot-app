import { Alert, Platform } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@/theme';
import { dialog, DialogHost } from './dialog';

const buttons = [
  { text: 'Cancel', style: 'cancel' as const },
  { text: 'Delete', style: 'destructive' as const, onPress: jest.fn() },
];

afterEach(() => jest.restoreAllMocks());

// 12/28: Delete in the history drawer froze the iPhone app. The question hung on the screen under the drawer, where iOS
// does not show it.
it('asks with the system alert on iPhone, which shows over any screen', () => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  dialog('Delete this chat?', 'Hagg Lake', buttons);
  expect(alert).toHaveBeenCalledWith('Delete this chat?', 'Hagg Lake', buttons);
});

it('asks with the app\'s own dialog on the web, where the system alert does nothing', async () => {
  jest.replaceProperty(Platform, 'OS', 'web');
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  await render(
    <ThemeProvider>
      <DialogHost />
    </ThemeProvider>,
  );
  await act(async () => dialog('Delete this chat?', 'Hagg Lake', buttons));
  expect(alert).not.toHaveBeenCalled();
  expect(screen.getByText('Delete this chat?')).toBeTruthy();
});

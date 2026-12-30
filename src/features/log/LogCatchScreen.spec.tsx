import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import '@/i18n';
import { postsApi } from '@/services/api/posts';
import { ThemeProvider } from '@/theme';
import { LogCatchScreen } from './LogCatchScreen';

const mockParams: { current: Record<string, string> } = { current: {} };
jest.mock('react-native-keyboard-controller', () => ({ KeyboardAwareScrollView: jest.requireActual('react-native').ScrollView }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-router', () => ({ router: { replace: jest.fn(), back: jest.fn() }, useLocalSearchParams: () => mockParams.current }));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('expo-image-picker', () => ({}));
jest.mock('expo-location', () => ({}));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'draft-1' }));
jest.mock('@/services/query', () => ({ queryClient: { invalidateQueries: jest.fn() } }));
jest.mock('@/services/upload-file', () => ({ uploadFile: jest.fn() }));
jest.mock('@/services/api/geo', () => ({ placeOf: async () => ({}), watersNear: async () => [] }));
jest.mock('@/components/app/show-error', () => ({ showError: jest.fn(), needsAccount: () => false }));
jest.mock('@/components/app/voice-input', () => ({ useVoiceInput: () => ({}) }));
jest.mock('@/components/ui/nav-header', () => ({ NavHeader: () => null }));
jest.mock('./PinMap', () => ({ PinMap: () => null }));
jest.mock('./TimeField', () => ({ TimeField: () => null }));
jest.mock('./TellBox', () => ({ TellBox: () => null }));

const open = async (params: Record<string, string>) => {
  mockParams.current = params;
  const create = jest.spyOn(postsApi, 'create').mockResolvedValue({ id: 'p1' } as never);
  jest.spyOn(postsApi, 'conditions').mockResolvedValue({});
  await render(<LogCatchScreen />, { wrapper: ThemeProvider });
  return create;
};
const next = () => fireEvent.press(screen.getByText('Next'));

afterEach(() => jest.restoreAllMocks());

// The fault: the form only took a fish with its photo, so a day without one could not be logged from the app, and
// what it sent always said a fish was caught.
it('logs a day with no fish: no photo or fish asked for, and the log says nothing was caught', async () => {
  const create = await open({ conversation_id: 'c1', water: 'Green Lake', species: 'Rainbow Trout', date: '2026-12-27', state: 'Washington', skunk: '1' });
  for (let step = 0; step < 3; step++) await next();
  expect(screen.getByText('No Rainbow Trout')).toBeTruthy();
  await fireEvent.press(screen.getByText('Save'));
  await waitFor(() => expect(create).toHaveBeenCalled());
  expect(create.mock.calls[0][0]).toMatchObject({
    conversation_id: 'c1',
    skunk: true,
    photo_ids: [],
    species: 'Rainbow Trout',
    water: 'Green Lake',
    fished_on: '2026-12-27',
    caught_at: '',
    length_in: '',
  });
});

it('still asks for the photo of a fish that was caught, and the choice can be changed on the first step', async () => {
  const create = await open({ conversation_id: 'c1', species: 'Rainbow Trout', date: '2026-12-27' });
  await next();
  expect(screen.getByText('Take or choose a photo of the fish first')).toBeTruthy();
  await fireEvent.press(screen.getByText('No catch'));
  for (let step = 0; step < 3; step++) await next();
  await fireEvent.press(screen.getByText('Save'));
  await waitFor(() => expect(create).toHaveBeenCalled());
  expect(create.mock.calls[0][0]).toMatchObject({ skunk: true, fished_on: '2026-12-27' });
});

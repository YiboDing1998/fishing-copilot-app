import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { router } from 'expo-router';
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
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: async () => ({ granted: true }),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('expo-location', () => ({ requestForegroundPermissionsAsync: jest.fn() }));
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

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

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

const bound = {
  conversation_id: 'c1',
  plan_job_id: 'first',
  water: 'Cove Lake',
  species: 'Rainbow Trout',
  date: '2026-12-27',
  lat: '47.5',
  lon: '-122.5',
};

const old = { DateTimeOriginal: '2024:07:01 10:13:26', GPSLatitude: 33.8, GPSLongitude: -118.2 };
async function addPhoto(camera: boolean, exif?: object) {
  const pick = camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
  (pick as jest.Mock).mockResolvedValue({ canceled: false, assets: [{ uri: 'file://sample.jpg', exif }] });
  jest.spyOn(postsApi, 'uploadPhoto').mockResolvedValue({ id: 'photo', width: 1, height: 1, guess: {} });
  await fireEvent.press(camera ? screen.getByLabelText('Take a photo') : screen.getByText('Choose from album (photo or video)'));
  await screen.findByLabelText('Remove photo');
}

it.each([
  { camera: false, exif: old, skunk: false },
  { camera: true, exif: undefined, skunk: true },
  { camera: true, exif: old, skunk: false },
])('preserves the chosen trip when adding a photo $camera $skunk', async ({ camera, exif, skunk }) => {
  const create = await open({ ...bound, skunk: skunk ? '1' : '0' });
  await addPhoto(camera, exif);
  expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  for (let step = 0; step < 3; step++) await next();
  expect(create).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText(skunk ? 'Save' : 'Save catch'));
  expect(create.mock.calls[0][0]).toMatchObject({
    conversation_id: 'c1', plan_job_id: 'first', fished_on: bound.date, water: bound.water, lat: 47.5, lon: -122.5,
    skunk, photo_ids: ['photo'], meta: { time_from: 'plan', place_from: 'plan' },
  });
});

it('still uses album time and position in a fresh log without a trip', async () => {
  const create = await open({ species: 'Rainbow Trout' });
  await addPhoto(false, old);
  for (let step = 0; step < 3; step++) await next();
  await fireEvent.press(screen.getByText('Save catch'));
  expect(create.mock.calls[0][0]).toMatchObject({ fished_on: '2024-07-01', caught_at: '2024-07-01T10:13', lat: 33.8, lon: -118.2 });
});

it('keeps the same draft and exact trip when the save fails and is retried', async () => {
  const create = await open({ ...bound, skunk: '1' });
  create.mockRejectedValueOnce(new Error('connection lost'));
  for (let step = 0; step < 3; step++) await next();
  await fireEvent.press(screen.getByText('Save'));
  await screen.findByText('connection lost');
  expect(router.replace).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Save'));
  expect(create).toHaveBeenCalledTimes(2);
  expect(create.mock.calls[1][0]).toMatchObject({ client_id: 'draft-1', plan_job_id: 'first' });
  expect(create.mock.calls[0][0]).toEqual(create.mock.calls[1][0]);
  await waitFor(() => expect(router.replace).toHaveBeenCalledTimes(1));
});

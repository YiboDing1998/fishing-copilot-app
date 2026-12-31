import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { dialog } from '@/components/ui/dialog';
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
const mockTime: { current?: { value: string; onChange: (v: string) => void } } = {};
jest.mock('./TimeField', () => ({
  TimeField: (p: { value: string; onChange: (v: string) => void }) => {
    mockTime.current = p;
    return null;
  },
}));
jest.mock('@/components/ui/dialog', () => ({ dialog: jest.fn() }));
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

// The fault: the server lets the day and the water of a plan's log be corrected (it drops the plan when they no longer
// fit, and saves), but the form refused another day, locked the water, and read the saved answer as a failure.
const saved = {
  id: 'p1',
  conversation_id: 'c1',
  plan_job_id: 'j1',
  fished_on: '2027-01-02',
  caught_at: '2027-01-02T14:00',
  water: 'Tolt River',
  state: 'WA',
  county: '',
  species: 'Trout',
  count: 1,
  photos: [{ id: 'f1', width: 1, height: 1 }],
  visibility: 'private',
  note: '',
};
const MAY = /may no longer belong to its plan/;
const edit = async (answer: object) => {
  jest.spyOn(postsApi, 'get').mockResolvedValue(saved as never);
  const update = jest.spyOn(postsApi, 'update').mockResolvedValue(answer as never);
  await open({ edit: 'p1' });
  await screen.findByText('Next');
  await waitFor(() => expect(postsApi.get).toHaveBeenCalled());
  await next();
  return update;
};
const saveEdit = async () => {
  for (let step = 1; step < 3; step++) await next();
  await fireEvent.press(screen.getByText('Save changes'));
};

it('lets the day and the water of a log of a plan be corrected, and says when the plan no longer fits', async () => {
  const update = await edit({ ...saved, fished_on: '2027-01-04', water: 'Raging River', plan_job_id: '', conversation_id: '' });
  const water = await screen.findByDisplayValue('Tolt River');
  expect(water.props.editable).toBe(true);
  expect(screen.queryByText(MAY)).toBeNull();
  await act(async () => mockTime.current!.onChange('2027-01-04T09:30'));
  expect(mockTime.current!.value).toBe('2027-01-04T09:30');
  expect(screen.getAllByText(MAY)).toHaveLength(1);
  await fireEvent.changeText(water, 'Raging River');
  expect(screen.getAllByText(MAY)).toHaveLength(2);
  await saveEdit();
  await waitFor(() => expect(update).toHaveBeenCalled());
  expect(update.mock.calls[0][1]).toMatchObject({
    conversation_id: 'c1',
    plan_job_id: 'j1',
    fished_on: '2027-01-04',
    caught_at: '2027-01-04T09:30',
    water: 'Raging River',
  });
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith({ pathname: '/post/[id]', params: { id: 'p1' } }));
  expect(dialog).toHaveBeenCalledWith('Saved', expect.stringContaining('no longer belongs to its plan'));
});

it('says nothing about the plan when the corrected log still belongs to it', async () => {
  const update = await edit({ ...saved, caught_at: '2027-01-02T16:10' });
  await act(async () => mockTime.current!.onChange('2027-01-02T16:10'));
  expect(screen.queryByText(MAY)).toBeNull();
  await saveEdit();
  await waitFor(() => expect(update).toHaveBeenCalled());
  await waitFor(() => expect(router.replace).toHaveBeenCalled());
  expect(dialog).not.toHaveBeenCalled();
});

it('keeps the water of a new log from a plan as the plan gave it', async () => {
  await open({ conversation_id: 'c1', plan_job_id: 'j1', water: 'Tolt River', species: 'Trout', date: '2027-01-02', skunk: '1' });
  await next();
  expect((await screen.findByDisplayValue('Tolt River')).props.editable).toBe(false);
});

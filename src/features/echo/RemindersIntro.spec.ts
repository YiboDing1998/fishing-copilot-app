import * as Location from 'expo-location';
import { echoApi } from '@/services/api/echo';
import { prefs } from '@/storage';
import { LOCATION_OFF, chooseLocation, sendLocation } from './RemindersIntro';

jest.mock('expo-location', () => ({
  Accuracy: { Low: 2 },
  getForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
  getCurrentPositionAsync: jest.fn(() => Promise.resolve({ coords: { latitude: 47.61, longitude: -122.33 } })),
}));
jest.mock('@/services/api/echo', () => ({ echoApi: { setReminderPrefs: jest.fn(() => Promise.resolve()) } }));

beforeEach(() => {
  jest.clearAllMocks();
  prefs.remove(LOCATION_OFF);
});

describe('the rough location for reminders', () => {
  it('is sent when the phone allows location', async () => {
    await sendLocation();
    expect(echoApi.setReminderPrefs).toHaveBeenCalledWith({ location: { latitude: 47.61, longitude: -122.33 } });
  });

  it('is never read or sent once it is turned off in Settings > Privacy, even with the phone permission on', async () => {
    prefs.set(LOCATION_OFF, '1');
    await sendLocation();
    expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
    expect(echoApi.setReminderPrefs).not.toHaveBeenCalled();
  });

  it('is not sent after "Not now" on the first-run guide, even once the map or Nearby has the phone permission', async () => {
    await chooseLocation(false);
    await sendLocation();
    expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
    // The one call is "Not now" itself: what the account sent before (another phone, a reinstall) is forgotten too.
    expect(jest.mocked(echoApi.setReminderPrefs).mock.calls).toEqual([[{ forget_location: true }]]);
  });

  it('is sent again after "Allow location" on the guide', async () => {
    await chooseLocation(false);
    await chooseLocation(true);
    await sendLocation();
    expect(echoApi.setReminderPrefs).toHaveBeenLastCalledWith({ location: { latitude: 47.61, longitude: -122.33 } });
  });

  it('is not sent when it is turned off while the phone is still being found', async () => {
    jest.mocked(Location.getCurrentPositionAsync).mockImplementationOnce(() => {
      prefs.set(LOCATION_OFF, '1');
      return Promise.resolve({ coords: { latitude: 47.61, longitude: -122.33 } } as Location.LocationObject);
    });
    await sendLocation();
    expect(echoApi.setReminderPrefs).not.toHaveBeenCalled();
  });

  it('is forgotten again when it is turned off while it is on its way to the server', async () => {
    jest.mocked(echoApi.setReminderPrefs).mockImplementationOnce(() => {
      prefs.set(LOCATION_OFF, '1');
      return Promise.resolve({} as Awaited<ReturnType<typeof echoApi.setReminderPrefs>>);
    });
    await sendLocation();
    expect(echoApi.setReminderPrefs).toHaveBeenLastCalledWith({ forget_location: true });
  });
});

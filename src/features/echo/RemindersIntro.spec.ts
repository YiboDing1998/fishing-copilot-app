import * as Location from 'expo-location';
import { echoApi } from '@/services/api/echo';
import { prefs } from '@/storage';
import { LOCATION_OFF, sendLocation } from './RemindersIntro';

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
});

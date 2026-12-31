import { ImageManipulator } from 'expo-image-manipulator';
import { profilePhoto } from './profile-photo';

const mockSave = jest.fn((_options: unknown) => Promise.resolve({ uri: 'file:///cache/redrawn.jpg', width: 0, height: 0 }));
const mockContext = { resize: jest.fn(), renderAsync: jest.fn(() => Promise.resolve({ saveAsync: mockSave })) };
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: { manipulate: jest.fn(() => mockContext) },
}));

beforeEach(() => jest.clearAllMocks());

describe('my picture and cover as they leave the phone', () => {
  it("are a redrawn JPEG, never the photo file with where it was taken inside", async () => {
    const original = { uri: 'file:///photos/IMG_1234.heic', width: 4032, height: 3024 };
    const sent = await profilePhoto(original, 'cover');
    expect(ImageManipulator.manipulate).toHaveBeenCalledWith(original.uri);
    expect(mockSave).toHaveBeenCalledWith({ format: 'jpeg', compress: 0.85 });
    expect(sent).toEqual({ uri: 'file:///cache/redrawn.jpg', name: 'cover.jpg', type: 'image/jpeg' });
  });

  it('are made smaller first, so a panorama stays under what the server takes', async () => {
    await profilePhoto({ uri: 'file:///photos/pano.heic', width: 16000, height: 4000 }, 'cover');
    expect(mockContext.resize).toHaveBeenCalledWith({ width: 2000 });
  });

  it('are not blown up when the photo is already small', async () => {
    await profilePhoto({ uri: 'file:///photos/small.jpg', width: 600, height: 400 }, 'avatar');
    expect(mockContext.resize).not.toHaveBeenCalled();
  });
});

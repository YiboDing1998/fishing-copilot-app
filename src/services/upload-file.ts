import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { ImagePickerAsset } from 'expo-image-picker';
import type { PickedFile } from '@/services/api/posts';

const MAX_SIDE = 1600;

/**
 * A picked photo or video as an upload. A photo is sent as a JPEG of at most 1600 px, as the web app does
 * (catches.js shrink()): a phone's full-size photo is often over the server's 8 MB request limit, and the server
 * dropped the upload with "Could not reach the server" (12/14, Log a catch from the album). The time and place were
 * read from the picker's EXIF before this, so dropping them from the file loses nothing.
 */
export async function uploadFile(a: ImagePickerAsset): Promise<PickedFile> {
  if (a.type === 'video') return { uri: a.uri, name: a.fileName ?? 'video.mov', type: a.mimeType ?? 'video/quicktime' };
  const ctx = ImageManipulator.manipulate(a.uri);
  if (Math.max(a.width, a.height) > MAX_SIDE) ctx.resize(a.width >= a.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  const shrunk = await (await ctx.renderAsync()).saveAsync({ compress: 0.85, format: SaveFormat.JPEG });
  return { uri: shrunk.uri, name: 'photo.jpg', type: 'image/jpeg' };
}

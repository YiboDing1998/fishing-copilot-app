import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { ImagePickerAsset } from 'expo-image-picker';

const MAX_SIDE = 1600;

/** A photo as a JPEG of at most 1600 px, as the web app sends (catches.js shrink()): a phone's full-size photo can be
 *  over the server's 8 MB request limit. The time and place were read from the picker's EXIF before this. */
export async function shrunkUri(a: ImagePickerAsset): Promise<string> {
  const ctx = ImageManipulator.manipulate(a.uri);
  if (Math.max(a.width, a.height) > MAX_SIDE) ctx.resize(a.width >= a.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  return (await (await ctx.renderAsync()).saveAsync({ compress: 0.85, format: SaveFormat.JPEG })).uri;
}

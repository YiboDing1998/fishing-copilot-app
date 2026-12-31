import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { PickedFile } from '@/services/api/posts';

// The longest side that is sent: the cover fills a phone screen, the picture is drawn round and small.
const LONGEST = { avatar: 800, cover: 2000 };

/**
 * A picked photo as my picture or my cover: drawn again as a JPEG no larger than it is shown. The photo file itself is
 * never sent. A phone's original says where and when it was taken (and on an iPhone is a HEIC file of several MB);
 * the picture and the cover are public, so only the pixels leave the phone.
 */
export async function profilePhoto(
  photo: { uri: string; width: number; height: number },
  kind: 'avatar' | 'cover',
): Promise<PickedFile> {
  const scale = Math.min(1, LONGEST[kind] / Math.max(photo.width, photo.height, 1));
  const context = ImageManipulator.manipulate(photo.uri);
  if (scale < 1) context.resize({ width: Math.round(photo.width * scale) });
  const drawn = await (await context.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
  return { uri: drawn.uri, name: `${kind}.jpg`, type: 'image/jpeg' };
}

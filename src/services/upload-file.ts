import { File } from 'expo-file-system';
import type { ImagePickerAsset } from 'expo-image-picker';
import { shrunkUri } from './upload-file-shrink';

/**
 * A picked photo (shrunk) or video as a file to upload. Expo's fetch sends only real files in a form, not React
 * Native's { uri, name, type } (12/14: "Unsupported FormDataPart implementation"), so the phone's file is an
 * expo-file-system File; it is read into memory to be sent (a long video is the largest, under the server's limit).
 */
export async function uploadFile(a: ImagePickerAsset): Promise<Blob> {
  return new File(a.type === 'video' ? a.uri : await shrunkUri(a)) as unknown as Blob;
}

/** A file the app made on the phone (a recording), ready to upload. */
export async function localFile(uri: string, _name: string): Promise<Blob> {
  return new File(uri) as unknown as Blob;
}

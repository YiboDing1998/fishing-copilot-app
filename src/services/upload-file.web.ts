import type { ImagePickerAsset } from 'expo-image-picker';
import { shrunkUri } from './upload-file-shrink';

/** The web preview: the picked file's bytes as a browser File (FormData needs a real one). */
export async function uploadFile(a: ImagePickerAsset): Promise<Blob> {
  const video = a.type === 'video';
  const blob = await (await fetch(video ? a.uri : await shrunkUri(a))).blob();
  return new File([blob], video ? (a.fileName ?? 'video.mp4') : 'photo.jpg', { type: video ? blob.type : 'image/jpeg' });
}

export async function localFile(uri: string, name: string): Promise<Blob> {
  return new File([await (await fetch(uri)).blob()], name);
}

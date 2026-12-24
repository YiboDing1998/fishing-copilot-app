import { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { echoPicturesApi, MAX_PICTURES } from '@/services/api/echo-pictures';
import { uploadFile } from '@/services/upload-file';

/** A picture waiting in the composer. id: it is on the server; error: the upload failed (tap to try again). */
export type Picture = { uri: string; asset: ImagePicker.ImagePickerAsset; id?: string; error?: string };

/** The pictures the next message to Echo carries: picked or taken, uploaded at once, in the order they were added. */
export function usePictures(onProblem: (message: string | null) => void) {
  const [pictures, setPictures] = useState<Picture[]>([]);
  const change = (uri: string, now: Partial<Picture>) => setPictures((all) => all.map((p) => (p.uri === uri ? { ...p, ...now } : p)));

  const upload = async ({ uri, asset }: Picture) => {
    change(uri, { error: undefined });
    onProblem(null);
    try {
      change(uri, { id: await echoPicturesApi.upload(await uploadFile(asset)) });
    } catch (err) {
      change(uri, { error: (err as Error).message });
      onProblem((err as Error).message);
    }
  };

  const add = async (fromCamera: boolean) => {
    const room = MAX_PICTURES - pictures.length;
    if (room < 1) return onProblem('echo.picturesFull');
    if (fromCamera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return onProblem('log.noCamera');
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.85 };
    const r = fromCamera
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync({ ...options, allowsMultipleSelection: true, selectionLimit: room, orderedSelection: true });
    if (r.canceled) return;
    const fresh = r.assets
      .filter((a) => !pictures.some((p) => p.uri === a.uri))
      .slice(0, room)
      .map((asset) => ({ uri: asset.uri, asset }));
    setPictures((all) => [...all, ...fresh]);
    await Promise.all(fresh.map(upload));
  };

  return {
    pictures,
    setPictures,
    add,
    upload,
    // One that is never sent is dropped by the server after a day.
    remove: (uri: string) => setPictures((all) => all.filter((p) => p.uri !== uri)),
  };
}

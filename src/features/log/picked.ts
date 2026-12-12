import type { ImagePickerAsset } from 'expo-image-picker';
import type { PickedFile } from '@/services/api/posts';

const pad = (n: number) => String(n).padStart(2, '0');

/** Now as the local "YYYY-MM-DDTHH:MM" the server takes for the time of a catch. */
export function localNow(d = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

type Exif = Record<string, unknown>;

/** The camera's time of a photo, from EXIF "2026:12:10 07:40:12", as "2026-12-10T07:40"; '' when there is none. */
export function exifTime(exif: Exif | null | undefined): string {
  const raw = String(exif?.DateTimeOriginal ?? exif?.DateTimeDigitized ?? exif?.DateTime ?? '');
  const m = raw.match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}` : '';
}

/** The photo's GPS point, with the south and west references applied; null when the photo has none. */
export function exifPoint(exif: Exif | null | undefined): { lat: number; lon: number } | null {
  // iOS puts GPS under {GPS}; Android flattens it into the top level.
  const gps = (exif?.['{GPS}'] as Exif | undefined) ?? exif ?? {};
  const lat = Number(gps.Latitude ?? gps.GPSLatitude);
  const lon = Number(gps.Longitude ?? gps.GPSLongitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) return null;
  const south = String(gps.LatitudeRef ?? gps.GPSLatitudeRef ?? 'N').toUpperCase() === 'S';
  const west = String(gps.LongitudeRef ?? gps.GPSLongitudeRef ?? 'E').toUpperCase() === 'W';
  return { lat: south ? -Math.abs(lat) : lat, lon: west ? -Math.abs(lon) : lon };
}

/** A picked photo or video as an upload. */
export function asUpload(a: ImagePickerAsset): PickedFile {
  const video = a.type === 'video';
  return { uri: a.uri, name: a.fileName ?? (video ? 'video.mov' : 'fish.jpg'), type: a.mimeType ?? (video ? 'video/quicktime' : 'image/jpeg') };
}

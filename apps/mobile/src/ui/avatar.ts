/**
 * 头像 (2026-12-03, the user: 要能上传自己的头像): a photo from the album or the camera, cut to the
 * middle square and made small (240 × 240 JPEG, a few dozen KB) so it keeps on the device and goes up
 * with the account without weighing anything down.
 */
export const AVATAR_SIZE = 240;

function load(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('unreadable'));
    };
    img.src = url;
  });
}

/** The photo as a small square JPEG data URL. Throws when the file is not a picture this device can read. */
export async function shrinkPhoto(file: Blob, size = AVATAR_SIZE): Promise<string> {
  if (file.type && !file.type.startsWith('image/')) throw new Error('unreadable');
  const img = await load(file);
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) throw new Error('unreadable');
  const side = Math.min(w, h);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('unreadable');
  ctx.imageSmoothingQuality = 'high';
  // A white ground first, so a transparent PNG does not turn black as a JPEG.
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', 0.86);
}

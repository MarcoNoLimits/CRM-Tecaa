/** The database refuses a photo longer than this. */
const MAX_CHARACTERS = 100_000;

const ATTEMPTS: Array<[side: number, quality: number]> = [
  [640, 0.8],
  [480, 0.75],
  [360, 0.7],
  [240, 0.6],
];

/** The best version that fits. */
export function firstThatFits(encode: (side: number, quality: number) => string): string {
  for (const [side, quality] of ATTEMPTS) {
    const photo = encode(side, quality);
    if (photo.startsWith('data:image/') && photo.length < MAX_CHARACTERS) return photo;
  }
  throw new Error("This picture can't be used. Try another one.");
}

/** Width and height that fit in a square of `side`, never enlarged. */
export function fitWithin(width: number, height: number, side: number) {
  const scale = Math.min(1, side / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Turns any picture the browser can read into a small JPEG kept as text (a data URL). */
export async function productPhoto(file: Blob): Promise<string> {
  const picture = await createImageBitmap(file).catch(() => {
    throw new Error("This picture can't be used. Try another one.");
  });
  try {
    return firstThatFits((side, quality) => {
      const canvas = document.createElement('canvas');
      Object.assign(canvas, fitWithin(picture.width, picture.height, side));
      const context = canvas.getContext('2d')!;
      // JPEG has no transparency: without this, it turns black.
      context.fillStyle = 'white';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(picture, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', quality);
    });
  } finally {
    picture.close();
  }
}

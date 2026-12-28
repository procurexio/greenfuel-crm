// Phones write the place, time and device into photos. Keep the picture and drop the rest.
// Returns null unless the bytes are a complete JPEG.
export function cleanJpeg(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null;
  if (bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) return null;
  const keep = [bytes.subarray(0, 2)];
  let at = 2,
    frame = false;
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    if (marker === 0xff) {
      at++;
      continue;
    }
    // Image data runs from here to the end.
    if (marker === 0xda) {
      if (!frame) return null;
      keep.push(bytes.subarray(at));
      const clean = new Uint8Array(keep.reduce((n, k) => n + k.length, 0));
      keep.reduce((n, k) => (clean.set(k, n), n + k.length), 0);
      return clean;
    }
    const length = (bytes[at + 2] << 8) | bytes[at + 3];
    const end = at + 2 + length;
    if (length < 2 || end > bytes.length) return null;
    if (marker >= 0xc0 && marker <= 0xc2) frame = true;
    // E0 is the format header and EE the colour transform. Every other E- block and FE is metadata.
    const metadata =
      (marker > 0xe0 && marker <= 0xef && marker !== 0xee) || marker === 0xfe;
    if (!metadata) keep.push(bytes.subarray(at, end));
    at = end;
  }
  return null;
}

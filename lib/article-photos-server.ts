import "server-only";
import sharp from "sharp";
import { ARTICLE_PHOTO_SMALL_WIDTH, ARTICLE_PHOTO_WIDTH } from "@/lib/article-photos";

export type ProcessedPhoto = { data: Uint8Array<ArrayBuffer>; dataSmall: Uint8Array<ArrayBuffer>; width: number; height: number };

const FORMATS = new Set(["jpeg", "png", "webp"]);

/** The image's real format from its first bytes, whatever its name or type says. */
export function sniffFormat(b: Uint8Array): "jpeg" | "png" | "webp" | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
}

const toBytes = (buf: Buffer) => new Uint8Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)) as Uint8Array<ArrayBuffer>;

/**
 * Re-encodes an uploaded photo as JPEG: turned the right way up, at most 1600 px wide (and an 800 px copy),
 * with all metadata (EXIF, GPS, camera) left out. Returns an error message if the bytes are not a usable photo.
 */
export async function processArticlePhoto(bytes: Uint8Array, label: string): Promise<ProcessedPhoto | string> {
  const bad = `${label} is not a JPG, PNG or WebP photo.`;
  if (!sniffFormat(bytes)) return bad;
  try {
    const input = () => sharp(bytes, { limitInputPixels: 60_000_000 });
    const meta = await input().metadata();
    if (!meta.format || !FORMATS.has(meta.format)) return bad;

    // sharp writes no metadata unless asked to, so EXIF and GPS are dropped here.
    const encode = (width: number) =>
      input()
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .flatten({ background: "#fcfbf0" })
        .jpeg({ quality: 80, mozjpeg: true })
        .toBuffer({ resolveWithObject: true });

    const large = await encode(ARTICLE_PHOTO_WIDTH);
    const small = await encode(ARTICLE_PHOTO_SMALL_WIDTH);
    return { data: toBytes(large.data), dataSmall: toBytes(small.data), width: large.info.width, height: large.info.height };
  } catch {
    return bad;
  }
}

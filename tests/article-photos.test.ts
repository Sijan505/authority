import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  ARTICLE_PHOTO_MAX,
  ARTICLE_PHOTO_MAX_BYTES,
  checkPhotoFile,
  coverIndex,
  parsePhotoMeta,
} from "@/lib/article-photos";
import { processArticlePhoto, sniffFormat } from "@/lib/article-photos-server";

const photo = (w: number, h: number, format: "jpeg" | "png" | "webp", alpha = false) =>
  sharp({ create: { width: w, height: h, channels: alpha ? 4 : 3, background: { r: 176, g: 122, b: 20, alpha: alpha ? 0.5 : 1 } } })
    .toFormat(format)
    .toBuffer();

describe("checking a picked file", () => {
  it("accepts JPG, PNG and WebP up to 5 MB", () => {
    expect(checkPhotoFile({ name: "a.jpg", type: "image/jpeg", size: 1000 })).toBeNull();
    expect(checkPhotoFile({ name: "b.JPEG", type: "image/jpeg", size: 1000 })).toBeNull();
    expect(checkPhotoFile({ name: "c.png", type: "image/png", size: 1000 })).toBeNull();
    expect(checkPhotoFile({ name: "d.webp", type: "image/webp", size: ARTICLE_PHOTO_MAX_BYTES })).toBeNull();
  });
  it("refuses other types, even when only the name or only the type is wrong", () => {
    expect(checkPhotoFile({ name: "e.gif", type: "image/gif", size: 1000 })).toMatch(/not a JPG, PNG or WebP/);
    expect(checkPhotoFile({ name: "f.pdf", type: "image/jpeg", size: 1000 })).toMatch(/not a JPG/);
    expect(checkPhotoFile({ name: "g.jpg", type: "application/pdf", size: 1000 })).toMatch(/not a JPG/);
    expect(checkPhotoFile({ name: "jpg", type: "image/jpeg", size: 1000 })).toMatch(/not a JPG/);
  });
  it("refuses a file over 5 MB", () => {
    expect(checkPhotoFile({ name: "big.jpg", type: "image/jpeg", size: ARTICLE_PHOTO_MAX_BYTES + 1 })).toBe(
      '"big.jpg" is larger than 5 MB.',
    );
  });
});

describe("the photo list sent with the form", () => {
  it("reads ids, uploads, captions, alt text and the cover", () => {
    const list = parsePhotoMeta(
      JSON.stringify([
        { id: "abc", caption: " Kitchen ", alt: "A bakery counter", cover: false },
        { upload: "photo-1", caption: "", alt: "Bread", cover: true },
      ]),
    );
    expect(list).toEqual([
      { id: "abc", upload: undefined, caption: "Kitchen", alt: "A bakery counter", cover: false },
      { id: undefined, upload: "photo-1", caption: "", alt: "Bread", cover: true },
    ]);
    expect(coverIndex(list as { cover: boolean }[])).toBe(1);
  });
  it("needs alt text on every photo", () => {
    expect(parsePhotoMeta(JSON.stringify([{ upload: "photo-0", alt: "  " }]))).toMatch(/Photo 1 needs alt text/);
  });
  it("allows at most 8 photos", () => {
    const nine = Array.from({ length: ARTICLE_PHOTO_MAX + 1 }, (_, i) => ({ upload: `photo-${i}`, alt: "x" }));
    expect(parsePhotoMeta(JSON.stringify(nine))).toMatch(/at most 8/);
  });
  it("refuses field names that aren't photo fields, and unreadable lists", () => {
    expect(parsePhotoMeta(JSON.stringify([{ upload: "title", alt: "x" }]))).toMatch(/no file/);
    expect(parsePhotoMeta("{not json")).toMatch(/could not be read/);
    expect(parsePhotoMeta(null)).toEqual([]);
  });
  it("makes the first photo the cover when none is chosen", () => {
    expect(coverIndex([{ cover: false }, { cover: false }])).toBe(0);
  });
});

describe("saving a photo on the server", () => {
  it("resizes to at most 1600 px wide, makes an 800 px copy, and drops EXIF", async () => {
    const withExif = await sharp(await photo(3000, 2000, "jpeg"))
      .withExif({ IFD0: { Make: "TestCam", Copyright: "someone" } })
      .jpeg()
      .toBuffer();
    expect((await sharp(withExif).metadata()).exif).toBeDefined();

    const out = await processArticlePhoto(withExif, "Photo 1");
    if (typeof out === "string") throw new Error(out);
    expect([out.width, out.height]).toEqual([1600, 1067]);
    const large = await sharp(out.data).metadata();
    const small = await sharp(out.dataSmall).metadata();
    expect(large.format).toBe("jpeg");
    expect(large.exif).toBeUndefined();
    expect(small.width).toBe(800);
  });

  it("turns a sideways phone photo the right way up", async () => {
    const sideways = await sharp(await photo(400, 300, "jpeg")).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    const out = await processArticlePhoto(sideways, "Photo 1");
    if (typeof out === "string") throw new Error(out);
    expect([out.width, out.height]).toEqual([300, 400]);
  });

  it("does not enlarge small photos, and gives transparent PNGs a cream background", async () => {
    const out = await processArticlePhoto(await photo(640, 480, "png", true), "Photo 2");
    if (typeof out === "string") throw new Error(out);
    expect(out.width).toBe(640);
    const { data } = await sharp(out.data).raw().toBuffer({ resolveWithObject: true });
    expect(data[0]).toBeGreaterThan(200); // cream mixed in, not black
  });

  it("refuses files that are not really photos, whatever they are called", async () => {
    const gif = await sharp({ create: { width: 10, height: 10, channels: 3, background: "#000" } }).gif().toBuffer();
    expect(sniffFormat(gif)).toBeNull();
    expect(await processArticlePhoto(gif, "Photo 4")).toBe("Photo 4 is not a JPG, PNG or WebP photo.");
    const text = new TextEncoder().encode("this is a text file renamed to photo.jpg");
    expect(await processArticlePhoto(text, "Photo 5")).toBe("Photo 5 is not a JPG, PNG or WebP photo.");
    // Right first bytes, broken photo.
    const broken = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
    expect(await processArticlePhoto(broken, "Photo 6")).toBe("Photo 6 is not a JPG, PNG or WebP photo.");
  });

  it("brief's test: 3 photos are saved, a wrong type and a file over 5 MB are refused", async () => {
    const picked = [
      { name: "kitchen.jpg", type: "image/jpeg", bytes: await photo(2400, 1600, "jpeg") },
      { name: "counter.png", type: "image/png", bytes: await photo(1200, 900, "png") },
      { name: "bread.webp", type: "image/webp", bytes: await photo(1800, 1200, "webp") },
      { name: "menu.pdf", type: "application/pdf", bytes: Buffer.from("%PDF-1.4") },
      // A real photo over 5 MB (random pixels don't compress).
      {
        name: "huge.png",
        type: "image/png",
        bytes: await sharp(Buffer.from(Array.from({ length: 1600 * 1200 * 3 }, () => Math.floor(Math.random() * 256))), {
          raw: { width: 1600, height: 1200, channels: 3 },
        })
          .png({ compressionLevel: 0 })
          .toBuffer(),
      },
    ];
    expect(picked[4].bytes.length).toBeGreaterThan(ARTICLE_PHOTO_MAX_BYTES);

    const results = await Promise.all(
      picked.map(async (f) => checkPhotoFile({ name: f.name, type: f.type, size: f.bytes.length }) ?? (await processArticlePhoto(f.bytes, f.name))),
    );
    expect(results.slice(0, 3).every((r) => typeof r !== "string")).toBe(true);
    expect(results[3]).toBe('"menu.pdf" is not a JPG, PNG or WebP photo.');
    expect(results[4]).toBe('"huge.png" is larger than 5 MB.');
  });
});

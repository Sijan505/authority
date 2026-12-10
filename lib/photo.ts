/** A member's photo URL: their uploaded photo if they have one, else their Google photo. */
export function photoUrl(u: { id: string; image: string | null; photoUpdatedAt?: Date | null }) {
  return u.photoUpdatedAt ? `/api/photo/${u.id}?v=${u.photoUpdatedAt.getTime()}` : u.image;
}

export const PHOTO_MAX_BYTES = 1024 * 1024; // after the phone shrinks it, a photo is ~50–150 KB
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** A place photo (Gaas, Baas, Kapas): JPEG, long side PLACE_PHOTO_EDGE px, shrunk on the phone to ~150–350 KB. */
export const PLACE_PHOTO_MAX_BYTES = 900 * 1024;
export const PLACE_PHOTO_EDGE = 1280;
export const PLACE_PHOTOS_PER_UPLOAD = 5;

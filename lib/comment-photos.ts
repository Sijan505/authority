// Shared by the comment form (browser) and addComment (server).

/** A comment photo as uploaded: the phone shrinks it to COMMENT_PHOTO_EDGE px first, so this is a safety cap. */
export const COMMENT_PHOTO_MAX_BYTES = 2 * 1024 * 1024;
/** Long side, in px, the phone scales a comment photo to before uploading. */
export const COMMENT_PHOTO_EDGE = 1600;

/** Where a comment's photo is served; `small` gives the 800 px copy. */
export const commentPhotoUrl = (id: string, small = false) => `/api/comment-photo/${id}${small ? "?size=small" : ""}`;

/** Where a forum post's photo is served; `small` gives the 800 px copy. */
export const postPhotoUrl = (id: string, small = false) => `/api/post-photo/${id}${small ? "?size=small" : ""}`;

/** Where a Request Desk photo is served; `small` gives the 800 px copy. */
export const conciergePhotoUrl = (id: string, small = false) => `/api/concierge-photo/${id}${small ? "?size=small" : ""}`;

/** Where a message's photo is served (`dm` or `group`); `small` gives the 800 px copy. */
export const messagePhotoUrl = (kind: "dm" | "group", id: string, small = false) =>
  `/api/message-photo/${kind}/${id}${small ? "?size=small" : ""}`;

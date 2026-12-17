import { type HandleUploadBody, handleUpload } from "@vercel/blob/client";
import { canOpenApp, getViewer } from "@/lib/access";
import { placeText } from "@/content/place-submissions";
import { uploadPrefix } from "@/lib/places/photo-store";
import { rateLimit } from "@/lib/rate-limit";

/**
 * POST /api/places/upload: gives a member's phone a short-lived, signed token to upload one place
 * photo straight to the private Blob store (components/PlaceSubmit.tsx). Members only; only into
 * their own uploads folder; JPEG only (the phone has already resized it); 10 MB at most; valid for
 * 10 minutes. The server processes the photo again when the place is submitted.
 */
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer || viewer.suspended || !canOpenApp(viewer)) return Response.json({ error: placeText.errors.noAccess }, { status: 401 });
  if (!(await rateLimit(`place-upload:${viewer.user.id}`, 60, 3600))) return Response.json({ error: placeText.errors.daily }, { status: 429 });

  const body = (await request.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith(uploadPrefix(viewer.user.id)) || pathname.includes("..")) throw new Error("Not your folder.");
        return {
          allowedContentTypes: ["image/jpeg"],
          maximumSizeInBytes: placeText.limits.photoMaxBytes,
          addRandomSuffix: true,
          validUntil: Date.now() + 10 * 60_000,
        };
      },
    });
    return Response.json(result);
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 400 });
  }
}

import { permanentRedirect } from "next/navigation";

/** The app's old Articles tab. Articles now live under Fields; ?field=food goes straight to /fields/food. */
export default async function DiscoverPage({ searchParams }: PageProps<"/app/discover">) {
  const { field } = await searchParams;
  const slug = typeof field === "string" ? field.trim().toLowerCase() : "";
  permanentRedirect(/^[a-z0-9-]{1,40}$/.test(slug) ? `/fields/${slug}` : "/fields");
}

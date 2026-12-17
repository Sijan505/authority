import { requireAdmin } from "@/lib/access";
import { CollabPortal } from "./portal";

export const metadata = { title: "Brand collabs" };

/** Brand collabs: the portal with the first collab open. */
export default async function AdminBrandCollabs({ searchParams }: PageProps<"/admin/brand-collabs">) {
  await requireAdmin();
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  return <CollabPortal selected={null} query={{ q: one(sp.q), show: one(sp.show), tab: one(sp.tab) }} />;
}

import { requireAdmin } from "@/lib/access";
import { CollabPortal } from "../portal";

export const metadata = { title: "Brand collabs" };

/** Brand collabs with one collab open, or the new-collab form when the id is "new". */
export default async function AdminBrandCollab({ params, searchParams }: PageProps<"/admin/brand-collabs/[id]">) {
  await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  return <CollabPortal selected={id} query={{ q: one(sp.q), show: one(sp.show), tab: one(sp.tab) }} />;
}

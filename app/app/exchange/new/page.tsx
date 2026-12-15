import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { ExchangeLocked } from "@/components/ExchangeLocked";
import { ExchangePostForm } from "@/components/Exchange";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { inExchange } from "@/lib/exchange";
import { listFields } from "@/lib/queries";

export const metadata = { title: copy.exchange.openToCollab };

/** "Open to collab": a new Exchange post, reviewed by an admin before it appears. */
export default async function NewExchangePost() {
  const viewer = await requireAppAccess();
  if (!inExchange(viewer)) return <ExchangeLocked />;
  const t = copy.exchange.new;
  const fields = await listFields();
  return (
    <main>
      <AppHeader label={copy.exchange.name} title={t.title}>
        <p className="mt-2 text-[0.875rem] text-mute">{t.body}</p>
      </AppHeader>
      <div className="mx-auto max-w-xl px-5 pt-6 pb-10">
        <ExchangePostForm fields={fields.map((f) => ({ id: f.id, name: f.name }))} defaultFieldId={viewer.user.fieldId ?? undefined} />
        <p className="mt-6 text-center">
          <Link href="/app/exchange" className="link text-sm">
            ← {copy.exchange.name}
          </Link>
        </p>
      </div>
    </main>
  );
}

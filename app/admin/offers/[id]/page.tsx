import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";
import { offerStatus, OFFER_STATUS } from "@/lib/offer-status";
import { listFields } from "@/lib/queries";
import { DeleteOfferButton, OfferForm } from "../../forms";

const toInput = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

/** Edits an offer, or creates one when the id is "new". */
export default async function EditOffer({ params }: PageProps<"/admin/offers/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const [fields, offer] = await Promise.all([listFields(), id === "new" ? null : db.offer.findUnique({ where: { id } })]);
  if (id !== "new" && !offer) notFound();

  const values = offer
    ? {
        id: offer.id,
        fieldId: offer.fieldId,
        name: offer.name,
        venue: offer.venue,
        discountText: offer.discountText,
        validFrom: toInput(offer.validFrom),
        validUntil: toInput(offer.validUntil),
        active: offer.active,
      }
    : { fieldId: fields[0]?.id ?? "", name: "", venue: "", discountText: "", validFrom: "", validUntil: "", active: true };

  const status = offer ? offerStatus(offer, new Date()) : null;

  return (
    <div className="max-w-3xl">
      <Link href="/admin/offers" className="adm-back">
        <svg aria-hidden viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="m12 5-5 5 5 5" />
        </svg>
        All offers
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="pay-eyebrow">{offer ? "Edit offer" : "New offer"}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1>{offer ? offer.name : "Add a discount for members"}</h1>
            {status && <span className={`pay-status ${OFFER_STATUS[status].badge}`}>{OFFER_STATUS[status].label}</span>}
          </div>
          <p className="mt-1 text-mute">Members see the offer in the app under its field while it is active and within its dates.</p>
        </div>
        {offer && <DeleteOfferButton id={offer.id} title={offer.name} className="sh-remove" />}
      </div>
      <section className="card mt-6 off-form">
        <OfferForm values={values} fields={fields.map((f) => ({ value: f.id, label: f.name }))} />
      </section>
    </div>
  );
}

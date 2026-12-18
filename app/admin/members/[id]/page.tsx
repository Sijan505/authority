import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDate } from "@/components/ArticleCard";
import { Avatar } from "@/components/Avatar";
import { cycleLabels, formatNPR, paymentMethods } from "@/config/pricing";
import { requireAdmin } from "@/lib/access";
import { memberNumberOf } from "@/lib/app";
import { db } from "@/lib/db";
import { photoUrl } from "@/lib/photo";
import { listFields } from "@/lib/queries";
import { MemberLoginForm } from "../logins";
import { DeleteMemberForm, MembershipForm, TestAccountForm, ProfileForm, RemovePhotoButton, ResetCardButton } from "./forms";

export const metadata = { title: "Member" };

const nepalDate = (d: Date) => new Date(d.getTime() + (5 * 60 + 45) * 60 * 1000).toISOString().slice(0, 10);

/** One member: details, and every account setting an admin can change. Admin only. */
export default async function AdminMember({ params }: PageProps<"/admin/members/[id]">) {
  const admin = await requireAdmin();
  const { id } = await params;
  const now = new Date();

  const user = await db.user.findUnique({
    where: { id },
    include: {
      field: { select: { name: true } },
      application: true,
      subscriptions: { orderBy: { createdAt: "desc" }, take: 20 },
      payments: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { id: true, createdAt: true, amount: true, method: true, status: true, screenshotType: true, subscription: { select: { billingCycle: true } } },
      },
    },
  });
  if (!user) notFound();

  const [fields, connections, requests, messagesSent, history] = await Promise.all([
    listFields(),
    db.connection.count({ where: { status: "ACCEPTED", OR: [{ requesterId: id }, { addresseeId: id }] } }),
    db.conciergeRequest.count({ where: { userId: id } }),
    db.message.count({ where: { senderId: id } }),
    db.auditLog.findMany({ where: { targetId: id }, orderBy: { createdAt: "desc" }, take: 15, include: { actor: { select: { name: true } } } }),
  ]);
  const current = user.subscriptions.find((s) => s.package === "PRO" && s.status === "ACTIVE" && s.startsAt && s.startsAt <= now && s.expiresAt && s.expiresAt > now);
  const until = user.subscriptions
    .filter((s) => s.package === "PRO" && s.status === "ACTIVE" && s.expiresAt && s.expiresAt > now)
    .reduce<Date | null>((max, s) => (!max || s.expiresAt! > max ? s.expiresAt! : max), null);
  const number = current ? await memberNumberOf(id) : null;
  const defaultUntil = nepalDate(until ?? new Date(now.getTime() + 30 * 86_400_000));

  return (
    <>
      <Link href="/admin/members" className="adm-back">
        <svg aria-hidden viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="m12 5-5 5 5 5" />
        </svg>
        All members
      </Link>

      <section className="mt-4 card adm-profile">
        <div className="flex flex-wrap items-center gap-5">
          <Avatar name={user.name} image={photoUrl(user)} size={84} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="mr-1">{user.name ?? "—"}</h1>
              {user.status === "SUSPENDED" ? (
                <span className="pay-status pay-status-no">Suspended</span>
              ) : current ? (
                <span className="pay-status pay-status-ok">Member</span>
              ) : user.onboardedAt ? (
                <span className="pay-status adm-badge-gold">Signed up</span>
              ) : (
                <span className="pay-status adm-badge-mute">Setup not finished</span>
              )}
              {user.role === "ADMIN" && <span className="pay-status adm-badge-gold">Admin</span>}
            </div>
            <p className="mt-1 break-all text-sm text-mute">
              {user.username && <span className="font-mono text-ink">@{user.username}</span>}
              {user.username && !user.email.endsWith("@member.invalid") && " · "}
              {!user.email.endsWith("@member.invalid") && user.email}
              {user.contact && user.contact !== user.email && <> · {user.contact}</>}
            </p>
          </div>
          {/* Admins message active members in the app, without connecting. */}
          {current && user.role === "MEMBER" && user.status === "ACTIVE" && user.onboardedAt && user.id !== admin.user.id && (
            <Link href={`/app/messages/${user.id}`} className="btn btn-sm">
              Message
            </Link>
          )}
        </div>

        <dl className="adm-facts mt-6">
          <div>
            <dt>Member no.</dt>
            <dd className="tabular-nums">{number ? String(number).padStart(3, "0") : "—"}</dd>
          </div>
          <div>
            <dt>Member until</dt>
            <dd>{current ? formatDate(until) : "—"}</dd>
          </div>
          <div>
            <dt>Field</dt>
            <dd>{user.field?.name ?? "—"}</dd>
          </div>
          <div>
            <dt>City</dt>
            <dd>{user.city ?? "—"}</dd>
          </div>
          <div>
            <dt>Joined</dt>
            <dd>{formatDate(user.createdAt)}</dd>
          </div>
          <div>
            <dt>Connections</dt>
            <dd className="tabular-nums">{connections}</dd>
          </div>
          <div>
            <dt>Messages sent</dt>
            <dd className="tabular-nums">{messagesSent}</dd>
          </div>
          <div>
            <dt>Requests</dt>
            <dd className="tabular-nums">{requests}</dd>
          </div>
        </dl>
        <p className="mt-4 text-xs text-mute">
          Account ID <code className="pay-ref">{user.id}</code>
        </p>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="adm-section-title">App login</h2>
          <MemberLoginForm userId={user.id} username={user.username} email={user.email.endsWith(".invalid") ? null : user.email} />
        </section>

        <section className="card">
          <h2 className="adm-section-title">Account settings</h2>
          <ProfileForm
            userId={user.id}
            isSelf={user.id === admin.user.id}
            fields={fields.map((f) => ({ value: f.id, label: f.name }))}
            profile={{ name: user.name ?? "", fieldId: user.fieldId ?? "", city: user.city ?? "", contact: user.contact ?? "", status: user.status, role: user.role }}
          />
        </section>

        <section className="card">
          <h2 className="adm-section-title">Membership</h2>
          <MembershipForm userId={user.id} isMember={!!current} defaultUntil={defaultUntil} />
          {user.subscriptions.length > 0 && (
            <div className="mt-6 overflow-x-auto">
              <table className="table-admin text-sm">
                <thead>
                  <tr>
                    <th scope="col">Period</th>
                    <th scope="col">Billing</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {user.subscriptions.map((s) => (
                    <tr key={s.id}>
                      <td>{s.startsAt ? `${formatDate(s.startsAt)} – ${formatDate(s.expiresAt)}` : "Not started"}</td>
                      <td>{cycleLabels[s.billingCycle]}</td>
                      <td>
                        <span className={`pay-status ${s.status === "ACTIVE" ? "pay-status-ok" : s.status === "PENDING_PAYMENT" ? "adm-badge-gold" : "adm-badge-mute"}`}>
                          {s.status.charAt(0) + s.status.slice(1).replace("_", " ").toLowerCase()}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card">
          <h2 className="adm-section-title">Payments</h2>
          {user.payments.length === 0 ? (
            <p className="text-sm text-mute">No payments.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-admin text-sm">
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Amount</th>
                    <th scope="col">Method</th>
                    <th scope="col">Status</th>
                    <th scope="col">Receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {user.payments.map((p) => (
                    <tr key={p.id}>
                      <td>{formatDate(p.createdAt)}</td>
                      <td>
                        {formatNPR(p.amount)} <span className="text-mute">{cycleLabels[p.subscription.billingCycle].toLowerCase()}</span>
                      </td>
                      <td>{paymentMethods[p.method].name}</td>
                      <td>
                        <span className={`pay-status ${p.status === "VERIFIED" ? "pay-status-ok" : p.status === "REJECTED" ? "pay-status-no" : "adm-badge-gold"}`}>
                          {p.status.charAt(0) + p.status.slice(1).toLowerCase()}
                        </span>
                      </td>
                      <td>
                        {p.screenshotType ? (
                          <a href={`/api/payments/${p.id}/screenshot`} target="_blank" rel="noopener noreferrer" className="link whitespace-nowrap">
                            View receipt
                          </a>
                        ) : (
                          <span className="text-mute">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Link href="/admin/payments" className="link mt-3 inline-block text-sm">
            Review payments →
          </Link>
          {user.role !== "ADMIN" && user.payments.length > 0 && (
            <TestAccountForm userId={user.id} name={user.name ?? "this member"} paymentCount={user.payments.length} />
          )}
        </section>

        <section className="card">
          <h2 className="adm-section-title">Photo and card</h2>
          <div className="flex flex-wrap gap-3">
            {user.photoUpdatedAt && <RemovePhotoButton userId={user.id} />}
            <ResetCardButton userId={user.id} />
          </div>
          <p className="mt-3 text-sm text-mute">
            {user.photoUpdatedAt ? "They uploaded their own photo." : "Using their Google photo."} Resetting the card issues a new QR; the old one stops working.
          </p>
        </section>

        {user.application && (
          <section className="card">
            <h2 className="adm-section-title">Onboarding answers</h2>
            <dl className="grid grid-cols-[9rem_1fr] gap-y-2 text-sm">
              {user.application.role && (
                <>
                  <dt className="text-mute">What they do</dt>
                  <dd>{user.application.role}</dd>
                </>
              )}
              {user.application.handle && (
                <>
                  <dt className="text-mute">Handle</dt>
                  <dd>{user.application.handle}</dd>
                </>
              )}
              {user.application.cityOther && (
                <>
                  <dt className="text-mute">City or country</dt>
                  <dd>{user.application.cityOther}</dd>
                </>
              )}
              <dt className="text-mute">Perks</dt>
              <dd>{user.application.perks.join(", ") || "—"}</dd>
              {user.application.price && (
                <>
                  <dt className="text-mute">Would pay</dt>
                  <dd>{user.application.price}</dd>
                </>
              )}
              <dt className="text-mute">Help build</dt>
              <dd>{user.application.helpBuild}</dd>
              {user.application.contribution && (
                <>
                  <dt className="text-mute">Could contribute</dt>
                  <dd className="whitespace-pre-line">{user.application.contribution}</dd>
                </>
              )}
              {user.application.whyJoin && (
                <>
                  <dt className="text-mute">Would join if</dt>
                  <dd className="whitespace-pre-line">{user.application.whyJoin}</dd>
                </>
              )}
              {user.application.deposit && (
                <>
                  <dt className="text-mute">Deposit (earlier)</dt>
                  <dd>{user.application.deposit}</dd>
                </>
              )}
            </dl>
          </section>
        )}

        <section className="card">
          <h2 className="adm-section-title">Recent admin changes</h2>
          {history.length === 0 ? (
            <p className="text-sm text-mute">None yet.</p>
          ) : (
            <ul className="adm-timeline text-sm">
              {history.map((h) => (
                <li key={h.id} className="adm-timeline-item">
                  <span className="font-medium text-ink">{h.action.replace("member.", "").replaceAll("_", " ")}</span>
                  <span className="block text-xs text-mute">
                    {formatDate(h.createdAt)}
                    {h.actor?.name && <> · by {h.actor.name}</>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {user.role !== "ADMIN" && user.id !== admin.user.id && (
        <section aria-labelledby="remove" className="card adm-danger mt-8">
          <h2 id="remove" className="adm-section-title">
            Remove member
          </h2>
          <p className="text-sm text-ink">
            Deletes {user.name ?? "this member"}&apos;s account for good: profile, app login, card, messages, connections, memberships and payment
            records. Articles and places they added stay, without their name. This can&apos;t be undone.
          </p>
          <p className="mt-2 text-sm text-mute">
            Their payments leave the revenue of months that aren&apos;t finalised; finalised months keep their saved figures. To stop someone signing
            in but keep their records, set their status to Suspended instead.
          </p>
          <DeleteMemberForm userId={user.id} name={user.name ?? "this member"} />
        </section>
      )}
    </>
  );
}

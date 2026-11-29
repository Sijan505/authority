# Authority — Members Platform

**Live site:** https://authority-five.vercel.app

Authority is a Nepal article publisher for fashion, hospitality and luxury. There is one paid plan, **Member**: members get full articles in their field (industry), offers from partner venues, comments, the discussion feed and their field's member directory. There is no free plan.

| Package | Price | Includes |
| --- | --- | --- |
| **Member** (stored as `PRO`) | NPR 1,000 / month or NPR 9,600 / year (20% off 12,000) | Full articles, field home, offers, comments, discussion feed and member directory in your own field |

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · PostgreSQL · Prisma 7 · NextAuth.js 4 (Google)

## Setup

Requires Node.js 20.19+ (22+ recommended) and PostgreSQL 14+.

```bash
npm install                 # also runs `prisma generate`
cp .env.example .env        # fill in the values (see below)
createdb authority          # or create the database in pgAdmin
npx prisma migrate dev      # creates the tables
npm run db:seed             # 9 fields, 6 sample articles, 2 sample offers, places (needs GOOGLE_PLACES_API_KEY)
npm run dev                 # http://localhost:3000
npm test                    # unit and route tests (Vitest)
```

Prisma 7 does not seed automatically after `migrate dev`, so run `npm run db:seed` once. It is safe to re-run.

Production: `npm run build` then `npm start`.

## Environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | Yes | `postgresql://USER:PASSWORD@HOST:5432/authority?schema=public` |
| `NEXTAUTH_SECRET` | Yes | Random string, at least 32 bytes. Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
| `NEXTAUTH_URL` | Yes | The site's public URL, e.g. `http://localhost:3000` or `https://authority.com.np` |
| `GOOGLE_CLIENT_ID` | Yes | From Google Cloud (below) |
| `GOOGLE_CLIENT_SECRET` | Yes | From Google Cloud (below) |
| `ADMIN_EMAILS` | Yes | Comma-separated Google emails that become admins on sign-in. Removing an email demotes that user at their next sign-in. |
| `NEXT_PUBLIC_ANALYTICS_ID` | No | GA4 ID (`G-…`). Empty = no analytics script. |
| `GOOGLE_PLACES_API_KEY` | For Gaas/Baas/Kapas | Google Places API (New) key, server-only. Without it the place lists show a friendly "can't load places" message. See [Places](#places-gaas-baas-kapas). |
| `CRON_SECRET` | For the daily refresh | Random string (16+ characters). Vercel sends it to `/api/places/refresh` as `Authorization: Bearer …`. |

Only `NEXT_PUBLIC_ANALYTICS_ID` is exposed to the browser. Everything else stays on the server.

## Google OAuth setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/) and create (or pick) a project.
2. **APIs & Services → OAuth consent screen**: choose **External**, enter the app name "Authority", support email and logo. Add scopes `openid`, `email`, `profile`. While in *Testing*, add your own Google accounts as test users; click **Publish app** when you go live.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**, type **Web application**.
   - Authorised JavaScript origins: `http://localhost:3000` and your production URL.
   - Authorised redirect URIs: `http://localhost:3000/api/auth/callback/google` and `https://YOUR-DOMAIN/api/auth/callback/google`.
4. Copy the Client ID and Client secret into `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

## How it works

### Access rules (enforced on the server)

All checks live in [`lib/access.ts`](lib/access.ts) and run in every page, server action and API route; the UI only hides what the server would refuse anyway.

| | Public | Signed in (not a member) | Member | Admin |
| --- | --- | --- | --- | --- |
| Article titles + excerpts (all fields) | ✓ | ✓ | ✓ | ✓ |
| Full article body | | | own field | all |
| Field home, offers, partner venues | | | own field | ✓ |
| Comments (read + write) | | | own field | moderate |
| Discussion feed, report, block | | | own field | moderate |
| Member directory (active members only) | | | own field | |
| Admin panel | | | | ✓ |

- **Member** = a membership (`PRO` subscription) an admin has verified (`ACTIVE`), whose start date has passed and whose expiry date hasn't. Expiry is checked on every request, so when it ends access stops automatically. No cron job is needed.
- Signing in and onboarding alone give no access: people see a "Become a member" page until a payment is verified.
- A **suspended** user has no access, can't use member actions and can't sign in.
- **Blocking** hides both members' Pro content from each other.
- Full article bodies are never sent to the browser unless the access check passes.
- The admin panel returns 404 for anyone who isn't an admin.

### Sign-in and onboarding

- Google sign-in creates the user record on first sign-in. `users.email` is unique, so one Google email = one account; a different Google account claiming the same email is refused.
- After first sign-in, people complete a 4-step onboarding (field; name, city, email/WhatsApp; perks; help build + contribution). Answers are stored in `applications`. There is no free plan: field content (full articles, offers, discussion, directory) needs an active paid membership ("Member", stored as PRO), which starts when an admin verifies the payment.

### Payment flow (no live gateway)

There is one paid plan, so every payment is for membership.

1. Member opens **My field → Membership**, picks monthly or yearly, sees the amount (from `config/pricing.ts`, never from the browser) and the instructions for eSewa, Khalti or bank transfer.
2. Member pays outside the site, then submits the reference and/or a screenshot (JPG/PNG/WebP/PDF, ≤ 2 MB, stored in Postgres). Status becomes **Payment pending**. Only one pending payment at a time.
3. Admin verifies or rejects. Nothing is unlocked until then.

### How to verify a payment in admin

1. Sign in with an email listed in `ADMIN_EMAILS` and open **Admin → Payments**.
2. Each pending payment shows the member, package, amount, method, reference and a **View screenshot** link.
3. Check the money arrived (eSewa/Khalti merchant history or bank statement).
4. Optionally add a note, then click **Verify** or **Reject**.
   - **Verify** sets the Pro subscription to `ACTIVE` with a start date and expiry (monthly = 30 days, yearly = 365 days). A first Pro payment starts immediately; a renewal starts when the member's current Pro period ends.
   - **Reject** marks it rejected; the member sees your note and can resubmit.
5. Every verification/rejection is written to `audit_logs`.

Pro members see a renewal reminder on their dashboard from 7 days before Pro expires (`RENEWAL_REMINDER_DAYS` in `config/site.ts`).

### Admin panel

- **Dashboard**: sign-ups, members by field and city, pending payments, active Pro subscriptions.
- **Payments**: verify/reject with a note.
- **Articles**: create, edit, publish/unpublish, field and tags. Excerpt is public; body is members-only (plain text, blank line between paragraphs).
- **Offers**: partner venue offers per field (name, venue, discount text, validity, active).
- **Members**: search/filter, change field, end a membership early, suspend/reinstate. Membership is granted only by verifying a payment.
- **Moderation**: open reports with the reported text; remove content, remove + suspend the author, or dismiss.

Audit log entries are written for payment verification, admin role grants/revocations (from `ADMIN_EMAILS`), field/package/status changes and moderation actions.

### Rate limits

Stored in Postgres (`rate_limits`), so they work across server instances: sign-in 20 per 10 min per IP; onboarding 10 / 10 min; payments 5 / 10 min; comments, posts and blocks 20 / 5 min; reports 10 / 10 min. Change them in `app/api/auth/[...nextauth]/route.ts` and `app/actions/*.ts`.

## Changing prices, copy and TBC values

| What | Where |
| --- | --- |
| Pro prices (NPR) | `config/pricing.ts` → `proPrices`, `proYearlyFullPrice` |
| Package features | `config/pricing.ts` → `packages` |
| eSewa / Khalti IDs, bank details (TBC) | `config/pricing.ts` → `paymentMethods` |
| Contact email, launch date (TBC), Instagram, cities, perks, onboarding options | `config/site.ts` |
| All page text, FAQ answers (TBC), privacy note | `content/copy.ts` |
| Per-field theme: accent colour, hero text, featured label, offers heading, block order | `content/fields.ts` |
| Partner venues and offers | Admin → Offers (the 2 seeded offers are placeholders) |
| Articles | Admin → Articles (the 6 seeded articles are samples) |

Price changes apply to new payments only. Existing payments keep the amount they were created with.

Adding a new field: add it to `content/fields.ts` and run `npm run db:seed`.

## Places (Gaas, Baas, Kapas)

The app home (`/app`) shows five sections in this order: **Gaas** (taste), **Baas** (stay), **Kapas** (clothes), **The Invitation** and **The Good Life**. Gaas, Baas and Kapas open `/app/places/{gaas|baas|kapas}`, which lists Google-rated places in the member's city and is open to anyone signed in. Until their content is ready, The Invitation and The Good Life still open the Request Desk.

- **City:** chosen at onboarding (Kathmandu, Chitwan, Pokhara or Other) and changed in **Account → Your city**. Members whose city is "Other" (or not set) pick a covered city on the list page.
- **Distance:** measured from the member's position when the browser grants location access. The position is sent as a 30-minute cookie, rounded to about 100 m. Otherwise distance is measured from the city centre in `config/places.ts` and labelled "from city centre".
- **List:** Authority picks come first, in admin order. Google's results follow by rating, highest first, then by review count. Filters: category, minimum rating and distance. Sort by rating or distance.
- **Detail:** address, phone, opening hours, website, Google rating and review count, and up to five reviews (Google's limit), newest first.
- Categories, Google place types, city centres and search radii are in [`config/places.ts`](config/places.ts).

### Setting `GOOGLE_PLACES_API_KEY`

1. In [Google Cloud Console](https://console.cloud.google.com/), go to **APIs & Services → Library** and enable **Places API (New)**. You can reuse the OAuth project. The legacy Places API is not used.
2. **Billing:** link a billing account to the project. Google Places won't answer without one.
3. Go to **APIs & Services → Credentials → Create credentials → API key**, then **Edit API key → API restrictions → Restrict key → Places API (New)**. Calls come from the server, so a browser referrer restriction would block them. Leave *Application restrictions* at **None**, or use **IP addresses** if your host has fixed IPs.
4. Set the key as `GOOGLE_PLACES_API_KEY` in `.env` and on the host (`vercel env add GOOGLE_PLACES_API_KEY`). Never prefix it with `NEXT_PUBLIC_`.

The key is read only in `lib/places/service.ts` and the seed, and is sent to Google only in the `X-Goog-Api-Key` header. Browsers call this app's pages and `/api/places/...`, never Google. After `npm run build`, run `npm run test:key-leak` to check that no browser file contains the key.

### Billing note

Google bills Places API (New) per request, by SKU, and the SKU depends on the fields requested:

| Call | When | SKU (by fields) |
| --- | --- | --- |
| Nearby Search, 1 per list view | Each Gaas/Baas/Kapas list or filter change, and the admin Places page | Nearby Search **Enterprise** (rating and review count) |
| Place Details, 1 per detail view | Each place page | Place Details **Enterprise + Atmosphere** (reviews) |
| Place Details, 1 per Authority pick not in the search results | List views and the admin page | Place Details **Enterprise** |
| Place Details (ID and location only), 1 per stored place every ~25 days | Daily refresh and **Refresh Google data now** | Place Details **Essentials** |

Nothing is cached, so cost grows with traffic. Each SKU has a free monthly allowance, but prices and allowances change, so check [Google's pricing page](https://developers.google.com/maps/billing-and-pricing/pricing). Set a **budget alert** and **quota caps** (APIs & Services → Places API (New) → Quotas) so a traffic spike can't run up a large bill.

### Attribution rule (mandatory)

Every Google rating, review and place name is shown with **"Source: Google"** and the **Google Maps** text attribution (`GoogleAttribution` in `components/places.tsx`). Ratings and reviews also link to the place on Google Maps. Each review shows its author's name, linked to their Google profile, and the review text unedited. Every `/api/places/...` response carries an `attribution` object on each place and each review. **Do not hide, remove, shrink out of view or restyle away the attribution anywhere**, whether in the UI, API responses or exports. The tests in `tests/` fail if an item or review is missing it.

### Caching (Google Maps Platform terms)

The `places` table stores only Authority's own data and what Google's terms allow: the place ID (kept indefinitely) and lat/lng with `cached_at` (kept at most 30 days). Name, rating, review count and reviews are fetched live on every view and never stored. The `name`, `cached_rating` and `cached_review_count` columns exist but stay empty on purpose.

A daily schedule (`places-refresh` in `vercel.json`, 03:30 UTC) calls `/api/places/refresh` with `CRON_SECRET`. It refreshes lat/lng, and place IDs (which Google can change), once they are 25 days old, and clears any lat/lng still older than 30 days. Admins can also force a refresh for one section and city.

### Featuring or hiding a place

Go to **Admin → Places** and choose the section and city:

- **Feature:** click **Feature** next to a place in the Google list. For a place that isn't listed, paste its Google place ID (from Google's [Place ID finder](https://developers.google.com/maps/documentation/places/web-service/place-id)) under **Add by place ID**. Picks show first in that section and city with the "Authority pick" label, and their rating still shows the Google attribution.
- **Reorder** picks with ↑ / ↓. **Save note** sets the short Authority note (up to 280 characters) shown on the list and detail page. **Remove** un-features a place.
- **Hide:** click **Hide**, or **Hide this place** when adding by ID. A hidden place disappears from every public list in every section and city, and its detail page returns 404. **Unhide** undoes it.
- Every change is written to `audit_logs` (`place.feature`, `place.unfeature`, `place.reorder`, `place.note`, `place.hide`, `place.unhide`, `place.refresh`).

### Seed

`npm run db:seed` (or `npm run db:seed-places` on its own) runs one Nearby Search per city and section. It stores the top 10 real Google places (ID, category, lat/lng) for each section in Kathmandu, Chitwan and Pokhara. Without `GOOGLE_PLACES_API_KEY` it skips this step, so no sample places or ratings are ever made up. Test fixtures live only in `tests/`.

## Data model

`users`, `fields`, `applications`, `subscriptions`, `payments`, `articles`, `comments`, `discussion_posts`, `reports`, `offers`, `audit_logs`, `places`, plus `user_blocks` (for block) and `rate_limits`. See [`prisma/schema.prisma`](prisma/schema.prisma).

## Deployment notes

- Any Node.js host works (Vercel, Railway, Render, a VPS). Use a managed PostgreSQL (Neon, Supabase, RDS, Railway).
- Set all environment variables on the host. Set `NEXTAUTH_URL` to the production URL and add the production redirect URI in Google Cloud.
- Run `npx prisma migrate deploy` on each deploy (not `migrate dev`), and `npm run db:seed` once.
- Behind a proxy or CDN, make sure `X-Forwarded-For` is passed through so rate limits see the real client IP.
- Payment screenshots are stored in the database; back up the database regularly.
- Publish the Google OAuth consent screen before launch, or only test users can sign in.

## Test checklist

- [ ] Google sign-in creates one account only (sign out and back in; check `users` has one row for the email).
- [ ] Onboarding saves all answers (check `applications` and Admin → Members).
- [ ] Finishing onboarding goes to the membership page and gives no access by itself.
- [ ] A signed-in non-member sees no field content (dashboard shows "Become a member"; no Discussion/Directory links; `/dashboard/discussion` redirects; articles show the locked card; comment box absent).
- [ ] A member can comment only in own field (comment box appears on own-field articles only; posting to another field's article is refused by the server).
- [ ] Pro payment stays pending until admin verifies (still Basic while pending; Pro after Verify).
- [ ] Expired Pro subscription removes Pro access (set `expires_at` in the past in `subscriptions`; the member is back on Basic on the next request).
- [ ] Mobile, tablet and desktop layouts work.
- [ ] Places: `/app` shows Gaas, Baas, Kapas, The Invitation and The Good Life, in that order.
- [ ] Places: a member whose city is Chitwan sees Chitwan places in Gaas, Baas and Kapas.
- [ ] Places: with location allowed, distances read "… away"; with it blocked, they read "… from city centre".
- [ ] Places: every rating and review on a place page shows "Source: Google · Google Maps".
- [ ] Places: in DevTools → Network, a list page and a detail page make no request to googleapis.com and show no API key.
- [ ] Places: after you hide a place in Admin → Places, it's gone from the list and its page returns 404.
- [ ] Places: after you feature a place, it's first in its list with the "Authority pick" label.
- [ ] Places: each filter (category, minimum rating, distance) changes the list.

Automated: `npm test` covers acceptance criteria 1 to 8 with route and unit tests, with Google, the session and the database faked. `npm run build && npm run test:key-leak` checks that the key never reaches browser code.

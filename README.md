# Manoj Confectionery Store

E-commerce storefront for customers, plus a vendor dashboard at `/admin`. Both run from one Next.js app and one Supabase (PostgreSQL) database. Payments go through Razorpay, with signature checks and a webhook.

> **Status:** the code is written but has not been compiled or run yet. Run the verification steps in section 6 before deploying.

---

## 1. Stack

- Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide icons
- Supabase: PostgreSQL, Auth, Realtime, Storage, Row Level Security
- Razorpay Checkout + Orders API + webhooks
- jsPDF for invoice PDFs, Recharts for dashboard charts, sonner for toasts, zod for validation

## 2. Project layout

```
src/
  app/
    page.tsx                      Homepage (hero, categories, ads, announcements, product rows)
    products/                     Listing + product detail
    category/[slug]/              Category listing
    offers/                       Discounted products
    cart/  checkout/              Cart and checkout (Razorpay)
    orders/  orders/[id]/         Order history and detail (pickup code, invoice link)
    wishlist/  account/  support/ Wishlist, profile, complaints and replies
    invoice/[id]/                 Invoice view (print, PDF, share)
    (auth)/login|register|forgot-password|reset-password
    admin/login/                  Admin sign-in
    admin/(dashboard)/...         Dashboard, orders, products, categories, invoices,
                                  customers, complaints, advertisements, announcements,
                                  reports, settings
    api/payments/create-order     Server: validate cart, reserve stock, create Razorpay order
    api/payments/verify           Server: verify Razorpay signature, confirm payment
    api/payments/webhook          Server: verify webhook signature, process events
    api/complaints                Server: create complaint, notify admin
    api/products/search           Live search suggestions
  components/   store/, cart/, checkout/, admin/, invoice/, auth/
  lib/
    supabase/   client.ts (browser), server.ts (user session), admin.ts (service role, server-only)
    payments/   razorpay.ts (order creation, HMAC signature checks)
    data/       catalog.ts (public reads)
    auth/       session.ts, admin.ts (requireAdmin)
  middleware.ts Session refresh; redirects /admin to login unless the user is in admin_users
supabase/migrations/
  0001_schema.sql   Tables, triggers, RLS, transactional functions, storage buckets
  0002_seed.sql     Categories, brands, sample products (placeholders)
public/           manifest.webmanifest, sw.js, icons
```

## 3. Local setup

```bash
cd manoj-confectionery
cp .env.example .env.local      # then fill in the values (section 4)
npm install
npm run dev                     # http://localhost:3000
```

## 4. Supabase configuration

1. Create a project at supabase.com.
2. Open **SQL Editor** and run `supabase/migrations/0001_schema.sql`, then `0002_seed.sql`. Both are safe to re-run.
3. Under **Project Settings → API**, copy the URL, the anon key and the service-role key into `.env.local`. Never expose the service-role key to the browser.
4. Under **Authentication → URL Configuration**, set the Site URL to your app URL and add `/reset-password` to the redirect list. Enable email confirmation if you want it.
5. Create the first admin:
   1. Sign up a user at `/register` (or in Authentication → Users).
   2. Find that user's UUID, then run:
      ```sql
      insert into public.admin_users (id, role, full_name)
      values ('PASTE-USER-UUID', 'owner', 'Manoj confectionery Store');
      ```
6. Open `/admin/login` and sign in.
7. Fill in address, phone, email, opening hours and GST details in **Admin → Settings**. The seed file leaves these blank on purpose, so they are never invented.

Realtime: in **Database → Replication**, enable the `notifications` table for realtime. The admin bell and the customer notification list depend on it.

## 5. Razorpay configuration

1. Create a Razorpay account and complete KYC. Live payments need an activated account.
2. Put the test keys in `.env.local` (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`) to begin with.
3. In **Razorpay Dashboard → Webhooks**, add:
   - URL: `https://YOUR-DOMAIN/api/payments/webhook`
   - Events: `payment.captured`, `order.paid`, `payment.failed`, `refund.processed`
   - Secret: put it in `RAZORPAY_WEBHOOK_SECRET`.
4. UPI: the store UPI ID `shubhammaheshwari14@ybl` is saved in Settings and shown at checkout. Razorpay Checkout offers UPI, UPI QR, cards and net banking. The dynamic QR is generated per order by Razorpay for the exact payable amount.

**Payment rule:** an order becomes paid only after the server verifies the HMAC signature on `/api/payments/verify`, or after a verified webhook. A success callback in the browser alone does not mark an order paid.

## 6. Verification (run before deploying)

```bash
npm install
npm run typecheck    # tsc --noEmit
npm run build
```

Then test by hand:
- Customer: register, add to cart, check out with test card `4111 1111 1111 1111` (any future expiry, any CVV), confirm the order appears in My Orders with a pickup code.
- Admin: confirm the bell rings and plays the sound when that order arrives in another tab. Move the order through Preparing → Ready → Picked Up.
- Stock: check that stock drops on purchase, restores on cancel, and that out-of-stock items cannot be added.
- Security: as a logged-in customer, try calling `confirm_payment` through the REST API. It should be rejected (execute is revoked for anon and authenticated).

## 7. Deployment

- **Vercel:** import the repo, add every variable from `.env.example`, deploy.
- Set `NEXT_PUBLIC_APP_URL` to the production URL.
- Point the Razorpay webhook at the production URL.
- Install as a PWA from the browser menu. The service worker only runs in production builds.

## 8. Known gaps

- Nothing has been compiled or executed yet (see section 6).
- Email notifications and WhatsApp messages are not sent. The notification records are in place, and the email/WhatsApp providers still need to be connected.
- Refunds are recorded in the database. The money itself has to be refunded in the Razorpay dashboard, and the admin "Mark refunded" button only updates the records.
- Live stock on the storefront refreshes on page load, not in real time.
- No automated tests exist yet.
- Coupons, wishlist and reviews have database support but only basic UI.

Do not commit `.env.local`. It is already in `.gitignore`.

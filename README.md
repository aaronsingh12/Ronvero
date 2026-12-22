# RONVERO — Premium Activewear E-Commerce Platform

A full-stack MERN e-commerce platform for an original performance-activewear
brand, inspired by the layout/UX/animation patterns of premium activewear
retailers (no branding, copy, imagery, or product data copied from any
reference site — everything here is original to RONVERO).

```
ronvero-ecommerce/
├── backend/     Node + Express + MongoDB API
└── frontend/    React + Vite + Tailwind storefront
```

## Quick start

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env     # fill in MONGO_URI at minimum — see below
npm run seed              # populates categories, products, banners, etc.
npm run dev                # http://localhost:5000
```

`.env` values that matter to get running locally:

| Variable | Required to boot? | Notes |
|---|---|---|
| `MONGO_URI` | **Yes** | Local Mongo or an Atlas connection string |
| `JWT_SECRET` / `JWT_REFRESH_SECRET` | **Yes** | Any long random strings |
| `CLIENT_URL` | No | Comma-separated exact storefront origins. Development also allows HTTP loopback origins (`localhost`, `127.0.0.1`, and `::1`) on any port, including Vite fallback ports; add your active ngrok URL here. Production allows only the configured origins. |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | No | Configure these to enable the isolated admin login; password must be at least 12 characters |
| `CLOUDINARY_*` | No | Only needed for the admin image-upload endpoint |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | No | Add Razorpay test or live API credentials to enable online payments; otherwise checkout offers Cash on Delivery |
| `SMTP_*` | No for development | Configure Gmail SMTP to email login OTPs and other account/store emails; without it, OTPs are printed to the backend console in development and email sign-in is unavailable in production |

When using ngrok, add the tunnel's exact HTTPS origin to `CLIENT_URL`. Update
it if the tunnel URL changes; the API does not allow wildcard origins.

No default admin account or credentials are seeded. Set `ADMIN_NAME`,
`ADMIN_EMAIL`, and a strong `ADMIN_PASSWORD` in `backend/.env`, then run
`npm run seed:admin` from `backend/` to create or update the allowlisted admin.
The unlinked admin sign-in is at `/admin-access`; all admin APIs additionally
require the configured email and admin role. Never store admin credentials in
a plaintext file or commit `.env`.

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env      # optional — only needed to configure payments, see below
npm run dev                 # http://localhost:5173
```

Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `backend/.env` using the
credentials from your Razorpay Dashboard. Use test-mode credentials while
developing. The checkout reads the public key ID from the backend; the secret
never leaves the server. Without both credentials, customers can still use
Cash on Delivery.

Customer sign-up and sign-in use a one-time email code. For actual Gmail
delivery, set `SMTP_USER` to the sender Gmail address and `SMTP_PASS` to its
Google App Password (enable 2-Step Verification before creating an App
Password). OTPs expire after 10 minutes and are limited to five verification
attempts. In local development without SMTP settings, the OTP is written only
to the backend console for testing.

The Vite dev server proxies `/api/*` to `http://localhost:5000`, so run the
backend first (or alongside).

## Deploying the storefront

The repository includes a `netlify.toml` for Netlify's React single-page app
build. Connect the GitHub repository to Netlify; it will build from `frontend/`
with `npm run build` and publish `frontend/dist`. Set `VITE_API_URL` in the
Netlify site's environment variables to the **origin** of the deployed API
(for example, `https://ronvero-api.example.com`, without `/api`).

The Express API and MongoDB are not hosted by Netlify's static site deploy.
The root `render.yaml` defines a Render web service for `backend/` (free plan,
Singapore region, for initial demos). In Render, create a Blueprint from this
GitHub repository and provide `MONGO_URI` and `CLIENT_URL` when prompted. Use a
managed MongoDB Atlas cluster for `MONGO_URI`; set `CLIENT_URL` to the exact
production Netlify site origin, with no trailing slash. Render generates
separate strong values for both JWT secrets.

After Render deploys, set Netlify's `VITE_API_URL` to the Render service origin
(for example, `https://ronvero-api.onrender.com`, without `/api`) and trigger a
new Netlify deploy. If you use a Netlify deploy-preview URL for testing, add
that exact origin to the comma-separated `CLIENT_URL` value in Render as well.
Never commit `.env` files or put backend secrets in Netlify's `VITE_*`
variables. The free Render web service sleeps after 15 minutes without traffic
and is suitable for demos, not a production shop.

Seed the Atlas database with `npm run seed` from `backend/` only when it is
empty; this seed command clears existing catalog/demo records before
importing them.

For a local Git push, create an empty GitHub repository, add it as `origin`,
then push the current branch. The root `.gitignore` excludes local environment
files, dependencies, build output, and uploads.

## What's implemented

**Backend** — all 9 data models (Product, Category, Collection, User, Order,
Review, Coupon, Banner, Testimonial), JWT auth with refresh tokens + passwordless
email OTP sign-in and password recovery, isolated environment-allowlisted admin
authentication, Cloudinary image upload, a real pricing/coupon engine, Razorpay
Checkout with server-side payment verification, customer order cancellation and
admin-reviewed paid cancellation requests, sales analytics aggregation,
configurable per-size low-stock alerts, and contact-form notifications for admins.
Unpaid orders can be cancelled by customers before shipment; paid cancellations
require admin review and manual refund handling. Verified:
every file syntax-checked, the full ESM import graph
resolves cleanly, every seed document passes Mongoose schema validation, and
`npm audit` is clean (multer, nodemailer, and swiper were all bumped past
disclosed vulnerabilities; the frontend's `vite` devDependency was bumped to
v8 to clear a moderate dev-server-only esbuild advisory — confirmed the
production build still runs cleanly afterwards).

**Frontend** — every page in the original spec (Home, Shop, Product Details,
Cart, Checkout, Wishlist, Search, Categories, Collections, full auth flow,
account section with order details and cancellation controls, an Admin dashboard
with order details, per-product inventory
thresholds, and cross-section search for orders, products, categories,
collections, reviews, coupons, banners, and testimonials, static/legal pages,
404), the full animation system (Lenis smooth scroll, GSAP
ScrollTrigger parallax + trace-line reveals, Framer Motion throughout,
SwiperJS carousels), Zustand for cart/wishlist/auth/UI state, and a
hand-rolled icon set + `cn()` helper so the project doesn't pull in any
dependency outside the originally-requested stack. `npm run build` completes
successfully (597 modules, ~254 kB gzipped JS).

## Known simplifications (worth knowing about before you demo this)

- **Newsletter signup** validates and submits cleanly but isn't wired to a
  database table or ESP (Mailchimp/Klaviyo) — the original spec's 9 named
  collections didn't include a subscribers table, so this is a clean
  integration point rather than a finished pipe.
- **Product image uploads** in the admin panel take pasted image URLs rather
  than a drag-and-drop uploader — the backend's Cloudinary upload endpoint
  (`POST /api/upload`) is real and working, it's just not wired into a
  dropzone UI yet.
- **"Frequently bought together"** on the product page is approximated via
  the existing related-products endpoint rather than a real
  recommendation/co-purchase model.
- Color variants in the admin product form share one image set rather than
  per-color image arrays (the schema supports per-color images; the admin
  *form* just doesn't expose that level of nesting yet).
- Nothing has been tested against a live MongoDB instance in the environment
  this was built in (no DB available there) — schema validation and the full
  import graph were both verified directly instead. Point it at a real
  `MONGO_URI` and it should come up clean, but it's worth a first smoke test
  on your end.

## Brand identity

Colors, fonts, and the "trace line" motif are all centralized in
`frontend/tailwind.config.js` and `frontend/src/index.css` — if RONVERO's
actual visual identity differs from what's here, that's the one place to
change it site-wide.


#Backend
npm start
#Frontend
npm run dev
ngrok http 5173

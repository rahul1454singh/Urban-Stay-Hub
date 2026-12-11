# Urban Stay Hub

A full-stack accommodation discovery and property management platform built with **React (Vite)**, **Node.js / Express**, and **MongoDB (Mongoose)**.

Visitors can discover verified rental listings (Rooms, Flats, Hostels, Apartments, Houses, and PGs), filter by location, rent, and facilities, view locations on interactive OpenStreetMap maps, save favorites, switch between **English and Nepali**, send property enquiries, report suspicious listings, or message the Admin support team. Property owners can register with email OTP verification, upload identity verification documents, publish and manage listings with multiple photos and map coordinates, and track enquiries from a live dashboard. Administrators have a dedicated control panel to verify owner documents, inspect owner listings, moderate reported properties, and reply to visitor support/scam messages.

---

## Tech Stack

- **Frontend:** React 19, Vite 8, React Router DOM 7, Axios, Leaflet (OpenStreetMap + Nominatim geocoding), `driver.js` (onboarding tour), `react-hot-toast`
- **Backend:** Node.js, Express 5, MongoDB & Mongoose 9, JWT (`jsonwebtoken`), `bcryptjs`, Multer, Nodemailer (SMTP), Cloudinary

---

## What This Project Does (Features)

### 1. Public Discovery, Search, Maps & UX
- **Home Page (`/`):**
  - Hero showcase with city/area search bar and image carousel (`ImageCarousel`)
  - Quick category filter chips (`All`, `Room`, `Flat`, `Hostel`, `Apartment`, `House`, `PG`) plus a **Saved** filter chip
  - Featured available properties grid carousel (`PropertyGridCarousel`) and an Editorial About section (`#about`)
- **Browse & Filter Page (`/properties`):**
  - Search by keyword, city, or address
  - Filter by property type, min/max monthly rent, multi-select facilities (`WiFi`, `Parking`, `Water Supply`, `24/7 Electricity`, `Hot Water`, `Kitchen`, `Laundry`, `Security / CCTV`, `Balcony`, `AC`, `Attached Bathroom`, `Study Table`), availability (`Available` / `All`), and **Saved only**
  - Sort (`newest`, rent low-to-high, rent high-to-low) and server-side pagination
- **Property Details Page (`/properties/:id`):**
  - Multi-image gallery, complete specifications (rooms, bathrooms, area sq. ft., furnishing, preferred tenant), and facilities list
  - Interactive **Leaflet + OpenStreetMap** map (`PropertyMap`) with direct links to open in OpenStreetMap or Google Maps
  - Owner contact card, **Visitor Enquiry Form** (saves enquiry + notifies owner via email), and **Report Listing Modal** (flags suspicious listings for Admin review)
- **Saved Favorites:** Bookmark properties on cards or details pages (`FavoritesContext`, persisted in `localStorage`).
- **Bilingual Support (English / Nepali):** Live `EN` / `ने` language toggle (`LanguageContext` with `src/locales/en.json` and `src/locales/ne.json`) covering UI copy and property options.
- **First-Visit Onboarding Tour:** Interactive spotlight coach-mark tour powered by `driver.js` (`OnboardingTour`) on first visit.
- **Instant Cross-Tab Sync:** Changes to properties, enquiries, and admin messages sync automatically across open browser tabs via `BroadcastChannel`, `localStorage`, and window focus/visibility listeners (`src/utils/propertySync.js`).
- **Footer Contact / Scam Report Modal:** Visitors can contact the Admin support team directly from the site footer (`POST /api/admin/messages`).

### 2. Authentication, OTP & Account Security
- **Owner Registration (`/register`):** Register with full name, email, phone, password, and an optional verification document (`PDF`, `JPG`, `JPEG`, `PNG`, max `5MB`). Verification documents are stored privately outside public static folders.
- **6-Digit Email OTP Verification (`/verify-otp`):** OTP hashes are stored in MongoDB (`Verification` collection) with a **5-minute TTL** (`300s`) and a **60-second resend cooldown**.
- **Login & Persistent Session (`/login`):** JWT-authenticated login (`Authorization: Bearer <token>`) and session restoration (`GET /api/auth/me`).
- **Forgot & Reset Password (`/forgot-password`):** 6-digit email OTP flow to reset forgotten passwords securely.
- **Role-Based Access Control (RBAC):** Distinct `owner` (`ProtectedRoute`) and `admin` (`AdminRoute`) guards, plus strict ownership checks on all property and enquiry mutations.

### 3. Property Management & Image Storage
- **Full Listing CRUD:** Property owners can create, edit, delete, and toggle availability (`Available` / `Unavailable`) from the dashboard.
- **Multi-Image Uploads:** Upload up to **8 images** per property (`JPG`, `JPEG`, `PNG`, `WEBP`, max `5MB` each).
- **Cloudinary + Local Fallback:** When `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` are configured, images upload to Cloudinary under `urban-stay-hub/<ownerFolder>/image`. When omitted in local development, images automatically fall back to `backend/uploads/<ownerFolder>/image/`.
- **Interactive Map Picker (`LocationPickerMap`):** Owners can search addresses via OpenStreetMap Nominatim or click/drag a pin on the map (with fallback coordinates for major Nepal cities).

### 4. Owner Dashboard (`/dashboard`)
- **Overview:** Summary stats for total listings, available listings, and enquiries.
- **My Properties:** Add/edit listings via `PropertyFormModal`, toggle availability, view listing status, and delete properties.
- **Visitor Enquiries Inbox:** View visitor enquiries per property, update status (`new` → `read` → `replied`), and delete enquiries. Live updates via 5s polling and cross-tab sync.
- **Profile & Security:** Update full name/phone, upload or replace verification document, securely preview/download your own uploaded document (`GET /api/auth/document`), and change password.

### 5. Admin Dashboard (`/admin`)
- **Platform Overview:** Live counts for owners, pending/approved/rejected verifications, total/available/flagged properties, enquiries, and total/unread support messages.
- **Owner Management & Document Verification:** Filter owners (`all`, `pending`, `approved`, `rejected`), expand owner rows to inspect all their listed properties and facilities, preview/download private verification documents (`GET /api/admin/owners/:id/document`), and approve/reject/reset verification with an optional admin note.
- **Reported / Flagged Property Moderation:** Review user-submitted reports and **Dismiss**, **Unpublish**, or **Permanently Delete** reported listings.
- **Visitor Support & Scam Messages Inbox:** View messages submitted via the public footer form, mark status (`new`, `read`, `resolved`), send an admin reply (stored in MongoDB and emailed to the visitor via SMTP when configured), or delete messages.

---

## Project Structure

```text
Urban-Stay-Hub/
├── README.md
├── backend/
│   ├── vercel.json                 # Vercel serverless routing config
│   ├── config/
│   │   └── db.js                   # MongoDB connection
│   ├── controllers/
│   │   ├── adminController.js      # Stats, owner verification, moderation, admin messages
│   │   ├── authController.js       # Register, OTP, login, reset password, profile & document
│   │   ├── enquiryController.js    # Visitor enquiries & owner inbox management
│   │   └── propertyController.js   # Public search/filter, owner CRUD, availability, reports
│   ├── middlewares/
│   │   ├── authMiddleware.js       # JWT protect & adminOnly RBAC
│   │   ├── errorHandler.js         # Centralized Express error handler
│   │   └── uploadMiddleware.js     # Multer disk temp uploads & file validation
│   ├── models/
│   │   ├── AdminMessage.js         # Footer support / scam report messages
│   │   ├── Enquiry.js              # Property enquiries
│   │   ├── Owner.js                # Owners & admins + verification status
│   │   ├── Property.js             # Listings, coordinates, images, embedded reports
│   │   └── Verification.js         # 5-minute TTL OTP records
│   ├── routes/
│   │   ├── adminRoutes.js
│   │   ├── authRoutes.js
│   │   ├── enquiryRoutes.js
│   │   └── propertyRoutes.js
│   ├── scripts/
│   │   └── seedAdmin.js            # Admin bootstrap from env vars
│   ├── services/
│   │   ├── cloudinaryService.js    # Cloudinary upload/delete with local fallback
│   │   └── emailService.js         # Nodemailer OTP, enquiry & admin support emails
│   ├── tests/
│   │   └── api.test.js             # End-to-end Node test suite
│   ├── utils/
│   │   ├── documentStorage.js      # Safe private document path handling
│   │   └── generateToken.js        # JWT helper
│   ├── package.json
│   └── server.js                   # Express app entry point
└── frontend/
    ├── public/
    │   ├── favicon.svg
    │   ├── logo.png
    │   └── images/                 # Hero/fallback hostel images
    ├── src/
    │   ├── components/
    │   │   ├── AdminRoute.jsx
    │   │   ├── Footer.jsx
    │   │   ├── LocationPickerMap.jsx
    │   │   ├── OnboardingTour.jsx
    │   │   ├── PropertyCard.jsx
    │   │   ├── PropertyFormModal.jsx
    │   │   ├── PropertyGridCarousel.jsx
    │   │   ├── PropertyMap.jsx
    │   │   └── ProtectedRoute.jsx
    │   ├── constants/
    │   │   └── propertyOptions.js
    │   ├── context/
    │   │   ├── AuthContext.jsx
    │   │   ├── FavoritesContext.jsx
    │   │   └── LanguageContext.jsx
    │   ├── locales/
    │   │   ├── en.json
    │   │   └── ne.json
    │   ├── pages/
    │   │   ├── AdminDashboard.jsx
    │   │   ├── ForgotPassword.jsx
    │   │   ├── Login.jsx
    │   │   ├── OwnerDashboard.jsx
    │   │   ├── Properties.jsx
    │   │   ├── PropertyDetails.jsx
    │   │   ├── Register.jsx
    │   │   └── VerifyOTP.jsx
    │   ├── services/
    │   │   └── api.js              # Axios client & image URL resolver
    │   ├── styles/
    │   │   └── features.css
    │   ├── utils/
    │   │   └── propertySync.js     # Cross-tab BroadcastChannel + storage sync
    │   ├── App.jsx
    │   ├── ImageCarousel.jsx
    │   └── main.jsx
    ├── index.html
    ├── package.json
    ├── vercel.json                 # SPA rewrite rules for Vercel deployment
    └── vite.config.js
```

---

## API Endpoints Reference

Base URL: `<backend-origin>/api`

| Group | Method & Path | Access | Description |
| --- | --- | --- | --- |
| **Health** | `GET /api/health` | Public | API health check |
| **Auth** | `POST /api/auth/register` | Public | Register owner (optional `verificationDocument` upload) & send OTP |
| | `POST /api/auth/verify-otp` | Public | Verify registration OTP and issue JWT |
| | `POST /api/auth/resend-otp` | Public | Resend registration or password-reset OTP |
| | `POST /api/auth/login` | Public | Authenticate owner/admin and return JWT |
| | `POST /api/auth/forgot-password` | Public | Send password reset OTP |
| | `POST /api/auth/reset-password` | Public | Reset password with OTP |
| | `GET /api/auth/me` | Protected | Get logged-in owner/admin profile |
| | `PUT /api/auth/profile` | Protected | Update profile / upload new verification document |
| | `PUT /api/auth/change-password` | Protected | Change account password |
| | `GET /api/auth/document` | Protected | Stream owner's own verification document |
| **Properties** | `GET /api/properties` | Public | Search, filter, sort, and paginate listings |
| | `GET /api/properties/mine` | Protected | List logged-in owner's properties |
| | `GET /api/properties/:id` | Public | Get single property details |
| | `POST /api/properties` | Protected | Create property with up to 8 images |
| | `PUT /api/properties/:id` | Protected | Update property & images |
| | `PATCH /api/properties/:id/availability` | Protected | Toggle `isAvailable` |
| | `DELETE /api/properties/:id` | Protected | Delete property, images, and enquiries |
| | `POST /api/properties/:id/report` | Public | Report a suspicious listing |
| **Enquiries** | `POST /api/enquiries` | Public | Submit visitor enquiry for a property |
| | `GET /api/enquiries/owner` | Protected | List enquiries for logged-in owner |
| | `PATCH /api/enquiries/:id/status` | Protected | Update enquiry status (`new`, `read`, `replied`) |
| | `DELETE /api/enquiries/:id` | Protected | Delete enquiry |
| **Admin** | `POST /api/admin/messages` | Public | Submit visitor support / scam report from footer |
| | `GET /api/admin/stats` | Admin | Platform summary statistics |
| | `GET /api/admin/owners` | Admin | List owners with their properties & facilities |
| | `GET /api/admin/owners/:id/document` | Admin | Stream owner's private verification document |
| | `PATCH /api/admin/owners/:id/verification` | Admin | Approve/reject/reset owner verification |
| | `GET /api/admin/reports` | Admin | List flagged/reported properties |
| | `PATCH /api/admin/reports/:propertyId` | Admin | Moderate report (`dismiss`, `unpublish`, `delete`) |
| | `GET /api/admin/messages` | Admin | List visitor support messages |
| | `PATCH /api/admin/messages/:id` | Admin | Update status / send email reply |
| | `DELETE /api/admin/messages/:id` | Admin | Delete support message |

---

## Running Locally

### 1. Prerequisites
- **Node.js** v18+ (verified on v22)
- **MongoDB** (local MongoDB Server on `127.0.0.1:27017` or a MongoDB Atlas cluster)

### 2. Backend Setup
```bash
cd backend
npm install
```
Create `backend/.env` using the [Environment Variables Reference](#environment-variables-reference) below, then run:
```bash
# Optional: seed the initial admin account manually
npm run seed:admin

# Start backend dev server (port 5000)
npm run dev
```
> **Local fallbacks:**
> - If `SMTP_*` is omitted in development, OTP codes are printed to the backend terminal.
> - If `CLOUDINARY_*` is omitted, property images are stored locally under `backend/uploads/<OwnerFolder>/image/`.

### 3. Frontend Setup
```bash
cd frontend
npm install
```
Create `frontend/.env`:
```env
VITE_API_URL=http://localhost:5000/api
```
Start the Vite dev server (`http://localhost:5173`):
```bash
npm run dev
```

### 4. Tests, Lint & Production Build
```bash
# Backend API & MongoDB integration tests (uses local MongoDB 127.0.0.1:27017)
cd backend
npm test

# Frontend lint & production build
cd frontend
npm run lint
npm run build
```

---

## Environment Variables Reference

### Backend (`backend/.env`)
| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No (default `5000`) | Express server port |
| `NODE_ENV` | No | `development` or `production` |
| `CORS_ORIGIN` | Yes in prod | Comma-separated allowed frontend origins (e.g. `https://your-app.vercel.app`) |
| `MONGODB_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Secret key used to sign JWT tokens |
| `JWT_EXPIRES_IN` | No (default `1d`) | JWT lifetime (e.g. `7d`) |
| `SMTP_HOST` | Recommended | SMTP host (e.g. `smtp.gmail.com`) |
| `SMTP_PORT` | Recommended | SMTP port (e.g. `587` or `465`) |
| `SMTP_SECURE` | Recommended | `true` for port `465`, `false` for `587` |
| `SMTP_USER` | Recommended | SMTP username / email |
| `SMTP_PASS` | Recommended | SMTP password or app password |
| `FROM_EMAIL` | Recommended | Sender email address for OTP, enquiry, and support emails |
| `CLOUDINARY_CLOUD_NAME` | Recommended | Cloudinary cloud name for persistent property images |
| `CLOUDINARY_API_KEY` | Recommended | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Recommended | Cloudinary API secret |
| `ADMIN_EMAIL` | Optional | Auto-seeded admin account email (also receives support alerts) |
| `ADMIN_PASSWORD` | Optional | Auto-seeded admin account password |
| `ADMIN_FULL_NAME` | Optional | Display name for seeded admin (default `Platform Administrator`) |
| `ADMIN_PHONE` | Optional | Phone number for seeded admin (default `+977 9800000000`) |

### Frontend (`frontend/.env`)
| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_URL` | Yes | Backend API base URL (e.g. `https://urban-stay-hub.vercel.app` or `https://urban-stay-hub.vercel.app/api`; `VITE_API_BASE_URL` is also supported) |

---

## Deploying to Vercel (Two Standalone Projects)

Urban Stay Hub is configured to deploy as **two separate standalone Vercel projects** from this single repository:
1. **Backend Project** (`Root Directory: backend`) — Express 5 Serverless API (`backend/vercel.json` → `backend/server.js`)
2. **Frontend Project** (`Root Directory: frontend`) — React + Vite SPA (`frontend/vercel.json`)

### Project 1: Deploy Backend on Vercel (`Root Directory: backend`)
1. Go to [vercel.com](https://vercel.com) → **Add New… → Project** and import `Urban-Stay-Hub`.
2. Set **Root Directory** to `backend` (Framework Preset: **Other**).
3. Add all required **Environment Variables** in Vercel:
   - `NODE_ENV=production`
   - `MONGODB_URI=<your-mongodb-atlas-uri>` (allow network access `0.0.0.0/0` in MongoDB Atlas for Vercel serverless IPs)
   - `JWT_SECRET=<strong-random-secret>`
   - `JWT_EXPIRES_IN=7d`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` *(strongly recommended on Vercel so both property images and owner verification documents persist across serverless cold starts; otherwise local temp files live in `/tmp`)*
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `FROM_EMAIL`
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FULL_NAME`, `ADMIN_PHONE`
   - `CORS_ORIGIN` *(set once your frontend Vercel URL is live, e.g. `https://your-frontend.vercel.app`)*
4. Deploy and verify:
   ```text
   GET https://<your-backend-domain>/
   GET https://<your-backend-domain>/api/health
   # Expected: { "success": true, "status": "ok", "message": "Urban Stay Hub API is running" }
   ```

### Project 2: Deploy Frontend on Vercel (`Root Directory: frontend`)
1. Go to [vercel.com](https://vercel.com) → **Add New… → Project** and import `Urban-Stay-Hub` a second time.
2. Configure **Project Settings**:
   - **Framework Preset:** `Vite`
   - **Root Directory:** `frontend`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add the **Environment Variable** in Vercel:
   - **Name:** `VITE_API_URL`
   - **Value:** `https://<your-backend-domain>` (or `https://<your-backend-domain>/api`)
4. **SPA Routing:** `frontend/vercel.json` is already included (`/(.*) -> /index.html`), so direct visits and page refreshes on `/properties/:id`, `/dashboard`, `/admin`, `/login`, `/register`, `/verify-otp`, and `/forgot-password` work cleanly.
5. Click **Deploy**.

### Step 3: Connect CORS Between Frontend & Backend
1. Copy your deployed **frontend** Vercel URL (for example `https://urban-stay-hub-web.vercel.app`).
2. In your **backend** Vercel project → **Settings → Environment Variables**, set:
   ```env
   CORS_ORIGIN=https://urban-stay-hub-web.vercel.app
   ```
   *(Separate multiple origins with commas if you have a custom domain as well.)*
3. Redeploy the backend project so the updated `CORS_ORIGIN` takes effect.

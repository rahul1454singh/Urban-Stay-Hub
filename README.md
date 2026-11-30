# Urban Stay Hub

A full-stack accommodation discovery and property management platform built with **React (Vite)**, **Node.js / Express**, and **MongoDB (Mongoose)**. Property owners can register, verify their email via OTP, upload verification documents, list and manage rooms/flats/hostels with multiple images and map coordinates, and respond to visitor enquiries. Visitors can browse, search, filter, view properties on an interactive OpenStreetMap map, submit enquiries, and report suspicious listings. Administrators have a dedicated control panel to verify owner documents, view platform statistics, and moderate reported properties.

---

## Features Implemented

### Authentication & Security
- Owner registration with optional verification document upload (PDF/JPG/PNG, max 5MB, stored outside public static directories)
- 6-digit email OTP verification (5-minute MongoDB TTL expiration, 60-second resend cooldown)
- JWT-based login and persistent session (`GET /api/auth/me`)
- **Forgot Password & Reset Password** via 6-digit email OTP
- Authenticated owner profile updates, password change, and secure document download (`GET /api/auth/document`)
- Role-based access control (`owner` vs `admin`) and strict ownership checks on all property & enquiry mutations

### Property Management & Cloud Image Upload
- Create, edit, delete, and toggle availability (`Available` / `Unavailable`) for properties
- Multiple image uploads (up to 8 images per property, JPG/JPEG/PNG/WEBP, max 5MB each)
- **Cloudinary integration** (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`) with automatic local disk fallback (`/uploads/properties/`) when Cloudinary keys are omitted in development
- Interactive **Leaflet + OpenStreetMap** pin picker on the Add/Edit Property form with Nominatim address lookup

### Public Discovery, Search, Maps & Enquiries
- Public Home page with city search bar, hero carousel, and featured available listings
- Full **Browse & Filter** page (`/properties`) supporting keyword/location search, property type, min/max monthly rent, multi-select facilities/amenities, availability filter, sorting, and pagination
- **Property Details** page (`/properties/:id`) with image gallery, complete specs, facilities, interactive OpenStreetMap map + external OpenStreetMap/Google Maps links, owner contact card, visitor enquiry form, and listing report modal
- **Owner Dashboard** (`/dashboard`) with Overview stats, My Properties management, Visitor Enquiries inbox (`new` / `read` / `replied` status tracking), and Profile & Security settings
- **Admin Dashboard** (`/admin`) with platform statistics, secure owner ID document review (Approve / Reject with note), and reported property moderation (Dismiss / Unpublish / Delete)

---

## Project Structure

```text
Urban-Stay-Hub/
├── backend/
│   ├── config/db.js
│   ├── controllers/        # authController, propertyController, enquiryController, adminController
│   ├── middlewares/        # authMiddleware, uploadMiddleware, errorHandler
│   ├── models/             # Owner, Verification, Property, Enquiry
│   ├── routes/             # authRoutes, propertyRoutes, enquiryRoutes, adminRoutes
│   ├── scripts/seedAdmin.js
│   ├── services/           # cloudinaryService, emailService
│   ├── tests/api.test.js
│   ├── utils/              # generateToken, documentStorage
│   └── server.js
└── frontend/
    ├── public/
    ├── src/
    │   ├── components/     # PropertyCard, PropertyFormModal, PropertyMap, LocationPickerMap, ProtectedRoute, AdminRoute, Footer
    │   ├── constants/      # propertyOptions
    │   ├── context/        # AuthContext
    │   ├── pages/          # Properties, PropertyDetails, OwnerDashboard, AdminDashboard, Register, VerifyOTP, Login, ForgotPassword
    │   ├── services/api.js
    │   └── styles/features.css
    └── vite.config.js
```

---

## Running Locally

### 1. Prerequisites
- Node.js (v18+ recommended; verified on v22)
- MongoDB (local MongoDB Server or MongoDB Atlas cluster with your IP whitelisted)

### 2. Backend Setup
```bash
cd backend
npm install
```
Create `backend/.env` using the Environment Variables Reference below and set your `MONGODB_URI`, `JWT_SECRET`, and (optionally) SMTP, Cloudinary, and initial Admin credentials:
```bash
# Optional: seed the admin account manually
npm run seed:admin

# Start backend dev server (port 5000)
npm run dev
```
> **Note:** If `SMTP_*` is not configured, OTP codes are logged to the backend terminal for local testing. If `CLOUDINARY_*` is not configured, property images are stored locally under `backend/uploads/<OwnerFolder>/image/`.

### 3. Frontend Setup
```bash
cd frontend
npm install
```
Create `frontend/.env` with `VITE_API_BASE_URL=http://localhost:5000/api`, then start the dev server:
```bash
npm run dev
```
The frontend dev server runs on `http://localhost:5173`.

### 4. Running Tests & Production Build
```bash
# Backend end-to-end API & MongoDB tests (uses local MongoDB 127.0.0.1:27017)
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
| `CORS_ORIGIN` | Recommended in prod | Comma-separated allowed frontend origins (e.g. `https://your-app.vercel.app`) |
| `MONGODB_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Secret key used to sign JWT tokens |
| `JWT_EXPIRES_IN` | No (default `1d`) | JWT lifetime (e.g. `7d`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `FROM_EMAIL` | Recommended | SMTP credentials for OTP and enquiry notification emails |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Recommended | Cloudinary credentials for persistent cloud property image storage |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FULL_NAME`, `ADMIN_PHONE` | Optional | Initial admin account auto-seeded on startup / via `npm run seed:admin` |

### Frontend (`frontend/.env`)
| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Yes | Backend API URL ending with `/api` (e.g. `http://localhost:5000/api`) |

---

## Deployment Guide

### Backend (Render / Railway / Fly.io)
1. Deploy the `backend/` folder with start command `npm start` (`node server.js`).
2. Add all production environment variables listed in the Environment Variables Reference above, including:
   - `MONGODB_URI` (MongoDB Atlas connection string with network access allowed for your host)
   - `JWT_SECRET`
   - `CORS_ORIGIN` set to your deployed frontend URL
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (essential in serverless/ephemeral filesystems so uploaded property images persist across restarts)
   - `SMTP_*` and `ADMIN_*`
3. Verify `GET https://<your-backend-domain>/api/health` returns `{ "success": true }`.

### Frontend (Vercel / Netlify)
1. Deploy the `frontend/` folder with build command `npm run build` and output directory `dist`.
2. Set `VITE_API_BASE_URL=https://<your-backend-domain>/api`.
3. Configure SPA fallback rewrite (`/* -> /index.html`) so direct visits to `/properties/:id`, `/dashboard`, or `/admin` resolve cleanly.

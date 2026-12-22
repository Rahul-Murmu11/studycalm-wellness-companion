# Security Review & Pre-Deploy Audit Checklist

Use this checklist before every push to GitHub or production deployment on Vercel.
Target: **0 Critical** and **0 High** security vulnerabilities.

## Capstone Security Controls (6 Core Checks)

- [x] **1. Secrets & Environment Hygiene**
  - No hardcoded MongoDB URIs, JWT secrets, or AI API keys in source files.
  - `.env` is excluded via `.gitignore`; `.env.example` holds placeholder keys only.
  - Verified secrets are injected via Vercel Project Settings → Environment Variables.

- [x] **2. Authentication & Password Security**
  - Passwords hashed with `bcryptjs` using **10 salt rounds** and bounded at 128 chars to prevent CPU DoS.
  - `User` schema sets `password: { select: false }` and strips `password` in `toJSON` / `toObject`.
  - JWT signed & verified strictly with `HS256`; expired/missing/tampered tokens return `401`.
  - Generic login error (`"Invalid email or password."`) prevents user enumeration.

- [x] **3. Strict Per-User Data Isolation (IDOR Prevention)**
  - `req.user.id` is derived exclusively from the verified JWT—never from `req.body` or query params.
  - `GET /api/journal`, `POST /api/journal`, `DELETE /api/journal/:id`, `GET /api/wellness/trends`, and `POST /api/wellness/analyze` all enforce `{ user: req.user.id }`.
  - Deleting another user's entry returns `404` without leaking ownership metadata.

- [x] **4. XSS & Content Security Policy (CSP)**
  - All user-generated reflections, tags, AI outputs, and helpline fields render with `textContent` / safe DOM APIs (zero raw `innerHTML`).
  - External helpline links validate `http:` / `https:` protocol and use `rel="noopener noreferrer"`.
  - `helmet()` sets strict CSP (`script-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`); mirrored in `vercel.json` for static CDN assets.
  - No inline `<script>` or inline event handlers in `public/index.html`.

- [x] **5. CORS, Rate Limiting & Payload Safety**
  - Strict CORS allowlist driven by `process.env.ALLOWED_ORIGIN` (allows `localhost:5000` in dev only).
  - `express-rate-limit` guards `/api/auth/*` (25 req / 15 min) and `/api/wellness/analyze` (15 req / 15 min).
  - `app.set('trust proxy', 1)` enabled for accurate client IPs behind Vercel's proxy.
  - JSON body capped at `100kb`; all inputs validated for type, range, enum, and max length.

- [x] **6. Safe Error Handling & Dependency Audit**
  - Centralized `errorHandler` never leaks stack traces, database URIs, or internal env values.
  - Mongoose `bufferCommands: false` + `connectDB()` middleware returns clean `503` instead of timing out.
  - `npm audit` executed with **0 Critical** and **0 High** vulnerabilities.
  - Deterministic `distressGuard.js` runs server-side independently of the LLM API.

## Quick Verification Commands

```bash
# Audit dependencies for Critical/High flaws
npm audit --audit-level=high

# Verify no real .env files are staged for Git
git status
```

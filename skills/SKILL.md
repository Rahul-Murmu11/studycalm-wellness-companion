# StudyCalm — AI Development & Safety Skill (`SKILL.md`)

## 1. Role & Project Context
- **Application:** **StudyCalm** — AI Student Wellness & Exam-Stress Companion.
- **Purpose:** Give college students facing exam burnout a private, authenticated mood journal, stress-trend visualization dashboard, non-clinical AI stress-pattern reflection, and immediate access to verified crisis/counseling helplines.
- **Target Users:** College and university students preparing for midterms, finals, labs, and project deadlines.
- **Technology Stack:**
  - **Backend:** Node.js, Express.js, MongoDB Atlas (Mongoose), `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, `express-rate-limit`, `dotenv`.
  - **AI Layer:** Server-side REST integration with Gemini API (default) or OpenAI API via `AI_API_KEY`, paired with a deterministic rule-based fallback.
  - **Frontend:** Vanilla HTML5, CSS3, and JavaScript inside `public/` with native HiDPI `<canvas>` charts (no React, Vue, Angular, Bootstrap, or Tailwind).
  - **Deployment:** Vercel (serverless Node.js function exporting the Express app) + MongoDB Atlas.

---

## 2. Architecture & Coding Standards

### Serverless-Safe Repository Layout
- `api/index.js` — Re-exports the Express app from `server.js` for Vercel serverless execution.
- `server.js` — Configures security middleware, CORS, rate limiting, cached DB middleware, static hosting, and centralized error handling. Calls `app.listen(PORT)` **only** when `require.main === module`.
- `config/db.js` — Implements a `global.mongoose` cached connection with `bufferCommands: false`, `serverSelectionTimeoutMS: 5000`, and `maxPoolSize: 10`.
- `models/` — Mongoose schemas (`User`, `JournalEntry`) with strict validation and compound indexes (`{ user: 1, createdAt: -1 }`).
- `controllers/` — Thin, focused business logic handlers for auth, journal CRUD, and wellness analytics.
- `routes/` — Express routers binding authentication middleware and targeted rate limiters.
- `middleware/` — JWT verification (`authMiddleware.js`) and safe error serialization (`errorMiddleware.js`).
- `services/` — External LLM integration + fallback (`aiService.js`) and deterministic safety checks (`distressGuard.js`).
- `public/` — Zero-framework responsive frontend using **relative `/api/...` paths** (never hardcoded `http://localhost:5000`).

### API & Error-Handling Conventions
- Every `/api/*` route that accesses MongoDB sits behind async `connectDB()` middleware that returns `503 Service Unavailable` cleanly if Atlas is unreachable.
- `/api/health` and `/api/wellness/helplines` remain reachable even during a database outage so uptime probes and crisis resources never fail closed.
- Centralized `errorHandler` maps Mongoose `CastError`, `ValidationError`, duplicate key `11000`, JWT errors, malformed JSON, and CORS rejections to clean HTTP status codes without leaking stack traces or connection strings.

### Vanilla UI Rules
- All user-generated journal content, tags, and AI outputs **must** be rendered via `document.createElement` and `textContent`—never raw `innerHTML`.
- No inline `<script>` tags or inline event handlers (`onclick=...`), keeping strict CSP (`script-src 'self'`) valid.
- Charts are rendered on native `<canvas>` with `devicePixelRatio` scaling and responsive resize redraws.

---

## 3. AI Prompting & Guardrail Rules

### Privacy-First Prompt Structure
- Send only anonymized numeric/text summaries of the user's **last 10 entries** (`date`, `mood`, `stressLevel`, `studyHours`, `tags`, `distressFlag`, truncated `reflection`).
- **Never** send student names, email addresses, passwords, or database IDs to any external LLM provider.

### Required JSON Output Schema
Every AI response (live LLM or deterministic fallback) must conform to:
```json
{
  "patterns": ["2 to 4 concise, data-grounded observations"],
  "routines": ["3 to 4 realistic, actionable study-break and coping routines"],
  "disclaimer": "Non-clinical wellness disclaimer",
  "source": "ai | fallback",
  "generatedAt": "ISO-8601 timestamp"
}
```

### Mandatory Safety Guardrails
1. **Deterministic Distress Detection (`services/distressGuard.js`):**
   - Never rely solely on an LLM to detect self-harm or crisis language.
   - Run word-boundary regex pattern matching server-side on every `POST /api/journal` submission.
   - If matched, persist `distressFlag: true`, return `showHelplines: true` with verified contacts (**Tele-MANAS `14416`**, **988**, **Crisis Text Line**, **Find A Helpline**, campus counseling placeholder), and display the persistent dashboard Safety Banner.
2. **Non-Clinical Boundary:**
   - Every AI analysis must carry a visible disclaimer clarifying that insights are wellness suggestions for study habits—never medical advice, therapy, or clinical diagnosis.
3. **Graceful Deterministic Fallback:**
   - If `AI_API_KEY` is missing, a placeholder, rate-limited, times out (12s abort), or returns malformed JSON, `aiService.js` seamlessly returns a data-driven rule-based analysis computed from the student's actual check-ins.

---

## 4. Security & Verification Rules
1. **No Hardcoded Secrets:** All secrets (`MONGO_URI`, `JWT_SECRET`, `AI_API_KEY`, `ALLOWED_ORIGIN`) come exclusively from `process.env`. Only placeholder values appear in `.env.example`.
2. **Authentication & Passwords:** `bcryptjs` with **10 salt rounds**; `password` uses `select: false` and `toJSON` deletion so hashes never leak. JWTs use explicit `HS256` verification.
3. **Strict Per-User Isolation:** Every `JournalEntry` query, aggregation, and deletion **must** filter by `req.user.id` derived solely from the verified JWT—never from request body or URL params. Cross-user deletes return `404` without confirming resource existence.
4. **Hardened Headers & Origin Control:** `helmet()` with explicit CSP (mirrored in `vercel.json` for static files), strict `cors()` allowlist driven by `ALLOWED_ORIGIN`, and `app.set('trust proxy', 1)` for accurate rate limiting on Vercel.
5. **Abuse Prevention:** `express-rate-limit` on `/api/auth/*` and `/api/wellness/analyze` (per-user keyed).
6. **Dependency Audit:** Run `npm install` and `npm audit` before every release; resolve all **Critical** and **High** vulnerabilities.

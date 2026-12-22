```markdown
# StudyCalm

A full-stack mood journal and exam-stress companion built with Node.js, Express, MongoDB Atlas, and vanilla HTML/CSS/JS, designed for Vercel serverless deployment.

## Features

- JWT authentication (`bcryptjs` + `jsonwebtoken`) with user-scoped journal CRUD and filtering.
- Stress trend and mood distribution charts using HTML5 `<canvas>`.
- AI stress-pattern analysis (Gemini/OpenAI via `AI_API_KEY`) with a rule-based fallback.
- Keyword-based distress guard (`services/distressGuard.js`) with crisis helpline links (Tele-MANAS `14416`, `988`, Crisis Text Line, Find A Helpline).

## Tech Stack

- **Backend:** Node.js, Express, Mongoose (MongoDB Atlas)
- **Security & Config:** `helmet`, `cors`, `express-rate-limit`, `dotenv`
- **Frontend:** Vanilla HTML, CSS, JS (`public/`)
- **Deployment:** Vercel Serverless Functions (`api/index.js`)

## Project Structure

```text
├── api/index.js          # Vercel entry point
├── config/db.js          # Cached MongoDB connection
├── controllers/          # Auth, journal, and wellness handlers
├── middleware/           # Auth and error middleware
├── models/               # User and JournalEntry schemas
├── routes/               # API route definitions
├── services/             # aiService.js and distressGuard.js
├── public/               # Static frontend files
├── skills/               # SKILL.md and security-review.md
└── server.js             # Express app

```

## Setup

1. Install dependencies:
```bash
npm install

```


2. Copy `.env.example` to `.env` and set `MONGO_URI`, `JWT_SECRET`, `ALLOWED_ORIGIN`, and optional `AI_API_KEY`.
3. Start the server:
```bash
npm start

```


Open `http://localhost:5000`.

## Deployment

Push to GitHub, import into Vercel, configure environment variables (`MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `ALLOWED_ORIGIN`, `NODE_ENV`, optional `AI_API_KEY`), and verify `/api/health`.

## Disclaimer

Non-clinical wellness tool only—not medical advice. In a crisis, contact Tele-MANAS (`14416` / `1-800-891-4416`), `988`, or [findahelpline.com](https://findahelpline.com/).

```

```
require('dotenv').config();

const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

const { connectDB, getDBStatus } = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const journalRoutes = require('./routes/journalRoutes');
const wellnessRoutes = require('./routes/wellnessRoutes');
const errorHandler = require('./middleware/errorMiddleware');

const app = express();
const isProduction = process.env.NODE_ENV === 'production';

// Trust first proxy (required on Vercel for accurate client IPs in rate limiting)
app.set('trust proxy', 1);

// Secure HTTP headers with tailored Content Security Policy
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: isProduction ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

// Build strict CORS allowlist from ALLOWED_ORIGIN
const configuredOrigins = (process.env.ALLOWED_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const devOrigins = ['http://localhost:5000', 'http://127.0.0.1:5000'];

const allowedOrigins = new Set(
  isProduction ? configuredOrigins : [...configuredOrigins, ...devOrigins]
);

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / non-browser requests with no Origin header
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.has(normalized)) {
        return callback(null, true);
      }
      return callback(new Error('CORS_NOT_ALLOWED'));
    },
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false,
    maxAge: 600,
  })
);

// Parse JSON with safe size ceiling
app.use(express.json({ limit: '100kb' }));

// Rate limit auth routes to deter brute-force attacks
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
  },
});

// Lightweight health check (does not block on DB)
app.get('/api/health', (_req, res) => {
  return res.status(200).json({
    status: 'ok',
    service: 'StudyCalm API',
    database: getDBStatus(),
    timestamp: new Date().toISOString(),
  });
});

// Public helplines remain reachable even if MongoDB is temporarily unreachable
app.get('/api/wellness/helplines', (req, res, next) => {
  const { getHelplinesList } = require('./controllers/wellnessController');
  try {
    return getHelplinesList(req, res);
  } catch (error) {
    return next(error);
  }
});

// Ensure cached MongoDB connection is ready before hitting DB-backed API routes
app.use('/api', async (_req, res, next) => {
  try {
    await connectDB();
    return next();
  } catch (error) {
    console.error('[db] Connection unavailable:', error.message);
    return res.status(503).json({
      message: 'Database service is temporarily unavailable. Please try again shortly.',
    });
  }
});

// API Routes
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/journal', journalRoutes);
app.use('/api/wellness', wellnessRoutes);

// 404 handler for unknown API routes
app.use('/api', (_req, res) => {
  return res.status(404).json({ message: 'API endpoint not found.' });
});

// Serve vanilla frontend static assets from public/
const publicDir = path.join(__dirname, 'public');
app.use(express.static(publicDir, { extensions: ['html'] }));

// SPA fallback for non-API GET routes
app.get('*', (req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api')) {
    return next();
  }
  return res.sendFile(path.join(publicDir, 'index.html'));
});

// Centralized error handler (no stack traces leaked)
app.use(errorHandler);

// Listen only when executed directly (local dev), NOT when imported by Vercel
if (require.main === module) {
  const PORT = Number(process.env.PORT) || 5000;
  connectDB()
    .then(() => {
      console.log('[db] Connected to MongoDB.');
    })
    .catch((err) => {
      console.warn('[db] Initial connection pending (will retry per request):', err.message);
    });

  app.listen(PORT, () => {
    console.log(`StudyCalm server running at http://localhost:${PORT}`);
  });
}

module.exports = app;

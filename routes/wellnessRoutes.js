const express = require('express');
const rateLimit = require('express-rate-limit');
const authMiddleware = require('../middleware/authMiddleware');
const {
  getTrends,
  analyzeWellness,
  getHelplinesList,
} = require('../controllers/wellnessController');

const router = express.Router();

// Strict limiter on AI analysis to prevent quota abuse
const analyzeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Too many analysis requests. Please wait a few minutes and try again.',
  },
  keyGenerator: (req) => (req.user && req.user.id ? `user:${req.user.id}` : req.ip),
});

// Publicly accessible verified crisis resources so help is never gated behind login
router.get('/helplines', getHelplinesList);

// Authenticated wellness endpoints
router.get('/trends', authMiddleware, getTrends);
router.post('/analyze', authMiddleware, analyzeLimiter, analyzeWellness);

module.exports = router;

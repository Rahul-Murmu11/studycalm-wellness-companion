const jwt = require('jsonwebtoken');

/**
 * Verifies the Bearer JWT token and attaches req.user = { id }.
 * Always fails closed (401 on invalid/missing/expired tokens).
 */
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      message: 'Authentication required. Please log in.',
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      message: 'Authentication token is missing.',
    });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret || secret.trim().length < 16) {
    console.error('[authMiddleware] JWT_SECRET is missing or too short.');
    return res.status(500).json({
      message: 'Server authentication configuration error.',
    });
  }

  try {
    const decoded = jwt.verify(token, secret, { algorithms: ['HS256'] });
    if (!decoded || !decoded.id) {
      return res.status(401).json({
        message: 'Invalid authentication token.',
      });
    }

    req.user = { id: String(decoded.id) };
    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        message: 'Your session has expired. Please log in again.',
      });
    }
    return res.status(401).json({
      message: 'Invalid authentication token.',
    });
  }
}

module.exports = authMiddleware;

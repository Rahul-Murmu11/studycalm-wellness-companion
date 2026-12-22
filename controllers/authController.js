const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signToken(userId) {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.trim().length < 16) {
    const err = new Error('Server authentication configuration error.');
    err.statusCode = 500;
    throw err;
  }

  return jwt.sign({ id: String(userId) }, secret, {
    algorithm: 'HS256',
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });
}

function sanitizeUserResponse(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
  };
}

/**
 * POST /api/auth/register
 */
async function register(req, res, next) {
  try {
    const { name, email, password } = req.body || {};

    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
      return res.status(400).json({
        message: 'Please enter a name between 2 and 80 characters.',
      });
    }

    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim().toLowerCase())) {
      return res.status(400).json({
        message: 'Please enter a valid email address.',
      });
    }

    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters long.',
      });
    }

    if (password.length > 128) {
      return res.status(400).json({
        message: 'Password cannot exceed 128 characters.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail }).lean();
    if (existing) {
      return res.status(409).json({
        message: 'An account with this email already exists.',
      });
    }

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
    });

    const token = signToken(user._id);

    return res.status(201).json({
      message: 'Account created successfully.',
      token,
      user: sanitizeUserResponse(user),
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).json({
        message: 'An account with this email already exists.',
      });
    }
    return next(error);
  }
}

/**
 * POST /api/auth/login
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({
        message: 'Email and password are required.',
      });
    }

    if (password.length > 128) {
      return res.status(401).json({
        message: 'Invalid email or password.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user) {
      return res.status(401).json({
        message: 'Invalid email or password.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        message: 'Invalid email or password.',
      });
    }

    const token = signToken(user._id);

    return res.status(200).json({
      message: 'Logged in successfully.',
      token,
      user: sanitizeUserResponse(user),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/auth/me (protected)
 */
async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.user.id).select('name email createdAt').lean();
    if (!user) {
      return res.status(404).json({ message: 'User account not found.' });
    }
    return res.status(200).json({
      user: sanitizeUserResponse(user),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  register,
  login,
  getMe,
};

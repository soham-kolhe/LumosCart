import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import generateToken from '../utils/generateToken.js';

const formatSafeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
});

/**
 * POST /api/auth/register
 * Public user registration. Always assigns role='user' regardless of client input.
 */
export const register = async (req, res, next) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return next(new AppError('Please provide name, email, and password.', 400));
  }

  if (typeof password !== 'string' || password.length < 6) {
    return next(new AppError('Password must be at least 6 characters long.', 400));
  }

  const normalizedEmail = String(email).toLowerCase().trim();
  const existingUser = await User.findOne({ email: normalizedEmail });

  if (existingUser) {
    return next(new AppError('An account with this email already exists.', 409));
  }

  // Explicitly force role='user'; never trust a role supplied in req.body
  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    password,
    role: 'user',
  });

  const token = generateToken(user._id);

  return res.status(201).json({
    status: 'success',
    token,
    user: formatSafeUser(user),
  });
};

/**
 * POST /api/auth/login
 * Authenticate an existing user and return a signed JWT.
 */
export const login = async (req, res, next) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return next(new AppError('Please provide email and password.', 400));
  }

  const normalizedEmail = String(email).toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user || !(await user.comparePassword(String(password)))) {
    return next(new AppError('Invalid email or password.', 401));
  }

  const token = generateToken(user._id);

  return res.status(200).json({
    status: 'success',
    token,
    user: formatSafeUser(user),
  });
};

/**
 * GET /api/auth/me
 * Return the currently authenticated user's profile.
 */
export const getMe = async (req, res) => {
  return res.status(200).json({
    status: 'success',
    user: formatSafeUser(req.user),
  });
};

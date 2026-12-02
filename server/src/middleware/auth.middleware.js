import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';

/**
 * Verify Bearer JWT from Authorization header and attach the current user
 * loaded from MongoDB to req.user.
 */
export const protect = async (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError('Authentication required. Please provide a Bearer token.', 401));
  }

  const token = authHeader.split(' ')[1];
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    return next(new Error('JWT_SECRET is not defined in environment variables.'));
  }

  // jwt.verify throws JsonWebTokenError / TokenExpiredError, handled in errorHandler
  const decoded = jwt.verify(token, secret);

  const user = await User.findById(decoded.id).select('-password');
  if (!user) {
    return next(new AppError('The user belonging to this token no longer exists.', 401));
  }

  req.user = user;
  return next();
};

/**
 * Restrict route access to users whose database role is included in allowedRoles.
 */
export const authorize = (...allowedRoles) => {
  return (req, _res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(new AppError('Forbidden: you do not have permission to perform this action.', 403));
    }

    return next();
  };
};

import jwt from 'jsonwebtoken';

/**
 * Generate a signed JWT for the given user ID.
 * Uses JWT_SECRET and JWT_EXPIRES_IN from environment variables.
 */
const generateToken = (userId) => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error('JWT_SECRET is not defined in environment variables.');
  }

  return jwt.sign({ id: userId }, secret, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

export default generateToken;

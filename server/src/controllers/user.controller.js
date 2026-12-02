import mongoose from 'mongoose';
import User, { USER_ROLES } from '../models/User.js';
import AppError from '../utils/AppError.js';

/**
 * GET /api/users
 * Admin only: list all users without password fields.
 */
export const getUsers = async (_req, res) => {
  const users = await User.find().select('-password').sort({ createdAt: -1 });

  return res.status(200).json({
    status: 'success',
    count: users.length,
    users,
  });
};

/**
 * PATCH /api/users/:id/role
 * Admin only: update a user's role (admin, sales, or user).
 * Prevents an administrator from changing their own role.
 */
export const updateUserRole = async (req, res, next) => {
  const { id } = req.params;
  const { role } = req.body;

  if (!mongoose.isValidObjectId(id)) {
    return next(new AppError('Invalid user ID.', 400));
  }

  if (!role || !USER_ROLES.includes(role)) {
    return next(new AppError(`Invalid role. Allowed roles: ${USER_ROLES.join(', ')}.`, 400));
  }

  if (req.user._id.toString() === id) {
    return next(new AppError('Administrators cannot change their own role.', 400));
  }

  const user = await User.findByIdAndUpdate(
    id,
    { role },
    { returnDocument: 'after', runValidators: true },
  ).select('-password');

  if (!user) {
    return next(new AppError('User not found.', 404));
  }

  return res.status(200).json({
    status: 'success',
    user,
  });
};

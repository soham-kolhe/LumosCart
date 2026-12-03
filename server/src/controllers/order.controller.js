import mongoose from 'mongoose';
import Order, { ORDER_STATUSES } from '../models/Order.js';
import AppError from '../utils/AppError.js';

const getAllowedNextStatuses = (order) => {
  const isFulfillable =
    order.paymentStatus === 'paid' && order.inventoryStatus === 'deducted';

  switch (order.orderStatus) {
    case 'pending_payment':
      return ['cancelled'];
    case 'processing':
      return isFulfillable ? ['shipped', 'cancelled'] : ['cancelled'];
    case 'shipped':
      return isFulfillable ? ['delivered'] : [];
    case 'refund_required':
      return ['cancelled'];
    case 'delivered':
    case 'cancelled':
    default:
      return [];
  }
};

/**
 * GET /api/orders
 * Role-scoped order listing:
 * - admin: all orders
 * - sales: orders containing at least one item owned by the seller
 * - user: only their own orders
 */
export const getOrders = async (req, res) => {
  let filter = {};

  if (req.user.role === 'user') {
    filter = { user: req.user._id };
  } else if (req.user.role === 'sales') {
    filter = { 'items.seller': req.user._id };
  }

  const orders = await Order.find(filter)
    .populate('user', 'name email role')
    .sort({ createdAt: -1 });

  return res.status(200).json({
    status: 'success',
    count: orders.length,
    orders,
  });
};

/**
 * GET /api/orders/:id
 * Fetch a single order enforcing role & ownership rules.
 */
export const getOrderById = async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return next(new AppError('Invalid order ID.', 400));
  }

  const order = await Order.findById(id).populate('user', 'name email role');
  if (!order) {
    return next(new AppError('Order not found.', 404));
  }

  if (req.user.role === 'user') {
    if (!order.user || order.user._id.toString() !== req.user._id.toString()) {
      return next(new AppError('Forbidden: you can only view your own orders.', 403));
    }
  } else if (req.user.role === 'sales') {
    const containsSellerItem = order.items.some(
      (item) => item.seller.toString() === req.user._id.toString(),
    );
    if (!containsSellerItem) {
      return next(new AppError('Forbidden: this order does not contain your products.', 403));
    }
  }

  return res.status(200).json({
    status: 'success',
    order,
  });
};

/**
 * PATCH /api/orders/:id/status
 * Admin only: update orderStatus following strict payment, inventory, and state rules.
 */
export const updateOrderStatus = async (req, res, next) => {
  const { id } = req.params;
  const { orderStatus } = req.body;

  if (!mongoose.isValidObjectId(id)) {
    return next(new AppError('Invalid order ID.', 400));
  }

  if (!orderStatus || !ORDER_STATUSES.includes(orderStatus)) {
    return next(
      new AppError(`Invalid orderStatus. Allowed values: ${ORDER_STATUSES.join(', ')}.`, 400),
    );
  }

  const order = await Order.findById(id);
  if (!order) {
    return next(new AppError('Order not found.', 404));
  }

  if (orderStatus === 'shipped') {
    if (
      order.paymentStatus !== 'paid' ||
      order.inventoryStatus !== 'deducted' ||
      order.orderStatus !== 'processing'
    ) {
      return next(
        new AppError(
          'Cannot mark order as shipped unless payment is paid, inventory is deducted, and orderStatus is processing.',
          400,
        ),
      );
    }
  }

  const allowedNext = getAllowedNextStatuses(order);
  if (!allowedNext.includes(orderStatus)) {
    return next(
      new AppError(
        `Cannot transition order from "${order.orderStatus}" to "${orderStatus}" (payment: ${order.paymentStatus}, inventory: ${order.inventoryStatus}).`,
        400,
      ),
    );
  }

  order.orderStatus = orderStatus;
  await order.save();
  await order.populate('user', 'name email role');

  return res.status(200).json({
    status: 'success',
    order,
  });
};

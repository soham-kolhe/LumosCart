import crypto from 'node:crypto';
import { getRazorpayConfig } from '../config/razorpay.js';
import Cart from '../models/Cart.js';
import Order from '../models/Order.js';
import AppError from '../utils/AppError.js';

/**
 * POST /api/payment/create-order
 * Authenticated: validate cart & stock, compute total in paise on the server,
 * create a Razorpay INR order, and persist a local pending Order.
 */
export const createPaymentOrder = async (req, res, next) => {
  const cart = await Cart.findOne({ user: req.user._id }).populate(
    'items.product',
    'name price imageUrl stock seller',
  );

  const validItems = cart ? cart.items.filter((item) => item.product !== null) : [];
  if (validItems.length === 0) {
    return next(new AppError('Cannot checkout with an empty cart.', 400));
  }

  let totalAmountPaise = 0;
  const orderItems = [];

  for (const item of validItems) {
    const { product, quantity } = item;

    if (product.stock <= 0) {
      return next(new AppError(`Product "${product.name}" is out of stock.`, 400));
    }

    if (quantity > product.stock) {
      return next(
        new AppError(
          `Insufficient stock for "${product.name}" (${product.stock} available).`,
          400,
        ),
      );
    }

    const unitPricePaise = Math.round(Number(product.price) * 100);
    if (!Number.isInteger(unitPricePaise) || unitPricePaise < 1) {
      return next(new AppError(`Invalid price for product "${product.name}".`, 400));
    }

    totalAmountPaise += unitPricePaise * quantity;
    orderItems.push({
      product: product._id,
      seller: product.seller,
      name: product.name,
      imageUrl: product.imageUrl,
      unitPricePaise,
      quantity,
    });
  }

  const rzp = getRazorpayConfig();
  if (!rzp) {
    return next(new AppError('Razorpay payment service is not configured on the server.', 503));
  }

  const razorpayOrder = await rzp.client.orders.create({
    amount: totalAmountPaise,
    currency: 'INR',
    receipt: `lc_${req.user._id.toString().slice(-8)}_${Date.now()}`,
  });

  const order = await Order.create({
    user: req.user._id,
    items: orderItems,
    totalAmountPaise,
    currency: 'INR',
    razorpayOrderId: razorpayOrder.id,
    paymentStatus: 'pending',
    orderStatus: 'processing',
  });

  return res.status(201).json({
    status: 'success',
    razorpayOrderId: razorpayOrder.id,
    orderId: order._id,
    keyId: rzp.keyId,
    amount: totalAmountPaise,
    currency: 'INR',
  });
};

/**
 * POST /api/payment/verify
 * Authenticated: verify Razorpay HMAC SHA-256 signature using timing-safe comparison,
 * atomically mark the pending order as paid, and clear the user's cart.
 */
export const verifyPayment = async (req, res, next) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return next(
      new AppError(
        'razorpay_order_id, razorpay_payment_id, and razorpay_signature are required.',
        400,
      ),
    );
  }

  const order = await Order.findOne({
    razorpayOrderId: String(razorpay_order_id).trim(),
    user: req.user._id,
  });

  if (!order) {
    return next(new AppError('Order not found.', 404));
  }

  // Idempotent handling if already paid
  if (order.paymentStatus === 'paid') {
    if (order.razorpayPaymentId === String(razorpay_payment_id).trim()) {
      return res.status(200).json({
        status: 'success',
        message: 'Payment already verified.',
        order,
      });
    }
    return next(new AppError('Order has already been paid.', 409));
  }

  if (order.paymentStatus === 'failed') {
    return next(new AppError('This order payment has failed and cannot be verified.', 400));
  }

  const rzp = getRazorpayConfig();
  if (!rzp) {
    return next(new AppError('Razorpay payment service is not configured on the server.', 503));
  }

  const paymentIdStr = String(razorpay_payment_id).trim();
  const expectedSignature = crypto
    .createHmac('sha256', rzp.keySecret)
    .update(`${order.razorpayOrderId}|${paymentIdStr}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  const receivedBuf = Buffer.from(String(razorpay_signature).trim(), 'utf8');

  const isSignatureValid =
    expectedBuf.length === receivedBuf.length &&
    crypto.timingSafeEqual(expectedBuf, receivedBuf);

  if (!isSignatureValid) {
    return next(new AppError('Invalid payment signature.', 400));
  }

  // Atomic conditional update prevents race conditions on concurrent callbacks
  const updatedOrder = await Order.findOneAndUpdate(
    {
      _id: order._id,
      user: req.user._id,
      paymentStatus: 'pending',
    },
    {
      $set: {
        paymentStatus: 'paid',
        razorpayPaymentId: paymentIdStr,
      },
    },
    { returnDocument: 'after' },
  );

  if (!updatedOrder) {
    const latestOrder = await Order.findById(order._id);
    if (
      latestOrder?.paymentStatus === 'paid' &&
      latestOrder.razorpayPaymentId === paymentIdStr
    ) {
      return res.status(200).json({
        status: 'success',
        message: 'Payment already verified.',
        order: latestOrder,
      });
    }
    return next(new AppError('Order payment could not be finalized.', 409));
  }

  // Clear the user's cart only after verified payment
  await Cart.findOneAndUpdate({ user: req.user._id }, { items: [] });

  return res.status(200).json({
    status: 'success',
    message: 'Payment verified successfully.',
    order: updatedOrder,
  });
};

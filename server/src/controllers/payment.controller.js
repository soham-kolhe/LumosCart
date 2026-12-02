import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { getRazorpayConfig } from '../config/razorpay.js';
import Cart from '../models/Cart.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import AppError from '../utils/AppError.js';

class InsufficientStockError extends Error {
  constructor(item) {
    super(`Insufficient stock for "${item.name}"`);
    this.name = 'InsufficientStockError';
    this.item = item;
  }
}

const formatIdempotentPaidResponse = (res, order) => {
  if (order.orderStatus === 'refund_required') {
    return res.status(200).json({
      status: 'success',
      requiresManualReview: true,
      message:
        'Payment already verified; order requires manual review and refund due to insufficient stock.',
      order,
    });
  }

  return res.status(200).json({
    status: 'success',
    requiresManualReview: false,
    message: 'Payment already verified.',
    order,
  });
};

const syncCartWithPurchasedItems = async (userId, orderItems, session) => {
  const cart = await Cart.findOne({ user: userId }).session(session);
  if (!cart || cart.items.length === 0) {
    return;
  }

  const purchasedByProductId = new Map();
  for (const item of orderItems) {
    const key = item.product.toString();
    purchasedByProductId.set(key, (purchasedByProductId.get(key) || 0) + item.quantity);
  }

  const nextItems = [];
  for (const cartItem of cart.items) {
    const key = cartItem.product.toString();
    const purchasedQty = purchasedByProductId.get(key) || 0;

    if (purchasedQty <= 0) {
      nextItems.push(cartItem);
      continue;
    }

    const remainingQty = cartItem.quantity - purchasedQty;
    if (remainingQty > 0) {
      cartItem.quantity = remainingQty;
      nextItems.push(cartItem);
    }
  }

  cart.items = nextItems;
  await cart.save({ session });
};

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
    orderStatus: 'pending_payment',
    inventoryStatus: 'pending',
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
 * Core payment verification workflow.
 * Accepts an optional fetchPayment override for automated testing of Razorpay states.
 */
export const processPaymentVerification = async (
  req,
  res,
  next,
  fetchPayment = (paymentId, rzp) => rzp.client.payments.fetch(paymentId),
) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return next(
      new AppError(
        'razorpay_order_id, razorpay_payment_id, and razorpay_signature are required.',
        400,
      ),
    );
  }

  const orderIdStr = String(razorpay_order_id).trim();
  const paymentIdStr = String(razorpay_payment_id).trim();

  const order = await Order.findOne({
    razorpayOrderId: orderIdStr,
    user: req.user._id,
  });

  if (!order) {
    return next(new AppError('Order not found.', 404));
  }

  if (order.paymentStatus === 'paid') {
    if (order.razorpayPaymentId === paymentIdStr) {
      return formatIdempotentPaidResponse(res, order);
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

  // 1. Verify Razorpay HMAC SHA-256 signature using server-stored razorpayOrderId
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

  // 2. Fetch payment details from Razorpay BEFORE starting any DB transaction
  let razorpayPayment;
  try {
    razorpayPayment = await fetchPayment(paymentIdStr, rzp);
  } catch (err) {
    return next(
      new AppError(err.message || 'Unable to verify payment status with Razorpay.', 502),
    );
  }

  if (!razorpayPayment || razorpayPayment.order_id !== order.razorpayOrderId) {
    return next(new AppError('Payment does not belong to the expected Razorpay order.', 400));
  }

  if (razorpayPayment.status !== 'captured') {
    return next(
      new AppError(
        `Payment is not captured (current status: ${razorpayPayment.status || 'unknown'}).`,
        400,
      ),
    );
  }

  if (
    Number(razorpayPayment.amount) !== order.totalAmountPaise ||
    razorpayPayment.currency !== order.currency
  ) {
    return next(new AppError('Captured payment amount or currency does not match order.', 400));
  }

  // 3. Atomic MongoDB transaction: claim order, deduct stock, synchronize cart
  const session = await mongoose.startSession();
  let finalizedOrder = null;
  let alreadyProcessed = false;

  try {
    await session.withTransaction(async () => {
      alreadyProcessed = false;
      finalizedOrder = null;

      const claimedOrder = await Order.findOneAndUpdate(
        {
          _id: order._id,
          user: req.user._id,
          paymentStatus: 'pending',
          inventoryStatus: 'pending',
        },
        {
          $set: {
            paymentStatus: 'paid',
            razorpayPaymentId: paymentIdStr,
            orderStatus: 'processing',
            inventoryStatus: 'deducted',
          },
        },
        { returnDocument: 'after', session },
      );

      if (!claimedOrder) {
        alreadyProcessed = true;
        return;
      }

      for (const item of claimedOrder.items) {
        const updatedProduct = await Product.findOneAndUpdate(
          {
            _id: item.product,
            stock: { $gte: item.quantity },
          },
          {
            $inc: { stock: -item.quantity },
          },
          { returnDocument: 'after', session },
        );

        if (!updatedProduct) {
          throw new InsufficientStockError(item);
        }
      }

      await syncCartWithPurchasedItems(req.user._id, claimedOrder.items, session);
      finalizedOrder = claimedOrder;
    });
  } catch (err) {
    if (err instanceof InsufficientStockError) {
      // Payment was captured, but stock was insufficient: record manual-review/refund state
      const reviewOrder = await Order.findOneAndUpdate(
        {
          _id: order._id,
          user: req.user._id,
          paymentStatus: 'pending',
        },
        {
          $set: {
            paymentStatus: 'paid',
            razorpayPaymentId: paymentIdStr,
            orderStatus: 'refund_required',
            inventoryStatus: 'insufficient_stock',
            inventoryNote: `Insufficient stock for "${err.item.name}" when finalizing captured payment.`,
          },
        },
        { returnDocument: 'after' },
      );

      if (!reviewOrder) {
        const latestOrder = await Order.findById(order._id);
        if (latestOrder?.paymentStatus === 'paid' && latestOrder.razorpayPaymentId === paymentIdStr) {
          return formatIdempotentPaidResponse(res, latestOrder);
        }
        return next(new AppError('Order payment state changed concurrently.', 409));
      }

      return res.status(200).json({
        status: 'success',
        requiresManualReview: true,
        message:
          'Payment was captured, but stock is insufficient to fulfill the order. Your order has been flagged for manual review and refund.',
        order: reviewOrder,
      });
    }

    // Preserve pending/unfinalized state for safe reconciliation on DB/network errors
    return next(err);
  } finally {
    await session.endSession();
  }

  if (alreadyProcessed) {
    const latestOrder = await Order.findById(order._id);
    if (latestOrder?.paymentStatus === 'paid' && latestOrder.razorpayPaymentId === paymentIdStr) {
      return formatIdempotentPaidResponse(res, latestOrder);
    }
    return next(new AppError('Order payment could not be finalized.', 409));
  }

  return res.status(200).json({
    status: 'success',
    requiresManualReview: false,
    message: 'Payment verified successfully.',
    order: finalizedOrder,
  });
};

/**
 * POST /api/payment/verify
 * Authenticated: verify Razorpay payment signature, captured status, and atomically
 * deduct inventory and synchronize cart.
 */
export const verifyPayment = (req, res, next) => processPaymentVerification(req, res, next);

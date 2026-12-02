import mongoose from 'mongoose';
import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import AppError from '../utils/AppError.js';

const POPULATE_PRODUCT_FIELDS = 'name price imageUrl stock category seller';

const formatCart = (cart) => {
  if (!cart) {
    return {
      items: [],
      totalItems: 0,
      subtotal: 0,
    };
  }

  // Filter out any items whose referenced product was deleted
  const validItems = cart.items.filter((item) => item.product !== null);
  const totalItems = validItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = Number(
    validItems
      .reduce((sum, item) => sum + item.product.price * item.quantity, 0)
      .toFixed(2),
  );

  return {
    _id: cart._id,
    items: validItems,
    totalItems,
    subtotal,
  };
};

const parsePositiveInteger = (value, fieldName = 'quantity') => {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new AppError(`${fieldName} must be a positive whole number.`, 400);
  }
  return parsed;
};

/**
 * GET /api/cart
 * Return the authenticated user's cart (empty cart if none exists yet).
 */
export const getCart = async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id }).populate(
    'items.product',
    POPULATE_PRODUCT_FIELDS,
  );

  return res.status(200).json({
    status: 'success',
    cart: formatCart(cart),
  });
};

/**
 * POST /api/cart
 * Add a product to the authenticated user's cart or increment its quantity.
 */
export const addToCart = async (req, res, next) => {
  const { productId, quantity = 1 } = req.body;

  if (!mongoose.isValidObjectId(productId)) {
    return next(new AppError('Invalid product ID.', 400));
  }

  const parsedQuantity = parsePositiveInteger(quantity, 'quantity');

  const product = await Product.findById(productId);
  if (!product) {
    return next(new AppError('Product not found.', 404));
  }

  if (product.stock <= 0) {
    return next(new AppError('This product is currently out of stock.', 400));
  }

  let cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    cart = new Cart({ user: req.user._id, items: [] });
  }

  const existingItem = cart.items.find((item) => item.product.toString() === productId);
  const nextQuantity = existingItem ? existingItem.quantity + parsedQuantity : parsedQuantity;

  if (nextQuantity > product.stock) {
    return next(
      new AppError(
        `Requested quantity exceeds available stock (${product.stock} available).`,
        400,
      ),
    );
  }

  if (existingItem) {
    existingItem.quantity = nextQuantity;
  } else {
    cart.items.push({ product: product._id, quantity: parsedQuantity });
  }

  await cart.save();
  await cart.populate('items.product', POPULATE_PRODUCT_FIELDS);

  return res.status(200).json({
    status: 'success',
    cart: formatCart(cart),
  });
};

/**
 * PATCH /api/cart/:productId
 * Set the quantity for a specific product in the authenticated user's cart.
 */
export const updateCartItemQuantity = async (req, res, next) => {
  const { productId } = req.params;
  const { quantity } = req.body;

  if (!mongoose.isValidObjectId(productId)) {
    return next(new AppError('Invalid product ID.', 400));
  }

  const parsedQuantity = parsePositiveInteger(quantity, 'quantity');

  const product = await Product.findById(productId);
  if (!product) {
    return next(new AppError('Product not found.', 404));
  }

  if (product.stock <= 0) {
    return next(new AppError('This product is currently out of stock.', 400));
  }

  if (parsedQuantity > product.stock) {
    return next(
      new AppError(
        `Requested quantity exceeds available stock (${product.stock} available).`,
        400,
      ),
    );
  }

  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    return next(new AppError('Cart not found.', 404));
  }

  const item = cart.items.find((entry) => entry.product.toString() === productId);
  if (!item) {
    return next(new AppError('Product not found in cart.', 404));
  }

  item.quantity = parsedQuantity;
  await cart.save();
  await cart.populate('items.product', POPULATE_PRODUCT_FIELDS);

  return res.status(200).json({
    status: 'success',
    cart: formatCart(cart),
  });
};

/**
 * DELETE /api/cart/:productId
 * Remove a single product from the authenticated user's cart.
 */
export const removeCartItem = async (req, res, next) => {
  const { productId } = req.params;

  if (!mongoose.isValidObjectId(productId)) {
    return next(new AppError('Invalid product ID.', 400));
  }

  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    return res.status(200).json({
      status: 'success',
      cart: formatCart(null),
    });
  }

  const initialLength = cart.items.length;
  cart.items = cart.items.filter((item) => item.product.toString() !== productId);

  if (cart.items.length === initialLength) {
    return next(new AppError('Product not found in cart.', 404));
  }

  await cart.save();
  await cart.populate('items.product', POPULATE_PRODUCT_FIELDS);

  return res.status(200).json({
    status: 'success',
    cart: formatCart(cart),
  });
};

/**
 * DELETE /api/cart
 * Clear all items from the authenticated user's cart.
 */
export const clearCart = async (req, res) => {
  const cart = await Cart.findOneAndUpdate(
    { user: req.user._id },
    { items: [] },
    { returnDocument: 'after' },
  ).populate('items.product', POPULATE_PRODUCT_FIELDS);

  return res.status(200).json({
    status: 'success',
    cart: formatCart(cart),
  });
};

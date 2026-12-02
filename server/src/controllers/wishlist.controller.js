import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Wishlist from '../models/Wishlist.js';
import AppError from '../utils/AppError.js';

const POPULATE_PRODUCT_FIELDS = 'name price imageUrl stock category seller';

const formatWishlistProducts = (wishlist) => {
  if (!wishlist) return [];
  return wishlist.products.filter((product) => product !== null);
};

/**
 * GET /api/wishlist
 * Return the authenticated user's wishlist with populated product details.
 */
export const getWishlist = async (req, res) => {
  const wishlist = await Wishlist.findOne({ user: req.user._id }).populate(
    'products',
    POPULATE_PRODUCT_FIELDS,
  );

  return res.status(200).json({
    status: 'success',
    products: formatWishlistProducts(wishlist),
  });
};

/**
 * POST /api/wishlist
 * Add a product to the authenticated user's wishlist (no duplicates).
 */
export const addToWishlist = async (req, res, next) => {
  const { productId } = req.body;

  if (!mongoose.isValidObjectId(productId)) {
    return next(new AppError('Invalid product ID.', 400));
  }

  const productExists = await Product.exists({ _id: productId });
  if (!productExists) {
    return next(new AppError('Product not found.', 404));
  }

  const wishlist = await Wishlist.findOneAndUpdate(
    { user: req.user._id },
    { $addToSet: { products: productId } },
    { upsert: true, returnDocument: 'after' },
  ).populate('products', POPULATE_PRODUCT_FIELDS);

  return res.status(200).json({
    status: 'success',
    products: formatWishlistProducts(wishlist),
  });
};

/**
 * DELETE /api/wishlist/:productId
 * Remove a product from the authenticated user's wishlist.
 */
export const removeFromWishlist = async (req, res, next) => {
  const { productId } = req.params;

  if (!mongoose.isValidObjectId(productId)) {
    return next(new AppError('Invalid product ID.', 400));
  }

  const wishlist = await Wishlist.findOneAndUpdate(
    { user: req.user._id },
    { $pull: { products: productId } },
    { returnDocument: 'after' },
  ).populate('products', POPULATE_PRODUCT_FIELDS);

  return res.status(200).json({
    status: 'success',
    products: formatWishlistProducts(wishlist),
  });
};

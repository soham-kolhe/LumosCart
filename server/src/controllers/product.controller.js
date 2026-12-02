import mongoose from 'mongoose';
import Product from '../models/Product.js';
import AppError from '../utils/AppError.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const parsePositiveInt = (rawValue, fallback, fieldName, max = 100) => {
  if (rawValue === undefined) {
    return fallback;
  }

  const parsed = Number(rawValue);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > max) {
    throw new AppError(`${fieldName} must be an integer between 1 and ${max}.`, 400);
  }
  return parsed;
};

const parseNonNegativeNumber = (rawValue, fieldName) => {
  if (rawValue === undefined || rawValue === '') {
    return undefined;
  }

  const parsed = Number(rawValue);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new AppError(`${fieldName} must be a valid non-negative number.`, 400);
  }
  return parsed;
};

/**
 * GET /api/products
 * Public: list products with keyword search, category, price range, and pagination.
 */
export const getProducts = async (req, res) => {
  const { search, category, minPrice, maxPrice, page, limit } = req.query;

  const pageNum = parsePositiveInt(page, 1, 'page', 10000);
  const limitNum = parsePositiveInt(limit, 12, 'limit', 100);
  const minPriceNum = parseNonNegativeNumber(minPrice, 'minPrice');
  const maxPriceNum = parseNonNegativeNumber(maxPrice, 'maxPrice');

  if (minPriceNum !== undefined && maxPriceNum !== undefined && minPriceNum > maxPriceNum) {
    throw new AppError('minPrice cannot be greater than maxPrice.', 400);
  }

  const filter = {};

  if (search && String(search).trim()) {
    const pattern = new RegExp(escapeRegex(String(search).trim()), 'i');
    filter.$or = [{ name: pattern }, { description: pattern }];
  }

  if (category && String(category).trim()) {
    filter.category = new RegExp(`^${escapeRegex(String(category).trim())}$`, 'i');
  }

  if (minPriceNum !== undefined || maxPriceNum !== undefined) {
    filter.price = {};
    if (minPriceNum !== undefined) {
      filter.price.$gte = minPriceNum;
    }
    if (maxPriceNum !== undefined) {
      filter.price.$lte = maxPriceNum;
    }
  }

  const skip = (pageNum - 1) * limitNum;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('seller', 'name email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    Product.countDocuments(filter),
  ]);

  return res.status(200).json({
    status: 'success',
    page: pageNum,
    limit: limitNum,
    total,
    totalPages: Math.ceil(total / limitNum) || 1,
    products,
  });
};

/**
 * GET /api/products/:id
 * Public: fetch a single product by ID.
 */
export const getProductById = async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return next(new AppError('Invalid product ID.', 400));
  }

  const product = await Product.findById(id).populate('seller', 'name email role');
  if (!product) {
    return next(new AppError('Product not found.', 404));
  }

  return res.status(200).json({
    status: 'success',
    product,
  });
};

/**
 * POST /api/products
 * Admin & Sales: create a product owned by the authenticated user.
 */
export const createProduct = async (req, res, next) => {
  const { name, description, price, category, imageUrl, stock } = req.body;

  if (!name || !description || price === undefined || !category || !imageUrl) {
    return next(
      new AppError('Please provide name, description, price, category, and imageUrl.', 400),
    );
  }

  const parsedPrice = Number(price);
  if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
    return next(new AppError('Price must be a positive number.', 400));
  }

  const parsedStock = stock === undefined ? 0 : Number(stock);
  if (!Number.isInteger(parsedStock) || parsedStock < 0) {
    return next(new AppError('Stock must be a non-negative whole number.', 400));
  }

  // Always assign seller from req.user._id; never trust req.body.seller
  const product = await Product.create({
    name: String(name).trim(),
    description: String(description).trim(),
    price: parsedPrice,
    category: String(category).trim(),
    imageUrl: String(imageUrl).trim(),
    stock: parsedStock,
    seller: req.user._id,
  });

  await product.populate('seller', 'name email role');

  return res.status(201).json({
    status: 'success',
    product,
  });
};

/**
 * PUT /api/products/:id
 * Admin can update any product; Sales can update only their own products.
 */
export const updateProduct = async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return next(new AppError('Invalid product ID.', 400));
  }

  const allowedFields = ['name', 'description', 'price', 'category', 'imageUrl', 'stock'];
  const updates = {};

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  if (Object.keys(updates).length === 0) {
    return next(new AppError('Please provide at least one valid field to update.', 400));
  }

  if (updates.price !== undefined) {
    const parsedPrice = Number(updates.price);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      return next(new AppError('Price must be a positive number.', 400));
    }
    updates.price = parsedPrice;
  }

  if (updates.stock !== undefined) {
    const parsedStock = Number(updates.stock);
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      return next(new AppError('Stock must be a non-negative whole number.', 400));
    }
    updates.stock = parsedStock;
  }

  const ownershipFilter =
    req.user.role === 'admin' ? { _id: id } : { _id: id, seller: req.user._id };

  const updated = await Product.findOneAndUpdate(ownershipFilter, updates, {
    returnDocument: 'after',
    runValidators: true,
  }).populate('seller', 'name email role');

  if (!updated) {
    const exists = await Product.exists({ _id: id });
    if (exists) {
      return next(new AppError('Forbidden: you can only update your own products.', 403));
    }
    return next(new AppError('Product not found.', 404));
  }

  return res.status(200).json({
    status: 'success',
    product: updated,
  });
};

/**
 * DELETE /api/products/:id
 * Admin can delete any product; Sales can delete only their own products.
 */
export const deleteProduct = async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return next(new AppError('Invalid product ID.', 400));
  }

  const ownershipFilter =
    req.user.role === 'admin' ? { _id: id } : { _id: id, seller: req.user._id };

  const deleted = await Product.findOneAndDelete(ownershipFilter);

  if (!deleted) {
    const exists = await Product.exists({ _id: id });
    if (exists) {
      return next(new AppError('Forbidden: you can only delete your own products.', 403));
    }
    return next(new AppError('Product not found.', 404));
  }

  return res.status(200).json({
    status: 'success',
    message: 'Product deleted successfully.',
  });
};

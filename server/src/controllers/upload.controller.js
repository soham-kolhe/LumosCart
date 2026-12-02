import cloudinary, { getCloudinaryConfig } from '../config/cloudinary.js';
import AppError from '../utils/AppError.js';

const PRODUCT_UPLOAD_FOLDER = 'lumoscart/products';
const ALLOWED_IMAGE_FORMATS = 'jpg,jpeg,png,webp';

/**
 * POST /api/uploads/signature
 * Admin & Sales only: generate a short-lived Cloudinary signed upload payload
 * for a fixed, server-controlled folder and allowed formats.
 */
export const generateUploadSignature = async (_req, res, next) => {
  const config = getCloudinaryConfig();

  if (!config) {
    return next(
      new AppError('Cloudinary upload service is not configured on the server.', 503),
    );
  }

  const timestamp = Math.round(Date.now() / 1000);

  // Sign strictly server-controlled parameters; never sign client-supplied params
  const paramsToSign = {
    timestamp,
    folder: PRODUCT_UPLOAD_FOLDER,
    allowed_formats: ALLOWED_IMAGE_FORMATS,
  };

  const signature = cloudinary.utils.api_sign_request(paramsToSign, config.apiSecret);

  return res.status(200).json({
    status: 'success',
    cloudName: config.cloudName,
    apiKey: config.apiKey,
    timestamp,
    folder: PRODUCT_UPLOAD_FOLDER,
    allowedFormats: ALLOWED_IMAGE_FORMATS,
    signature,
  });
};

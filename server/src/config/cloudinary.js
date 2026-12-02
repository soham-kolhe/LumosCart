import { v2 as cloudinary } from 'cloudinary';

const isConfiguredValue = (value) =>
  Boolean(value && !String(value).startsWith('your_'));

/**
 * Configure and return the Cloudinary SDK instance if credentials are present.
 * Returns null if required environment variables are missing or still placeholders.
 */
export const getCloudinaryConfig = () => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!isConfiguredValue(cloudName) || !isConfiguredValue(apiKey) || !isConfiguredValue(apiSecret)) {
    return null;
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  return { cloudName, apiKey, apiSecret };
};

export default cloudinary;

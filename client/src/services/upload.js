import { apiRequest } from './api';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Validate an image file, fetch a signed upload payload from the backend,
 * and upload directly to Cloudinary. Returns the resulting secure_url.
 */
export async function uploadProductImage(file, token) {
  if (!file) {
    throw new Error('Please select an image file.');
  }

  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Only JPG, PNG, and WebP images are allowed.');
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new Error('Image size must be 5 MB or smaller.');
  }

  const sigData = await apiRequest('/uploads/signature', {
    method: 'POST',
    token,
  });

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', sigData.apiKey);
  formData.append('timestamp', String(sigData.timestamp));
  formData.append('folder', sigData.folder);
  formData.append('allowed_formats', sigData.allowedFormats);
  formData.append('signature', sigData.signature);

  const uploadRes = await fetch(
    `https://api.cloudinary.com/v1_1/${sigData.cloudName}/image/upload`,
    {
      method: 'POST',
      body: formData,
    },
  );

  const uploadData = await uploadRes.json().catch(() => ({}));

  if (!uploadRes.ok || !uploadData.secure_url) {
    throw new Error(uploadData.error?.message || 'Cloudinary image upload failed.');
  }

  return uploadData.secure_url;
}

import { useState } from 'react';
import { uploadProductImage } from '../services/upload';
import { AlertIcon } from './Icons';

export default function ProductForm({ initialProduct, token, onSubmit, onCancel }) {
  const isEditing = Boolean(initialProduct);

  const [name, setName] = useState(initialProduct?.name || '');
  const [description, setDescription] = useState(initialProduct?.description || '');
  const [price, setPrice] = useState(initialProduct?.price ?? '');
  const [category, setCategory] = useState(initialProduct?.category || '');
  const [stock, setStock] = useState(initialProduct?.stock ?? 0);
  const [imageUrl, setImageUrl] = useState(initialProduct?.imageUrl || '');

  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError('');
    setUploading(true);
    try {
      const secureUrl = await uploadProductImage(file, token);
      setImageUrl(secureUrl);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!imageUrl.trim()) {
      setError('Please upload a product image before saving.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        description: description.trim(),
        price: Number(price),
        category: category.trim(),
        stock: Number(stock),
        imageUrl: imageUrl.trim(),
      });
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-5"
    >
      <div className="flex items-center justify-between border-b border-stone-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-stone-900">
            {isEditing ? 'Edit Product' : 'Add New Product'}
          </h2>
          <p className="text-xs text-stone-500">
            {isEditing
              ? 'Update product details or upload a new image.'
              : 'Create a catalog listing with a verified Cloudinary image.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg px-3 py-1.5 text-sm font-medium text-stone-600 hover:bg-stone-100"
        >
          Cancel
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="product-name" className="block text-xs font-medium text-stone-700 mb-1.5">
            Product Name
          </label>
          <input
            id="product-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Studio Desk Lamp"
            className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        <div>
          <label htmlFor="product-category" className="block text-xs font-medium text-stone-700 mb-1.5">
            Category
          </label>
          <input
            id="product-category"
            type="text"
            required
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="e.g. Lighting"
            className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        <div>
          <label htmlFor="product-price" className="block text-xs font-medium text-stone-700 mb-1.5">
            Price (INR)
          </label>
          <input
            id="product-price"
            type="number"
            step="0.01"
            min="0.01"
            required
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="0.00"
            className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        <div>
          <label htmlFor="product-stock" className="block text-xs font-medium text-stone-700 mb-1.5">
            Stock Quantity
          </label>
          <input
            id="product-stock"
            type="number"
            min="0"
            step="1"
            required
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>
      </div>

      <div>
        <label htmlFor="product-description" className="block text-xs font-medium text-stone-700 mb-1.5">
          Description
        </label>
        <textarea
          id="product-description"
          rows={3}
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe materials, dimensions, and key details..."
          className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
        />
      </div>

      <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-4 space-y-3">
        <label htmlFor="product-image" className="block text-xs font-medium text-stone-700">
          Product Image (JPG, PNG, WebP up to 5 MB)
        </label>
        <input
          id="product-image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          disabled={uploading || submitting}
          className="block w-full text-sm text-stone-600 file:mr-4 file:rounded-lg file:border-0 file:bg-emerald-700 file:px-3.5 file:py-2 file:text-xs file:font-medium file:text-white hover:file:bg-emerald-800 disabled:opacity-50"
        />
        {uploading && (
          <p className="text-xs font-medium text-emerald-700" role="status">
            Uploading image to Cloudinary...
          </p>
        )}
        {imageUrl && (
          <div className="flex items-center gap-4 pt-1">
            <img
              src={imageUrl}
              alt="Product preview"
              className="h-20 w-24 rounded-xl object-cover border border-stone-200 bg-white"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-stone-700">Uploaded Image URL</p>
              <p className="text-xs text-stone-500 truncate">{imageUrl}</p>
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-end gap-3 border-t border-stone-100 pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={uploading || submitting}
          className="rounded-xl bg-emerald-700 px-5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-emerald-800 disabled:opacity-50"
        >
          {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Product'}
        </button>
      </div>
    </form>
  );
}

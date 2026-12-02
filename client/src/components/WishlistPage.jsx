import { AlertIcon, HeartIcon } from './Icons';

export default function WishlistPage({
  products,
  loading,
  error,
  busyProductId,
  isAuthenticated,
  onAddToCart,
  onRemoveFromWishlist,
  onBrowseProducts,
}) {
  if (!isAuthenticated) {
    return (
      <section className="rounded-2xl border border-stone-200 bg-white p-10 text-center shadow-xs space-y-3">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 text-stone-500">
          <HeartIcon className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-semibold text-stone-900">Your Wishlist</h2>
        <p className="text-sm text-stone-500">
          Please sign in from the account menu to view and manage your saved products.
        </p>
        <button
          type="button"
          onClick={onBrowseProducts}
          className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
        >
          Browse Products
        </button>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-stone-900">Wishlist</h2>
        <p className="text-sm text-stone-500">
          {products.length} {products.length === 1 ? 'item' : 'items'} saved
        </p>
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

      {loading ? (
        <p className="text-sm text-stone-500">Loading your wishlist...</p>
      ) : products.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center shadow-xs space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 text-stone-500">
            <HeartIcon className="h-6 w-6" />
          </div>
          <p className="text-base font-semibold text-stone-900">Your wishlist is empty</p>
          <p className="text-sm text-stone-500">
            Save products you like from the storefront to revisit them anytime.
          </p>
          <button
            type="button"
            onClick={onBrowseProducts}
            className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-800"
          >
            Browse Products
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => {
            const isBusy = busyProductId === product._id;
            const outOfStock = product.stock <= 0;
            return (
              <article
                key={product._id}
                className="flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xs transition hover:shadow-sm"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-stone-100">
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-stone-900">{product.name}</h3>
                    <span className="text-sm font-bold text-emerald-800">
                      &#8377;{Number(product.price).toFixed(2)}
                    </span>
                  </div>
                  <p className="text-xs text-stone-500">
                    {product.category} &middot;{' '}
                    {outOfStock ? 'Out of stock' : `${product.stock} in stock`}
                  </p>
                  <div className="flex gap-2 pt-3 mt-auto border-t border-stone-100">
                    <button
                      type="button"
                      disabled={isBusy || outOfStock}
                      onClick={() => onAddToCart(product._id)}
                      className="flex-1 rounded-xl bg-emerald-700 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40"
                    >
                      {outOfStock ? 'Out of Stock' : 'Move to Cart'}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onRemoveFromWishlist(product._id)}
                      className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 hover:border-rose-200 disabled:opacity-40"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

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
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-8 text-center space-y-3">
        <h2 className="text-lg font-semibold text-white">Your Wishlist</h2>
        <p className="text-sm text-slate-400">
          Please sign in above to view and manage your saved products.
        </p>
        <button
          type="button"
          onClick={onBrowseProducts}
          className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-200 hover:bg-slate-800"
        >
          Browse Products
        </button>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">Wishlist</h2>
        <p className="text-xs text-slate-400">
          {products.length} {products.length === 1 ? 'item' : 'items'} saved
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-400">Loading your wishlist...</p>
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-10 text-center space-y-3">
          <p className="text-base font-medium text-white">Your wishlist is empty</p>
          <p className="text-sm text-slate-400">
            Save products you like from the catalog to find them easily later.
          </p>
          <button
            type="button"
            onClick={onBrowseProducts}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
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
                className="flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70"
              >
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  className="h-44 w-full object-cover bg-slate-800"
                />
                <div className="flex flex-1 flex-col p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-white">{product.name}</h3>
                    <span className="text-sm font-bold text-indigo-300">
                      ${Number(product.price).toFixed(2)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    {product.category} &middot;{' '}
                    {outOfStock ? 'Out of stock' : `Stock: ${product.stock}`}
                  </p>
                  <div className="flex gap-2 pt-2 mt-auto border-t border-slate-800">
                    <button
                      type="button"
                      disabled={isBusy || outOfStock}
                      onClick={() => onAddToCart(product._id)}
                      className="flex-1 rounded-lg bg-indigo-600 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-40"
                    >
                      {outOfStock ? 'Out of Stock' : 'Add to Cart'}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onRemoveFromWishlist(product._id)}
                      className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs text-red-300 hover:bg-red-500/10 disabled:opacity-40"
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

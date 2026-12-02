export default function CartPage({
  cart,
  loading,
  error,
  busyProductId,
  isAuthenticated,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onBrowseProducts,
}) {
  if (!isAuthenticated) {
    return (
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-8 text-center space-y-3">
        <h2 className="text-lg font-semibold text-white">Your Shopping Cart</h2>
        <p className="text-sm text-slate-400">Please sign in above to view and manage your cart.</p>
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
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">Shopping Cart</h2>
          <p className="text-xs text-slate-400">
            {cart.totalItems} {cart.totalItems === 1 ? 'item' : 'items'} in your cart
          </p>
        </div>

        {cart.items.length > 0 && (
          <button
            type="button"
            disabled={loading}
            onClick={onClearCart}
            className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs text-red-300 hover:bg-red-500/10 disabled:opacity-50"
          >
            Clear Cart
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-400">Loading your cart...</p>
      ) : cart.items.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-10 text-center space-y-3">
          <p className="text-base font-medium text-white">Your cart is empty</p>
          <p className="text-sm text-slate-400">Add some products from the catalog to get started.</p>
          <button
            type="button"
            onClick={onBrowseProducts}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Browse Products
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            {cart.items.map(({ product, quantity }) => {
              const isBusy = busyProductId === product._id;
              return (
                <div
                  key={product._id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/70 p-4"
                >
                  <div className="flex items-center gap-4">
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      className="h-16 w-16 rounded-lg object-cover bg-slate-800"
                    />
                    <div>
                      <h3 className="font-semibold text-white">{product.name}</h3>
                      <p className="text-xs text-slate-400">
                        {product.category} &middot; ${Number(product.price).toFixed(2)} each
                      </p>
                      <p className="text-xs text-slate-500">Available stock: {product.stock}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="flex items-center rounded-lg border border-slate-700 bg-slate-950">
                      <button
                        type="button"
                        disabled={isBusy || quantity <= 1}
                        onClick={() => onUpdateQuantity(product._id, quantity - 1)}
                        className="px-2.5 py-1 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                        aria-label={`Decrease quantity for ${product.name}`}
                      >
                        -
                      </button>
                      <span className="px-3 text-sm font-medium text-white">{quantity}</span>
                      <button
                        type="button"
                        disabled={isBusy || quantity >= product.stock}
                        onClick={() => onUpdateQuantity(product._id, quantity + 1)}
                        className="px-2.5 py-1 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                        aria-label={`Increase quantity for ${product.name}`}
                      >
                        +
                      </button>
                    </div>

                    <span className="w-20 text-right text-sm font-semibold text-indigo-300">
                      ${(Number(product.price) * quantity).toFixed(2)}
                    </span>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onRemoveItem(product._id)}
                      className="rounded-lg border border-red-500/40 px-2.5 py-1.5 text-xs text-red-300 hover:bg-red-500/10 disabled:opacity-40"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <aside className="h-fit rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
            <h3 className="text-base font-semibold text-white">Order Summary</h3>
            <div className="flex justify-between text-sm text-slate-300">
              <span>Items ({cart.totalItems})</span>
              <span>${Number(cart.subtotal).toFixed(2)}</span>
            </div>
            <div className="border-t border-slate-800 pt-3 flex justify-between text-base font-bold text-white">
              <span>Subtotal</span>
              <span>${Number(cart.subtotal).toFixed(2)}</span>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}

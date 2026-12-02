const NEXT_STATUS_OPTIONS = {
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
  refund_required: ['cancelled'],
};

export default function OrdersPage({
  orders,
  loading,
  error,
  user,
  onUpdateStatus,
  onBrowseProducts,
}) {
  if (!user) {
    return (
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-8 text-center space-y-3">
        <h2 className="text-lg font-semibold text-white">Orders</h2>
        <p className="text-sm text-slate-400">Please sign in above to view orders.</p>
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
        <h2 className="text-xl font-bold text-white">Orders</h2>
        <p className="text-xs text-slate-400">
          {user.role === 'admin'
            ? 'All platform orders'
            : user.role === 'sales'
              ? 'Orders containing your products'
              : 'Your order history'}
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-400">Loading orders...</p>
      ) : orders.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-10 text-center space-y-3">
          <p className="text-base font-medium text-white">No orders found</p>
          <button
            type="button"
            onClick={onBrowseProducts}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Browse Products
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const nextStatuses = NEXT_STATUS_OPTIONS[order.orderStatus] || [];
            return (
              <div
                key={order._id}
                className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <p className="text-xs text-slate-400">Order ID: {order._id}</p>
                    <p className="text-xs text-slate-500">
                      Customer: {order.user?.name || 'User'} ({order.user?.email || ''})
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        order.paymentStatus === 'paid'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : order.paymentStatus === 'failed'
                            ? 'bg-red-500/15 text-red-300'
                            : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      Payment: {order.paymentStatus}
                    </span>
                    <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-xs font-medium text-indigo-300">
                      Status: {order.orderStatus}
                    </span>
                    <span className="text-sm font-bold text-white">
                      &#8377;{(order.totalAmountPaise / 100).toFixed(2)}
                    </span>
                  </div>
                </div>

                {order.inventoryNote && (
                  <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                    {order.inventoryNote}
                  </p>
                )}

                <div className="space-y-2">
                  {order.items.map((item, idx) => (
                    <div key={`${order._id}-${idx}`} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-3">
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-10 w-10 rounded object-cover bg-slate-800"
                        />
                        <span className="text-slate-200">
                          {item.name} &times; {item.quantity}
                        </span>
                      </div>
                      <span className="text-slate-300">
                        &#8377;{((item.unitPricePaise * item.quantity) / 100).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>

                {user.role === 'admin' && nextStatuses.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3">
                    <span className="text-xs text-slate-400">Update order status:</span>
                    {nextStatuses.map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => onUpdateStatus(order._id, status)}
                        className="rounded-lg border border-slate-700 px-3 py-1 text-xs text-slate-200 hover:bg-slate-800"
                      >
                        Mark {status}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

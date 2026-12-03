import { AlertIcon, PackageIcon } from './Icons';

const getAvailableAdminActions = (order) => {
  const isFulfillable =
    order.paymentStatus === 'paid' && order.inventoryStatus === 'deducted';

  if (order.orderStatus === 'pending_payment') {
    return [{ status: 'cancelled', label: 'Cancel Unpaid Order' }];
  }

  if (order.orderStatus === 'processing') {
    if (isFulfillable) {
      return [
        { status: 'shipped', label: 'Mark shipped' },
        { status: 'cancelled', label: 'Mark cancelled' },
      ];
    }
    return [{ status: 'cancelled', label: 'Cancel Unpaid Order' }];
  }

  if (order.orderStatus === 'shipped' && isFulfillable) {
    return [{ status: 'delivered', label: 'Mark delivered' }];
  }

  if (order.orderStatus === 'refund_required') {
    return [{ status: 'cancelled', label: 'Cancel (After Manual Refund)' }];
  }

  return [];
};

const formatDate = (isoDate) => {
  if (!isoDate) return '—';
  return new Date(isoDate).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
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
      <section className="rounded-2xl border border-stone-200 bg-white p-10 text-center shadow-xs space-y-3">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 text-stone-500">
          <PackageIcon className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-semibold text-stone-900">Orders</h2>
        <p className="text-sm text-stone-500">
          Please sign in from the account menu to view orders.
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
        <h2 className="text-2xl font-bold tracking-tight text-stone-900">Orders</h2>
        <p className="text-sm text-stone-500">
          {user.role === 'admin'
            ? 'All platform orders and fulfillment status'
            : user.role === 'sales'
              ? 'Orders containing your products'
              : 'Your purchase history and delivery status'}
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
        <p className="text-sm text-stone-500">Loading orders...</p>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center shadow-xs space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 text-stone-500">
            <PackageIcon className="h-6 w-6" />
          </div>
          <p className="text-base font-semibold text-stone-900">No orders found</p>
          <p className="text-sm text-stone-500">
            Completed and pending orders will appear here.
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
        <div className="space-y-4">
          {orders.map((order) => {
            const adminActions = getAvailableAdminActions(order);
            const isRefundRequired = order.orderStatus === 'refund_required';
            const isPendingPayment =
              order.orderStatus === 'pending_payment' ||
              (order.paymentStatus === 'pending' && order.orderStatus === 'processing');

            return (
              <article
                key={order._id}
                className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-medium text-stone-700">
                        #{order._id}
                      </span>
                      <span className="text-xs text-stone-400">&middot;</span>
                      <span className="text-xs text-stone-500">
                        {formatDate(order.createdAt)}
                      </span>
                    </div>
                    {(user.role === 'admin' || user.role === 'sales') && (
                      <p className="text-xs text-stone-500">
                        Customer:{' '}
                        {order.user?.name
                          ? `${order.user.name} (${order.user.email})`
                          : 'Customer account unavailable'}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        order.paymentStatus === 'paid'
                          ? 'bg-emerald-50 text-emerald-800'
                          : order.paymentStatus === 'failed'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      Payment: {order.paymentStatus}
                    </span>

                    {order.inventoryStatus && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          order.inventoryStatus === 'deducted'
                            ? 'bg-stone-100 text-stone-700'
                            : order.inventoryStatus === 'insufficient_stock'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-stone-100 text-stone-500'
                        }`}
                      >
                        Inventory: {order.inventoryStatus}
                      </span>
                    )}

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        isRefundRequired
                          ? 'bg-amber-100 text-amber-900'
                          : isPendingPayment
                            ? 'bg-amber-50 text-amber-800'
                            : order.orderStatus === 'delivered'
                              ? 'bg-emerald-50 text-emerald-800'
                              : order.orderStatus === 'cancelled'
                                ? 'bg-stone-100 text-stone-600'
                                : 'bg-sky-50 text-sky-800'
                      }`}
                    >
                      Order: {order.orderStatus}
                    </span>

                    <span className="ml-1 text-base font-bold text-stone-900">
                      &#8377;{(order.totalAmountPaise / 100).toFixed(2)}
                    </span>
                  </div>
                </div>

                {(isRefundRequired || order.inventoryNote) && (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
                  >
                    <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <span>
                      <strong>Manual Review Required:</strong>{' '}
                      {order.inventoryNote ||
                        'Payment was captured, but stock was insufficient. Process a manual refund before cancelling.'}
                    </span>
                  </div>
                )}

                <div className="divide-y divide-stone-100">
                  {order.items.map((item, idx) => (
                    <div
                      key={`${order._id}-${idx}`}
                      className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0 text-sm"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-12 w-12 rounded-xl object-cover border border-stone-200 bg-stone-100 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-medium text-stone-900 truncate">{item.name}</p>
                          <p className="text-xs text-stone-500">
                            &#8377;{(item.unitPricePaise / 100).toFixed(2)} &times; {item.quantity}
                          </p>
                        </div>
                      </div>
                      <span className="font-semibold text-stone-800 shrink-0">
                        &#8377;{((item.unitPricePaise * item.quantity) / 100).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>

                {user.role === 'admin' && adminActions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3">
                    <span className="text-xs font-medium text-stone-500">
                      Admin status action:
                    </span>
                    {adminActions.map((action) => (
                      <button
                        key={action.status}
                        type="button"
                        onClick={() => onUpdateStatus(order._id, action.status)}
                        className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                      >
                        {action.label}
                      </button>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

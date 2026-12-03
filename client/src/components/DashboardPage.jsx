import { AlertIcon } from './Icons';

export default function DashboardPage({ stats, loading, error }) {
  const totalOrders = stats?.totalOrders || 0;
  const paidOrders = stats?.paidOrders || 0;
  const refundRequiredOrders = stats?.refundRequiredOrders || 0;
  const pendingOrOtherOrders = Math.max(0, totalOrders - paidOrders);
  const fulfilledOrders = Math.max(0, paidOrders - refundRequiredOrders);

  const pct = (count) => (totalOrders > 0 ? Math.round((count / totalOrders) * 100) : 0);

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-stone-900">Admin Dashboard</h2>
        <p className="text-sm text-stone-500">
          Live backend metrics for fulfilled sales, captured payments, and inventory exceptions.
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

      {loading || !stats ? (
        <p className="text-sm text-stone-500">Loading dashboard stats...</p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
              <p className="text-xs font-medium text-stone-500">Fulfilled Sales</p>
              <p className="mt-2 text-2xl font-bold text-emerald-700">
                &#8377;{Number(stats.fulfilledSalesInr ?? stats.totalPaidSalesInr).toFixed(2)}
              </p>
              <p className="mt-1 text-[11px] text-stone-400">Excludes refund-required</p>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
              <p className="text-xs font-medium text-stone-500">Captured Payments</p>
              <p className="mt-2 text-2xl font-bold text-stone-900">
                &#8377;{Number(stats.capturedPaymentsInr ?? stats.totalPaidSalesInr).toFixed(2)}
              </p>
              <p className="mt-1 text-[11px] text-stone-400">All verified paid orders</p>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
              <p className="text-xs font-medium text-stone-500">Total Orders</p>
              <p className="mt-2 text-2xl font-bold text-stone-900">{stats.totalOrders}</p>
              <p className="mt-1 text-[11px] text-stone-500">
                {stats.paidOrders} paid &middot; {stats.refundRequiredOrders || 0} refund review
              </p>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
              <p className="text-xs font-medium text-stone-500">Registered Users</p>
              <p className="mt-2 text-2xl font-bold text-stone-900">{stats.totalUsers}</p>
              <p className="mt-1 text-[11px] text-stone-400">Admin, Sales &amp; User</p>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
              <p className="text-xs font-medium text-stone-500">Catalog Products</p>
              <p className="mt-2 text-2xl font-bold text-stone-900">{stats.totalProducts}</p>
              <p className="mt-1 text-[11px] text-stone-400">Active listings</p>
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-stone-900">
                Order Breakdown ({totalOrders} total)
              </h3>
              <div className="flex flex-wrap gap-4 text-xs text-stone-600">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                  Fulfilled Paid ({fulfilledOrders})
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  Refund Required ({refundRequiredOrders})
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-stone-300" />
                  Pending / Unpaid ({pendingOrOtherOrders})
                </span>
              </div>
            </div>

            <div className="flex h-3 w-full overflow-hidden rounded-full bg-stone-100">
              {fulfilledOrders > 0 && (
                <div
                  style={{ width: `${pct(fulfilledOrders)}%` }}
                  className="bg-emerald-600 transition-all"
                  title={`Fulfilled Paid: ${fulfilledOrders}`}
                />
              )}
              {refundRequiredOrders > 0 && (
                <div
                  style={{ width: `${pct(refundRequiredOrders)}%` }}
                  className="bg-amber-500 transition-all"
                  title={`Refund Required: ${refundRequiredOrders}`}
                />
              )}
              {pendingOrOtherOrders > 0 && (
                <div
                  style={{ width: `${pct(pendingOrOtherOrders)}%` }}
                  className="bg-stone-300 transition-all"
                  title={`Pending / Unpaid: ${pendingOrOtherOrders}`}
                />
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

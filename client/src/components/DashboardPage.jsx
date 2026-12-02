export default function DashboardPage({ stats, loading, error }) {
  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">Admin Dashboard</h2>
        <p className="text-xs text-slate-400">
          Verified paid sales and platform summary
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {loading || !stats ? (
        <p className="text-sm text-slate-400">Loading dashboard stats...</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <p className="text-xs text-slate-400">Total Paid Sales</p>
            <p className="mt-2 text-2xl font-bold text-emerald-300">
              &#8377;{Number(stats.totalPaidSalesInr).toFixed(2)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <p className="text-xs text-slate-400">Total Orders ({stats.paidOrders} paid)</p>
            <p className="mt-2 text-2xl font-bold text-white">{stats.totalOrders}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <p className="text-xs text-slate-400">Total Users</p>
            <p className="mt-2 text-2xl font-bold text-white">{stats.totalUsers}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <p className="text-xs text-slate-400">Total Products</p>
            <p className="mt-2 text-2xl font-bold text-white">{stats.totalProducts}</p>
          </div>
        </div>
      )}
    </section>
  );
}

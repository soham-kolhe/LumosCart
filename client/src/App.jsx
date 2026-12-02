import { useCallback, useEffect, useState } from 'react';
import ProductForm from './components/ProductForm';
import { apiRequest } from './services/api';

const TOKEN_STORAGE_KEY = 'lumoscart_token';

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY) || '');
  const [user, setUser] = useState(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [products, setProducts] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productError, setProductError] = useState('');

  const [filters, setFilters] = useState({
    search: '',
    category: '',
    minPrice: '',
    maxPrice: '',
  });
  const [appliedFilters, setAppliedFilters] = useState(filters);

  const [showAddForm, setShowAddForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  const activeUser = token ? user : null;
  const canManageProducts = activeUser && (activeUser.role === 'admin' || activeUser.role === 'sales');

  const canModifyProduct = (product) => {
    if (!activeUser) return false;
    if (activeUser.role === 'admin') return true;
    if (activeUser.role === 'sales') {
      const sellerId = typeof product.seller === 'object' ? product.seller?._id : product.seller;
      return sellerId === activeUser.id;
    }
    return false;
  };

  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    apiRequest('/auth/me', { token })
      .then((data) => {
        if (!cancelled) setUser(data.user);
      })
      .catch(() => {
        if (!cancelled) {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          setToken('');
          setUser(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const loadProducts = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), limit: '9' });
    if (appliedFilters.search.trim()) params.set('search', appliedFilters.search.trim());
    if (appliedFilters.category.trim()) params.set('category', appliedFilters.category.trim());
    if (appliedFilters.minPrice !== '') params.set('minPrice', appliedFilters.minPrice);
    if (appliedFilters.maxPrice !== '') params.set('maxPrice', appliedFilters.maxPrice);

    const data = await apiRequest(`/products?${params.toString()}`);
    return data;
  }, [page, appliedFilters]);

  const fetchProducts = useCallback(async () => {
    setLoadingProducts(true);
    setProductError('');
    try {
      const data = await loadProducts();
      setProducts(data.products || []);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      setProductError(err.message);
    } finally {
      setLoadingProducts(false);
    }
  }, [loadProducts]);

  useEffect(() => {
    let cancelled = false;
    loadProducts()
      .then((data) => {
        if (!cancelled) {
          setProducts(data.products || []);
          setTotalPages(data.totalPages || 1);
          setProductError('');
        }
      })
      .catch((err) => {
        if (!cancelled) setProductError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoadingProducts(false);
      });

    return () => {
      cancelled = true;
    };
  }, [loadProducts]);

  const handleLogin = async (event) => {
    event.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: { email: authEmail, password: authPassword },
      });
      localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
      setToken(data.token);
      setUser(data.user);
      setAuthPassword('');
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken('');
    setUser(null);
    setShowAddForm(false);
    setEditingProduct(null);
  };

  const handleCreateProduct = async (payload) => {
    await apiRequest('/products', { method: 'POST', body: payload, token });
    setShowAddForm(false);
    setPage(1);
    await fetchProducts();
  };

  const handleUpdateProduct = async (payload) => {
    await apiRequest(`/products/${editingProduct._id}`, {
      method: 'PUT',
      body: payload,
      token,
    });
    setEditingProduct(null);
    await fetchProducts();
  };

  const handleDeleteProduct = async (productId) => {
    setProductError('');
    try {
      await apiRequest(`/products/${productId}`, { method: 'DELETE', token });
      await fetchProducts();
    } catch (err) {
      setProductError(err.message);
    }
  };

  const handleApplyFilters = (event) => {
    event.preventDefault();
    setPage(1);
    setAppliedFilters({ ...filters });
  };

  const handleResetFilters = () => {
    const empty = { search: '', category: '', minPrice: '', maxPrice: '' };
    setFilters(empty);
    setAppliedFilters(empty);
    setPage(1);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/70">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <h1 className="text-xl font-bold text-white">LumosCart</h1>
            <p className="text-xs text-slate-400">Product Catalog &amp; Management</p>
          </div>

          {activeUser ? (
            <div className="flex items-center gap-3">
              <span className="text-sm text-slate-300">
                {activeUser.name}{' '}
                <span className="ml-1 rounded-full bg-indigo-500/20 px-2 py-0.5 text-xs font-medium text-indigo-300">
                  {activeUser.role}
                </span>
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
              >
                Logout
              </button>
            </div>
          ) : (
            <form onSubmit={handleLogin} className="flex flex-wrap items-center gap-2">
              <input
                type="email"
                required
                placeholder="Email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="password"
                required
                placeholder="Password"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={authLoading}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {authLoading ? 'Signing in...' : 'Sign In'}
              </button>
              {authError && <span className="text-xs text-red-400">{authError}</span>}
            </form>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <form onSubmit={handleApplyFilters} className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Search</label>
              <input
                type="text"
                placeholder="Keyword..."
                value={filters.search}
                onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Category</label>
              <input
                type="text"
                placeholder="e.g. Electronics"
                value={filters.category}
                onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Min Price</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={filters.minPrice}
                onChange={(e) => setFilters((f) => ({ ...f, minPrice: e.target.value }))}
                className="w-24 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Max Price</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={filters.maxPrice}
                onChange={(e) => setFilters((f) => ({ ...f, maxPrice: e.target.value }))}
                className="w-24 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-slate-800 px-3 py-1.5 text-sm text-white hover:bg-slate-700"
            >
              Filter
            </button>
            <button
              type="button"
              onClick={handleResetFilters}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800"
            >
              Reset
            </button>
          </form>

          {canManageProducts && !showAddForm && !editingProduct && (
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
            >
              + Add Product
            </button>
          )}
        </div>

        {showAddForm && canManageProducts && (
          <ProductForm
            token={token}
            onSubmit={handleCreateProduct}
            onCancel={() => setShowAddForm(false)}
          />
        )}

        {editingProduct && canManageProducts && (
          <ProductForm
            initialProduct={editingProduct}
            token={token}
            onSubmit={handleUpdateProduct}
            onCancel={() => setEditingProduct(null)}
          />
        )}

        {productError && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {productError}
          </div>
        )}

        {loadingProducts ? (
          <p className="text-sm text-slate-400">Loading products...</p>
        ) : products.length === 0 ? (
          <p className="text-sm text-slate-400">No products found.</p>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <article
                key={product._id}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70"
              >
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  className="h-48 w-full object-cover bg-slate-800"
                />
                <div className="flex flex-1 flex-col p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-white">{product.name}</h3>
                    <span className="text-sm font-bold text-indigo-300">
                      ${Number(product.price).toFixed(2)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    {product.category} &middot; Stock: {product.stock}
                  </p>
                  <p className="text-sm text-slate-300 line-clamp-2 flex-1">
                    {product.description}
                  </p>
                  {product.seller?.name && (
                    <p className="text-xs text-slate-500">Seller: {product.seller.name}</p>
                  )}

                  {canModifyProduct(product) && (
                    <div className="flex gap-2 pt-2 border-t border-slate-800">
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddForm(false);
                          setEditingProduct(product);
                        }}
                        className="flex-1 rounded-lg border border-slate-700 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(product._id)}
                        className="flex-1 rounded-lg border border-red-500/40 py-1.5 text-xs text-red-300 hover:bg-red-500/10"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-4">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-xs text-slate-400">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

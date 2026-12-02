import { useCallback, useEffect, useState } from 'react';
import CartPage from './components/CartPage';
import DashboardPage from './components/DashboardPage';
import OrdersPage from './components/OrdersPage';
import ProductForm from './components/ProductForm';
import WishlistPage from './components/WishlistPage';
import { apiRequest } from './services/api';

const TOKEN_STORAGE_KEY = 'lumoscart_token';
const EMPTY_CART = { items: [], totalItems: 0, subtotal: 0 };

export default function App() {
  const [activePage, setActivePage] = useState('products'); // 'products' | 'cart' | 'wishlist'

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

  const [cart, setCart] = useState(EMPTY_CART);
  const [loadingCart, setLoadingCart] = useState(false);
  const [cartError, setCartError] = useState('');
  const [busyCartProductId, setBusyCartProductId] = useState('');

  const [wishlist, setWishlist] = useState([]);
  const [loadingWishlist, setLoadingWishlist] = useState(false);
  const [wishlistError, setWishlistError] = useState('');
  const [busyWishlistProductId, setBusyWishlistProductId] = useState('');

  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState('');

  const [dashboardStats, setDashboardStats] = useState(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [dashboardError, setDashboardError] = useState('');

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
  const activeCart = token ? cart : EMPTY_CART;
  const activeWishlist = token ? wishlist : [];
  const canManageProducts =
    activeUser && (activeUser.role === 'admin' || activeUser.role === 'sales');

  const wishlistIdSet = new Set(activeWishlist.map((item) => item._id));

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
    Promise.all([
      apiRequest('/auth/me', { token }),
      apiRequest('/cart', { token }),
      apiRequest('/wishlist', { token }),
    ])
      .then(([meData, cartData, wishlistData]) => {
        if (!cancelled) {
          setUser(meData.user);
          setCart(cartData.cart || EMPTY_CART);
          setWishlist(wishlistData.products || []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          setToken('');
          setUser(null);
          setCart(EMPTY_CART);
          setWishlist([]);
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

    return apiRequest(`/products?${params.toString()}`);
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
    setCart(EMPTY_CART);
    setWishlist([]);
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

  const handleAddToCart = async (productId) => {
    if (!token) {
      setProductError('Please sign in to add items to your cart.');
      return;
    }
    setProductError('');
    setCartError('');
    setBusyCartProductId(productId);
    try {
      const data = await apiRequest('/cart', {
        method: 'POST',
        body: { productId, quantity: 1 },
        token,
      });
      setCart(data.cart || EMPTY_CART);
    } catch (err) {
      setProductError(err.message);
      setCartError(err.message);
    } finally {
      setBusyCartProductId('');
    }
  };

  const handleUpdateCartQuantity = async (productId, quantity) => {
    setCartError('');
    setBusyCartProductId(productId);
    try {
      const data = await apiRequest(`/cart/${productId}`, {
        method: 'PATCH',
        body: { quantity },
        token,
      });
      setCart(data.cart || EMPTY_CART);
    } catch (err) {
      setCartError(err.message);
    } finally {
      setBusyCartProductId('');
    }
  };

  const handleRemoveCartItem = async (productId) => {
    setCartError('');
    setBusyCartProductId(productId);
    try {
      const data = await apiRequest(`/cart/${productId}`, {
        method: 'DELETE',
        token,
      });
      setCart(data.cart || EMPTY_CART);
    } catch (err) {
      setCartError(err.message);
    } finally {
      setBusyCartProductId('');
    }
  };

  const handleClearCart = async () => {
    setCartError('');
    setLoadingCart(true);
    try {
      const data = await apiRequest('/cart', { method: 'DELETE', token });
      setCart(data.cart || EMPTY_CART);
    } catch (err) {
      setCartError(err.message);
    } finally {
      setLoadingCart(false);
    }
  };

  const handleToggleWishlist = async (productId) => {
    if (!token) {
      setProductError('Please sign in to save items to your wishlist.');
      return;
    }
    setProductError('');
    setWishlistError('');
    setBusyWishlistProductId(productId);
    try {
      const isSaved = wishlistIdSet.has(productId);
      const data = isSaved
        ? await apiRequest(`/wishlist/${productId}`, { method: 'DELETE', token })
        : await apiRequest('/wishlist', { method: 'POST', body: { productId }, token });
      setWishlist(data.products || []);
    } catch (err) {
      setProductError(err.message);
      setWishlistError(err.message);
    } finally {
      setBusyWishlistProductId('');
    }
  };

  const handleRemoveFromWishlist = async (productId) => {
    setWishlistError('');
    setBusyWishlistProductId(productId);
    try {
      const data = await apiRequest(`/wishlist/${productId}`, { method: 'DELETE', token });
      setWishlist(data.products || []);
    } catch (err) {
      setWishlistError(err.message);
    } finally {
      setBusyWishlistProductId('');
    }
  };

  const handleOpenCart = async () => {
    setActivePage('cart');
    if (!token) return;
    setLoadingCart(true);
    setCartError('');
    try {
      const data = await apiRequest('/cart', { token });
      setCart(data.cart || EMPTY_CART);
    } catch (err) {
      setCartError(err.message);
    } finally {
      setLoadingCart(false);
    }
  };

  const handleOpenWishlist = async () => {
    setActivePage('wishlist');
    if (!token) return;
    setLoadingWishlist(true);
    setWishlistError('');
    try {
      const data = await apiRequest('/wishlist', { token });
      setWishlist(data.products || []);
    } catch (err) {
      setWishlistError(err.message);
    } finally {
      setLoadingWishlist(false);
    }
  };

  const handleOpenOrders = async () => {
    setActivePage('orders');
    if (!token) return;
    setLoadingOrders(true);
    setOrdersError('');
    try {
      const data = await apiRequest('/orders', { token });
      setOrders(data.orders || []);
    } catch (err) {
      setOrdersError(err.message);
    } finally {
      setLoadingOrders(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId, orderStatus) => {
    setOrdersError('');
    try {
      const data = await apiRequest(`/orders/${orderId}/status`, {
        method: 'PATCH',
        body: { orderStatus },
        token,
      });
      setOrders((prev) => prev.map((o) => (o._id === orderId ? data.order : o)));
    } catch (err) {
      setOrdersError(err.message);
    }
  };

  const handleOpenDashboard = async () => {
    setActivePage('dashboard');
    if (!token) return;
    setLoadingDashboard(true);
    setDashboardError('');
    try {
      const data = await apiRequest('/dashboard/stats', { token });
      setDashboardStats(data.stats || null);
    } catch (err) {
      setDashboardError(err.message);
    } finally {
      setLoadingDashboard(false);
    }
  };

  const handleRefreshCart = async () => {
    if (!token) return;
    const data = await apiRequest('/cart', { token });
    setCart(data.cart || EMPTY_CART);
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
          <div className="flex items-center gap-6">
            <div>
              <h1 className="text-xl font-bold text-white">LumosCart</h1>
              <p className="text-xs text-slate-400">E-Commerce Storefront</p>
            </div>

            <nav className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActivePage('products')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  activePage === 'products'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                Products
              </button>
              <button
                type="button"
                onClick={handleOpenWishlist}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  activePage === 'wishlist'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                Wishlist ({activeWishlist.length})
              </button>
              <button
                type="button"
                onClick={handleOpenCart}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  activePage === 'cart'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                Cart ({activeCart.totalItems})
              </button>
              <button
                type="button"
                onClick={handleOpenOrders}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  activePage === 'orders'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                Orders
              </button>
              {activeUser?.role === 'admin' && (
                <button
                  type="button"
                  onClick={handleOpenDashboard}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    activePage === 'dashboard'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Dashboard
                </button>
              )}
            </nav>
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
        {activePage === 'cart' ? (
          <CartPage
            cart={activeCart}
            loading={loadingCart}
            error={cartError}
            busyProductId={busyCartProductId}
            isAuthenticated={Boolean(activeUser)}
            token={token}
            user={activeUser}
            onUpdateQuantity={handleUpdateCartQuantity}
            onRemoveItem={handleRemoveCartItem}
            onClearCart={handleClearCart}
            onRefreshCart={handleRefreshCart}
            onBrowseProducts={() => setActivePage('products')}
            onViewOrders={handleOpenOrders}
          />
        ) : activePage === 'wishlist' ? (
          <WishlistPage
            products={activeWishlist}
            loading={loadingWishlist}
            error={wishlistError}
            busyProductId={busyWishlistProductId || busyCartProductId}
            isAuthenticated={Boolean(activeUser)}
            onAddToCart={handleAddToCart}
            onRemoveFromWishlist={handleRemoveFromWishlist}
            onBrowseProducts={() => setActivePage('products')}
          />
        ) : activePage === 'orders' ? (
          <OrdersPage
            orders={orders}
            loading={loadingOrders}
            error={ordersError}
            user={activeUser}
            onUpdateStatus={handleUpdateOrderStatus}
            onBrowseProducts={() => setActivePage('products')}
          />
        ) : activePage === 'dashboard' && activeUser?.role === 'admin' ? (
          <DashboardPage
            stats={dashboardStats}
            loading={loadingDashboard}
            error={dashboardError}
          />
        ) : (
          <>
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
                {products.map((product) => {
                  const outOfStock = product.stock <= 0;
                  const isWishlisted = wishlistIdSet.has(product._id);
                  return (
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
                            &#8377;{Number(product.price).toFixed(2)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">
                          {product.category} &middot;{' '}
                          {outOfStock ? 'Out of stock' : `Stock: ${product.stock}`}
                        </p>
                        <p className="text-sm text-slate-300 line-clamp-2 flex-1">
                          {product.description}
                        </p>
                        {product.seller?.name && (
                          <p className="text-xs text-slate-500">Seller: {product.seller.name}</p>
                        )}

                        <div className="flex gap-2 pt-2 border-t border-slate-800">
                          <button
                            type="button"
                            disabled={outOfStock || busyCartProductId === product._id}
                            onClick={() => handleAddToCart(product._id)}
                            className="flex-1 rounded-lg bg-indigo-600 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-40"
                          >
                            {outOfStock
                              ? 'Out of Stock'
                              : busyCartProductId === product._id
                                ? 'Adding...'
                                : 'Add to Cart'}
                          </button>
                          <button
                            type="button"
                            disabled={busyWishlistProductId === product._id}
                            onClick={() => handleToggleWishlist(product._id)}
                            className={`rounded-lg border px-3 py-1.5 text-xs transition ${
                              isWishlisted
                                ? 'border-pink-500/50 bg-pink-500/15 text-pink-300'
                                : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            {isWishlisted ? 'Wishlisted' : 'Wishlist'}
                          </button>
                        </div>

                        {canModifyProduct(product) && (
                          <div className="flex gap-2 pt-1">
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
                  );
                })}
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
          </>
        )}
      </main>
    </div>
  );
}

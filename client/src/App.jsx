import { useCallback, useEffect, useMemo, useState } from 'react';
import CartPage from './components/CartPage';
import DashboardPage from './components/DashboardPage';
import Footer from './components/Footer';
import Header from './components/Header';
import { AlertIcon, HeartIcon, PlusIcon } from './components/Icons';
import OrdersPage from './components/OrdersPage';
import ProductForm from './components/ProductForm';
import ProductSkeleton from './components/ProductSkeleton';
import WishlistPage from './components/WishlistPage';
import { apiRequest } from './services/api';

const TOKEN_STORAGE_KEY = 'lumoscart_token';
const EMPTY_CART = { items: [], totalItems: 0, subtotal: 0 };
const VALID_PAGES = ['products', 'cart', 'wishlist', 'orders', 'dashboard'];

const getPageFromHash = () => {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  return VALID_PAGES.includes(hash) ? hash : 'products';
};

export default function App() {
  const [activePage, setActivePage] = useState(getPageFromHash);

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
  const [sortBy, setSortBy] = useState('newest');
  const [onlyMyProducts, setOnlyMyProducts] = useState(false);

  const [showAddForm, setShowAddForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  const activeUser = token ? user : null;
  const activeCart = token ? cart : EMPTY_CART;
  const activeWishlist = token ? wishlist : [];
  const canManageProducts =
    activeUser && (activeUser.role === 'admin' || activeUser.role === 'sales');

  const wishlistIdSet = new Set(activeWishlist.map((item) => item._id));

  const canModifyProduct = useCallback(
    (product) => {
      if (!activeUser) return false;
      if (activeUser.role === 'admin') return true;
      if (activeUser.role === 'sales') {
        const sellerId = typeof product.seller === 'object' ? product.seller?._id : product.seller;
        return sellerId === activeUser.id;
      }
      return false;
    },
    [activeUser],
  );

  const navigateTo = useCallback((nextPage) => {
    const target = VALID_PAGES.includes(nextPage) ? nextPage : 'products';
    setActivePage(target);
    window.location.hash = target;
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      setActivePage(getPageFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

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

  // Fetch orders or dashboard stats if user refreshes directly on #orders or #dashboard
  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    if (activePage === 'orders') {
      apiRequest('/orders', { token })
        .then((data) => {
          if (!cancelled) {
            setOrders(data.orders || []);
            setOrdersError('');
          }
        })
        .catch((err) => {
          if (!cancelled) setOrdersError(err.message);
        });
    } else if (activePage === 'dashboard' && activeUser?.role === 'admin') {
      apiRequest('/dashboard/stats', { token })
        .then((data) => {
          if (!cancelled) {
            setDashboardStats(data.stats || null);
            setDashboardError('');
          }
        })
        .catch((err) => {
          if (!cancelled) setDashboardError(err.message);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [activePage, token, activeUser?.role]);

  const displayedProducts = useMemo(() => {
    const base =
      onlyMyProducts && activeUser?.role === 'sales'
        ? products.filter((p) => {
            const sellerId = typeof p.seller === 'object' ? p.seller?._id : p.seller;
            return sellerId === activeUser.id;
          })
        : products;

    const sorted = [...base];
    if (sortBy === 'price-asc') {
      sorted.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (sortBy === 'price-desc') {
      sorted.sort((a, b) => Number(b.price) - Number(a.price));
    } else if (sortBy === 'name-asc') {
      sorted.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    }
    return sorted;
  }, [products, sortBy, onlyMyProducts, activeUser]);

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
      return true;
    } catch (err) {
      setAuthError(err.message);
      return false;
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
    setOrders([]);
    setDashboardStats(null);
    setOnlyMyProducts(false);
    setShowAddForm(false);
    setEditingProduct(null);
    navigateTo('products');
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
      setProductError('Please sign in from the account menu to add items to your cart.');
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
      setProductError('Please sign in from the account menu to save items to your wishlist.');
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

  const handleNavigate = async (targetPage) => {
    navigateTo(targetPage);
    if (!token) return;

    if (targetPage === 'cart') {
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
    } else if (targetPage === 'wishlist') {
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
    } else if (targetPage === 'orders') {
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
    } else if (targetPage === 'dashboard' && activeUser?.role === 'admin') {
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

  const handleHeaderSearchSubmit = (event) => {
    event.preventDefault();
    navigateTo('products');
    setPage(1);
    setAppliedFilters({ ...filters });
  };

  const handleResetFilters = () => {
    const empty = { search: '', category: '', minPrice: '', maxPrice: '' };
    setFilters(empty);
    setAppliedFilters(empty);
    setSortBy('newest');
    setOnlyMyProducts(false);
    setPage(1);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-stone-900">
      <Header
        activePage={activePage}
        user={activeUser}
        cartCount={activeCart.totalItems}
        wishlistCount={activeWishlist.length}
        headerSearch={filters.search}
        onHeaderSearchChange={(val) => setFilters((f) => ({ ...f, search: val }))}
        onHeaderSearchSubmit={handleHeaderSearchSubmit}
        onNavigate={handleNavigate}
        authEmail={authEmail}
        authPassword={authPassword}
        authError={authError}
        authLoading={authLoading}
        onAuthEmailChange={setAuthEmail}
        onAuthPasswordChange={setAuthPassword}
        onLogin={handleLogin}
        onLogout={handleLogout}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-8 sm:px-6">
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
            onBrowseProducts={() => handleNavigate('products')}
            onViewOrders={() => handleNavigate('orders')}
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
            onBrowseProducts={() => handleNavigate('products')}
          />
        ) : activePage === 'orders' ? (
          <OrdersPage
            orders={orders}
            loading={loadingOrders}
            error={ordersError}
            user={activeUser}
            onUpdateStatus={handleUpdateOrderStatus}
            onBrowseProducts={() => handleNavigate('products')}
          />
        ) : activePage === 'dashboard' && activeUser?.role === 'admin' ? (
          <DashboardPage
            stats={dashboardStats}
            loading={loadingDashboard}
            error={dashboardError}
          />
        ) : (
          <>
            <section className="rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 shadow-2xs">
              <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
                <div className="max-w-xl space-y-2">
                  <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                    Curated Essentials &middot; INR Storefront
                  </span>
                  <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
                    Thoughtful products, verified checkout.
                  </h1>
                  <p className="text-sm text-stone-600">
                    Browse the catalog, save favorites to your wishlist, and check out securely with
                    server-verified Razorpay Test Mode payments.
                  </p>
                </div>

                {canManageProducts && !showAddForm && !editingProduct && (
                  <div className="flex flex-wrap items-center gap-3">
                    {activeUser?.role === 'sales' && (
                      <button
                        type="button"
                        onClick={() => setOnlyMyProducts((prev) => !prev)}
                        className={`rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
                          onlyMyProducts
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                            : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                        }`}
                      >
                        {onlyMyProducts ? 'Showing My Products' : 'My Products'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowAddForm(true)}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                    >
                      <PlusIcon className="h-4 w-4" />
                      Add Product
                    </button>
                  </div>
                )}
              </div>
            </section>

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

            <section
              aria-label="Filter and sort products"
              className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs"
            >
              <form
                onSubmit={handleApplyFilters}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6 lg:items-end"
              >
                <div className="lg:col-span-2">
                  <label htmlFor="filter-search" className="block text-xs font-medium text-stone-600 mb-1">
                    Keyword
                  </label>
                  <input
                    id="filter-search"
                    type="text"
                    placeholder="Search by name or description..."
                    value={filters.search}
                    onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="filter-category" className="block text-xs font-medium text-stone-600 mb-1">
                    Category
                  </label>
                  <input
                    id="filter-category"
                    type="text"
                    placeholder="e.g. Electronics"
                    value={filters.category}
                    onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="filter-min" className="block text-xs font-medium text-stone-600 mb-1">
                      Min (&#8377;)
                    </label>
                    <input
                      id="filter-min"
                      type="number"
                      min="0"
                      step="0.01"
                      value={filters.minPrice}
                      onChange={(e) => setFilters((f) => ({ ...f, minPrice: e.target.value }))}
                      className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="filter-max" className="block text-xs font-medium text-stone-600 mb-1">
                      Max (&#8377;)
                    </label>
                    <input
                      id="filter-max"
                      type="number"
                      min="0"
                      step="0.01"
                      value={filters.maxPrice}
                      onChange={(e) => setFilters((f) => ({ ...f, maxPrice: e.target.value }))}
                      className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="sort-products" className="block text-xs font-medium text-stone-600 mb-1">
                    Sort by
                  </label>
                  <select
                    id="sort-products"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  >
                    <option value="newest">Newest</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                    <option value="name-asc">Name: A to Z</option>
                  </select>
                </div>

                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 rounded-xl bg-stone-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-stone-800"
                  >
                    Apply
                  </button>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
                  >
                    Reset
                  </button>
                </div>
              </form>
            </section>

            {productError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
              >
                <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{productError}</span>
              </div>
            )}

            {loadingProducts ? (
              <ProductSkeleton />
            ) : displayedProducts.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center shadow-2xs space-y-3">
                <p className="text-base font-semibold text-stone-900">No products match your filters</p>
                <p className="text-sm text-stone-500">
                  Try clearing your search or adjusting the price range.
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {displayedProducts.map((product) => {
                  const outOfStock = product.stock <= 0;
                  const isWishlisted = wishlistIdSet.has(product._id);

                  return (
                    <article
                      key={product._id}
                      className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xs transition hover:shadow-md"
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-stone-100">
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                        />
                        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-stone-700 backdrop-blur">
                          {product.category}
                        </span>
                        <button
                          type="button"
                          disabled={busyWishlistProductId === product._id}
                          onClick={() => handleToggleWishlist(product._id)}
                          aria-label={
                            isWishlisted
                              ? `Remove ${product.name} from wishlist`
                              : `Add ${product.name} to wishlist`
                          }
                          className={`absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                            isWishlisted
                              ? 'border-rose-200 bg-rose-50 text-rose-600'
                              : 'border-stone-200 bg-white/90 text-stone-600 hover:text-rose-600'
                          }`}
                        >
                          <HeartIcon className="h-4 w-4" filled={isWishlisted} />
                        </button>
                      </div>

                      <div className="flex flex-1 flex-col p-5 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="font-semibold text-stone-900 leading-snug">
                            {product.name}
                          </h3>
                          <span className="text-base font-bold text-emerald-800 shrink-0">
                            &#8377;{Number(product.price).toFixed(2)}
                          </span>
                        </div>

                        <p className="text-sm text-stone-600 line-clamp-2 flex-1">
                          {product.description}
                        </p>

                        <div className="flex items-center justify-between text-xs text-stone-500">
                          <span
                            className={`font-medium ${
                              outOfStock ? 'text-rose-600' : 'text-stone-600'
                            }`}
                          >
                            {outOfStock ? 'Out of stock' : `${product.stock} in stock`}
                          </span>
                          {product.seller?.name && <span>By {product.seller.name}</span>}
                        </div>

                        <div className="pt-2 border-t border-stone-100 space-y-2">
                          <button
                            type="button"
                            disabled={outOfStock || busyCartProductId === product._id}
                            onClick={() => handleAddToCart(product._id)}
                            className="w-full rounded-xl bg-emerald-700 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:bg-stone-200 disabled:text-stone-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                          >
                            {outOfStock
                              ? 'Out of Stock'
                              : busyCartProductId === product._id
                                ? 'Adding to Cart...'
                                : 'Add to Cart'}
                          </button>

                          {canModifyProduct(product) && (
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setShowAddForm(false);
                                  setEditingProduct(product);
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                className="flex-1 rounded-xl border border-stone-200 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(product._id)}
                                className="flex-1 rounded-xl border border-rose-200 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {totalPages > 1 && (
              <nav
                aria-label="Pagination"
                className="flex items-center justify-center gap-3 pt-2"
              >
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-xs font-medium text-stone-600">
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-40"
                >
                  Next
                </button>
              </nav>
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}

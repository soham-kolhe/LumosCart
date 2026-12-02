import { useEffect, useRef, useState } from 'react';
import {
  CloseIcon,
  HeartIcon,
  MenuIcon,
  SearchIcon,
  ShoppingBagIcon,
  UserIcon,
} from './Icons';

export default function Header({
  activePage,
  user,
  cartCount,
  wishlistCount,
  headerSearch,
  onHeaderSearchChange,
  onHeaderSearchSubmit,
  onNavigate,
  authEmail,
  authPassword,
  authError,
  authLoading,
  onAuthEmailChange,
  onAuthPasswordChange,
  onLogin,
  onLogout,
}) {
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const accountRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (accountRef.current && !accountRef.current.contains(event.target)) {
        setAccountOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setAccountOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const navItems = [
    { id: 'products', label: 'Storefront' },
    ...(user ? [{ id: 'orders', label: 'Orders' }] : []),
    ...(user?.role === 'admin' ? [{ id: 'dashboard', label: 'Dashboard' }] : []),
  ];

  const handleNavClick = (pageId) => {
    onNavigate(pageId);
    setMobileMenuOpen(false);
  };

  const handleLoginSubmit = async (event) => {
    const ok = await onLogin(event);
    if (ok) {
      setAccountOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => handleNavClick('products')}
            className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-lg"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-xs">
              <ShoppingBagIcon className="h-5 w-5" />
            </span>
            <div>
              <span className="block text-lg font-bold tracking-tight text-stone-900">
                LumosCart
              </span>
              <span className="hidden text-[11px] text-stone-500 sm:block">
                Curated Storefront
              </span>
            </div>
          </button>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  activePage === item.id
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        <form
          onSubmit={onHeaderSearchSubmit}
          className="hidden flex-1 max-w-xs lg:flex items-center relative"
          role="search"
        >
          <SearchIcon className="pointer-events-none absolute left-3 h-4 w-4 text-stone-400" />
          <input
            type="search"
            value={headerSearch}
            onChange={(e) => onHeaderSearchChange(e.target.value)}
            placeholder="Search products..."
            aria-label="Search products"
            className="w-full rounded-full border border-stone-200 bg-stone-50 py-1.5 pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </form>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleNavClick('wishlist')}
            aria-label={`Wishlist (${wishlistCount} items)`}
            className={`relative flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
              activePage === 'wishlist'
                ? 'bg-emerald-50 text-emerald-800'
                : 'text-stone-700 hover:bg-stone-100'
            }`}
          >
            <HeartIcon className="h-4 w-4" filled={wishlistCount > 0} />
            <span className="hidden sm:inline">Wishlist</span>
            <span className="rounded-full bg-stone-100 px-1.5 py-0.5 text-xs font-semibold text-stone-700">
              {wishlistCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNavClick('cart')}
            aria-label={`Shopping cart (${cartCount} items)`}
            className={`relative flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
              activePage === 'cart'
                ? 'bg-emerald-50 text-emerald-800'
                : 'text-stone-700 hover:bg-stone-100'
            }`}
          >
            <ShoppingBagIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Cart</span>
            <span className="rounded-full bg-emerald-700 px-1.5 py-0.5 text-xs font-semibold text-white">
              {cartCount}
            </span>
          </button>

          <div className="relative" ref={accountRef}>
            <button
              type="button"
              onClick={() => setAccountOpen((prev) => !prev)}
              aria-expanded={accountOpen}
              aria-haspopup="true"
              className="flex items-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-sm font-medium text-stone-800 shadow-2xs transition hover:bg-stone-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <UserIcon className="h-4 w-4 text-stone-500" />
              <span className="hidden sm:inline max-w-[110px] truncate">
                {user ? user.name : 'Sign In'}
              </span>
              {user && (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
                  {user.role}
                </span>
              )}
            </button>

            {accountOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-stone-200 bg-white p-4 shadow-lg">
                {user ? (
                  <div className="space-y-3">
                    <div className="border-b border-stone-100 pb-3">
                      <p className="text-sm font-semibold text-stone-900">{user.name}</p>
                      <p className="text-xs text-stone-500 truncate">{user.email}</p>
                      <span className="mt-1.5 inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                        Role: {user.role}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        handleNavClick('orders');
                        setAccountOpen(false);
                      }}
                      className="w-full rounded-lg px-3 py-2 text-left text-sm text-stone-700 hover:bg-stone-100"
                    >
                      My Orders
                    </button>
                    {user.role === 'admin' && (
                      <button
                        type="button"
                        onClick={() => {
                          handleNavClick('dashboard');
                          setAccountOpen(false);
                        }}
                        className="w-full rounded-lg px-3 py-2 text-left text-sm text-stone-700 hover:bg-stone-100"
                      >
                        Admin Dashboard
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onLogout();
                        setAccountOpen(false);
                      }}
                      className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
                    >
                      Sign Out
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleLoginSubmit} className="space-y-3">
                    <div>
                      <h3 className="text-sm font-semibold text-stone-900">Sign in to LumosCart</h3>
                      <p className="text-xs text-stone-500">
                        Access cart, wishlist, and role features.
                      </p>
                    </div>
                    {authError && (
                      <div
                        role="alert"
                        className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
                      >
                        {authError}
                      </div>
                    )}
                    <div>
                      <label htmlFor="header-email" className="block text-xs font-medium text-stone-700 mb-1">
                        Email
                      </label>
                      <input
                        id="header-email"
                        type="email"
                        required
                        value={authEmail}
                        onChange={(e) => onAuthEmailChange(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      />
                    </div>
                    <div>
                      <label htmlFor="header-password" className="block text-xs font-medium text-stone-700 mb-1">
                        Password
                      </label>
                      <input
                        id="header-password"
                        type="password"
                        required
                        value={authPassword}
                        onChange={(e) => onAuthPasswordChange(e.target.value)}
                        placeholder="Enter password"
                        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="w-full rounded-lg bg-emerald-700 py-2 text-sm font-medium text-white transition hover:bg-emerald-800 disabled:opacity-50"
                    >
                      {authLoading ? 'Signing in...' : 'Sign In'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle mobile navigation"
            aria-expanded={mobileMenuOpen}
            className="rounded-lg p-2 text-stone-700 hover:bg-stone-100 md:hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            {mobileMenuOpen ? <CloseIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-stone-200 bg-white px-4 py-3 space-y-3 md:hidden">
          <form onSubmit={onHeaderSearchSubmit} className="relative" role="search">
            <SearchIcon className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="search"
              value={headerSearch}
              onChange={(e) => onHeaderSearchChange(e.target.value)}
              placeholder="Search products..."
              aria-label="Search products"
              className="w-full rounded-lg border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-sm text-stone-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </form>
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`rounded-lg px-3 py-2 text-left text-sm font-medium ${
                  activePage === item.id
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'text-stone-700 hover:bg-stone-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}

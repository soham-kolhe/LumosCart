import { useState } from 'react';
import { apiRequest } from '../services/api';
import { AlertIcon, ShoppingBagIcon } from './Icons';

export default function CartPage({
  cart,
  loading,
  error,
  busyProductId,
  isAuthenticated,
  token,
  user,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onRefreshCart,
  onBrowseProducts,
  onViewOrders,
}) {
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [checkoutSuccess, setCheckoutSuccess] = useState('');
  const [checkoutReviewNotice, setCheckoutReviewNotice] = useState('');

  const handleCheckout = async () => {
    setCheckoutError('');
    setCheckoutSuccess('');
    setCheckoutReviewNotice('');

    if (!window.Razorpay) {
      setCheckoutError('Razorpay Checkout SDK failed to load. Please refresh and try again.');
      return;
    }

    setCheckoutBusy(true);
    try {
      const orderPayload = await apiRequest('/payment/create-order', {
        method: 'POST',
        token,
      });

      const options = {
        key: orderPayload.keyId,
        amount: orderPayload.amount,
        currency: orderPayload.currency,
        name: 'LumosCart',
        description: 'LumosCart Order (Test Mode)',
        order_id: orderPayload.razorpayOrderId,
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
        },
        handler: async (response) => {
          try {
            const verifyRes = await apiRequest('/payment/verify', {
              method: 'POST',
              token,
              body: {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              },
            });
            if (verifyRes.requiresManualReview) {
              setCheckoutReviewNotice(
                verifyRes.message ||
                  'Payment captured, but stock was insufficient. Order flagged for manual refund review.',
              );
            } else {
              setCheckoutSuccess(
                `Payment verified! Order ${verifyRes.order._id} is now paid.`,
              );
            }
            await onRefreshCart();
          } catch (err) {
            setCheckoutError(err.message || 'Payment verification failed.');
          } finally {
            setCheckoutBusy(false);
          }
        },
        modal: {
          ondismiss: () => {
            setCheckoutError('Payment was cancelled. Your cart items have been preserved.');
            setCheckoutBusy(false);
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (failure) => {
        setCheckoutError(
          failure?.error?.description || 'Payment failed. Your cart items have been preserved.',
        );
        setCheckoutBusy(false);
      });
      rzp.open();
    } catch (err) {
      setCheckoutError(err.message || 'Unable to start checkout.');
      setCheckoutBusy(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <section className="rounded-2xl border border-stone-200 bg-white p-10 text-center shadow-xs space-y-3">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 text-stone-500">
          <ShoppingBagIcon className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-semibold text-stone-900">Your Shopping Cart</h2>
        <p className="text-sm text-stone-500">
          Please sign in from the account menu to view and manage your cart.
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

  const displayError = checkoutError || error;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-stone-900">Shopping Cart</h2>
          <p className="text-sm text-stone-500">
            {cart.totalItems} {cart.totalItems === 1 ? 'item' : 'items'} in your cart
          </p>
        </div>

        {cart.items.length > 0 && (
          <button
            type="button"
            disabled={loading || checkoutBusy}
            onClick={onClearCart}
            className="rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
          >
            Clear Cart
          </button>
        )}
      </div>

      {checkoutReviewNotice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <span>{checkoutReviewNotice}</span>
          <button
            type="button"
            onClick={onViewOrders}
            className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800"
          >
            View Orders
          </button>
        </div>
      )}

      {checkoutSuccess && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <span>{checkoutSuccess}</span>
          <button
            type="button"
            onClick={onViewOrders}
            className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
          >
            View Orders
          </button>
        </div>
      )}

      {displayError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{displayError}</span>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-stone-500">Loading your cart...</p>
      ) : cart.items.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center shadow-xs space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 text-stone-500">
            <ShoppingBagIcon className="h-6 w-6" />
          </div>
          <p className="text-base font-semibold text-stone-900">Your cart is empty</p>
          <p className="text-sm text-stone-500">
            Explore the storefront to add products to your cart.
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
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            {cart.items.map(({ product, quantity }) => {
              const isBusy = busyProductId === product._id || checkoutBusy;
              return (
                <div
                  key={product._id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-center gap-4">
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      className="h-20 w-20 rounded-xl object-cover border border-stone-200 bg-stone-100"
                    />
                    <div>
                      <h3 className="font-semibold text-stone-900">{product.name}</h3>
                      <p className="text-xs text-stone-500">
                        {product.category} &middot; &#8377;{Number(product.price).toFixed(2)} each
                      </p>
                      <p className="mt-1 text-xs text-stone-400">
                        Available stock: {product.stock}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="flex items-center rounded-xl border border-stone-200 bg-stone-50">
                      <button
                        type="button"
                        disabled={isBusy || quantity <= 1}
                        onClick={() => onUpdateQuantity(product._id, quantity - 1)}
                        className="px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-200/60 rounded-l-xl disabled:opacity-40"
                        aria-label={`Decrease quantity for ${product.name}`}
                      >
                        -
                      </button>
                      <span className="px-3 text-sm font-semibold text-stone-900">{quantity}</span>
                      <button
                        type="button"
                        disabled={isBusy || quantity >= product.stock}
                        onClick={() => onUpdateQuantity(product._id, quantity + 1)}
                        className="px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-200/60 rounded-r-xl disabled:opacity-40"
                        aria-label={`Increase quantity for ${product.name}`}
                      >
                        +
                      </button>
                    </div>

                    <span className="w-24 text-right text-sm font-bold text-stone-900">
                      &#8377;{(Number(product.price) * quantity).toFixed(2)}
                    </span>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onRemoveItem(product._id)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 hover:border-rose-200 disabled:opacity-40"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <aside className="h-fit rounded-2xl border border-stone-200 bg-white p-6 shadow-xs space-y-4">
            <h3 className="text-base font-semibold text-stone-900">Order Summary</h3>
            <div className="flex justify-between text-sm text-stone-600">
              <span>Items ({cart.totalItems})</span>
              <span>&#8377;{Number(cart.subtotal).toFixed(2)}</span>
            </div>
            <div className="border-t border-stone-100 pt-3 flex justify-between text-base font-bold text-stone-900">
              <span>Total (INR)</span>
              <span>&#8377;{Number(cart.subtotal).toFixed(2)}</span>
            </div>
            <button
              type="button"
              disabled={checkoutBusy || cart.items.length === 0}
              onClick={handleCheckout}
              className="w-full rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 disabled:opacity-50"
            >
              {checkoutBusy ? 'Processing Checkout...' : 'Checkout with Razorpay (Test Mode)'}
            </button>
            <p className="text-[11px] text-center text-stone-400">
              Amounts verified server-side in INR before order creation.
            </p>
          </aside>
        </div>
      )}
    </section>
  );
}

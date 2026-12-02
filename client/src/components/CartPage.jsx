import { useState } from 'react';
import { apiRequest } from '../services/api';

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

  const displayError = checkoutError || error;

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
            disabled={loading || checkoutBusy}
            onClick={onClearCart}
            className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs text-red-300 hover:bg-red-500/10 disabled:opacity-50"
          >
            Clear Cart
          </button>
        )}
      </div>

      {checkoutReviewNotice && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
          <span>{checkoutReviewNotice}</span>
          <button
            type="button"
            onClick={onViewOrders}
            className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-medium text-white hover:bg-amber-500"
          >
            View Orders
          </button>
        </div>
      )}

      {checkoutSuccess && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          <span>{checkoutSuccess}</span>
          <button
            type="button"
            onClick={onViewOrders}
            className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-500"
          >
            View Orders
          </button>
        </div>
      )}

      {displayError && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {displayError}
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
              const isBusy = busyProductId === product._id || checkoutBusy;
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
                        {product.category} &middot; &#8377;{Number(product.price).toFixed(2)} each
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

                    <span className="w-24 text-right text-sm font-semibold text-indigo-300">
                      &#8377;{(Number(product.price) * quantity).toFixed(2)}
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
              <span>&#8377;{Number(cart.subtotal).toFixed(2)}</span>
            </div>
            <div className="border-t border-slate-800 pt-3 flex justify-between text-base font-bold text-white">
              <span>Total (INR)</span>
              <span>&#8377;{Number(cart.subtotal).toFixed(2)}</span>
            </div>
            <button
              type="button"
              disabled={checkoutBusy || cart.items.length === 0}
              onClick={handleCheckout}
              className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {checkoutBusy ? 'Processing Checkout...' : 'Checkout with Razorpay (Test Mode)'}
            </button>
          </aside>
        </div>
      )}
    </section>
  );
}

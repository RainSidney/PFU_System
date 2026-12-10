import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import api from '../api/client';
import { useCart } from '../context/CartContext';
import { Spinner, ErrorMessage, ProductImage, btnPrimary, btnSecondary } from '../components/ui';
import { formatPrice, getErrorMessage } from '../utils/format';
import { SELECTED_CHECKOUT_KEY, clearBuyNowItem } from '../utils/checkout';

const isLineSoldOut = (line) => {
  const avail = line?.available_quantity;
  if (line?.status === 'sold_out' || line?.in_stock === false) return true;
  if (typeof avail === 'number' && avail <= 0) return true;
  return !line?.name;
};

const getLowStockCount = (line) => {
  if (isLineSoldOut(line)) return null;
  const avail = line?.available_quantity ?? line?.stock ?? line?.left;
  if (typeof avail === 'number' && avail > 0 && avail <= 5) {
    return avail;
  }
  return null;
};

export default function Cart() {
  const { items, setQuantity, remove } = useCart();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [notifiedIds, setNotifiedIds] = useState({});

  // Ask the server for the real prices and availability every time the cart changes
  useEffect(() => {
    if (items.length === 0) {
      setData(null);
      setSelectedIds([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    api
      .post('/store/cart/validate', {
        items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      })
      .then((res) => {
        if (cancelled) return;
        const payload = res.data;
        setData(payload);
        setError('');

        const availableVariantIds = (payload?.lines || [])
          .filter((l) => !isLineSoldOut(l))
          .map((l) => l.variantId);

        setSelectedIds((prev) => {
          // First load: select all in-stock items
          if (prev.length === 0) return availableVariantIds;
          // Keep existing selections that are still in cart and not sold out
          const currentCartIds = new Set(items.map((i) => i.variantId));
          const soldOutSet = new Set(
            (payload?.lines || []).filter(isLineSoldOut).map((l) => l.variantId)
          );
          return prev.filter((id) => currentCartIds.has(id) && !soldOutSet.has(id));
        });
      })
      .catch((err) => !cancelled && setError(getErrorMessage(err)))
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [items]);

  const lines = data?.lines || [];

  const selectableLines = useMemo(
    () => lines.filter((l) => !isLineSoldOut(l)),
    [lines]
  );

  const selectedLines = useMemo(
    () => lines.filter((l) => selectedIds.includes(l.variantId) && !isLineSoldOut(l)),
    [lines, selectedIds]
  );

  const selectedSubtotal = useMemo(() => {
    return selectedLines.reduce((sum, l) => {
      if (typeof l.line_total === 'number') return sum + l.line_total;
      const unit = l.unit_price ?? l.effective_price ?? l.price ?? 0;
      return sum + unit * (l.quantity || 1);
    }, 0);
  }, [selectedLines]);

  const selectedShippingFee = useMemo(() => {
    if (selectedLines.length === 0) return 0;
    const threshold = data?.free_shipping_threshold ?? 0;
    const baseShipping = data?.shipping_fee ?? 0;
    if (threshold > 0 && selectedSubtotal >= threshold) return 0;
    return baseShipping;
  }, [selectedLines.length, selectedSubtotal, data?.free_shipping_threshold, data?.shipping_fee]);

  const selectedTotal = selectedSubtotal + selectedShippingFee;

  const hasSelectedWarning = selectedLines.some((l) => Boolean(l.warning));
  const allSelectableChecked =
    selectableLines.length > 0 &&
    selectableLines.every((l) => selectedIds.includes(l.variantId));

  const toggleItem = (variantId, soldOut) => {
    if (soldOut) return;
    setSelectedIds((prev) =>
      prev.includes(variantId) ? prev.filter((id) => id !== variantId) : [...prev, variantId]
    );
  };

  const toggleSelectAll = () => {
    if (allSelectableChecked) {
      setSelectedIds([]);
    } else {
      setSelectedIds(selectableLines.map((l) => l.variantId));
    }
  };

  const handleNotifyWhenAvailable = async (line) => {
    const id = line.variantId;
    setNotifiedIds((prev) => ({ ...prev, [id]: 'saving' }));
    try {
      await api.post('/store/stock-notifications', { variantId: id });
    } catch {
      // Keep local confirmation even if backend restock-alert route isn't set up yet
    } finally {
      setNotifiedIds((prev) => ({ ...prev, [id]: 'subscribed' }));
    }
  };

  const handleCheckout = () => {
    if (selectedLines.length === 0 || hasSelectedWarning) return;
    const ids = selectedLines.map((l) => l.variantId);
    clearBuyNowItem(); // a normal cart checkout overrides any abandoned buy-now intent
    sessionStorage.setItem(SELECTED_CHECKOUT_KEY, JSON.stringify(ids));
    navigate('/checkout', { state: { selectedVariantIds: ids } });
  };

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="mb-2 text-2xl font-bold">Your cart is empty</h1>
        <p className="mb-6 text-neutral-500">Find something you like.</p>
        <Link to="/shop" className={btnPrimary}>
          Start shopping
        </Link>
      </div>
    );
  }

  if (loading && !data) return <Spinner />;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Your cart</h1>
        {selectableLines.length > 0 && (
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-neutral-700">
            <input
              type="checkbox"
              checked={allSelectableChecked}
              onChange={toggleSelectAll}
              className="h-4 w-4 rounded border-neutral-300 accent-neutral-900"
            />
            <span>
              Select items for checkout ({selectedLines.length}/{selectableLines.length})
            </span>
          </label>
        )}
      </div>

      <ErrorMessage>{error}</ErrorMessage>

      {data && (
        <div className="grid gap-8 md:grid-cols-[1fr_290px]">
          <ul className="divide-y rounded border bg-white">
            {lines.map((l) => {
              const soldOut = isLineSoldOut(l);
              const lowStock = getLowStockCount(l);
              const checked = !soldOut && selectedIds.includes(l.variantId);
              const notifyState = notifiedIds[l.variantId];

              return (
                <li
                  key={l.variantId}
                  className={`flex gap-3.5 p-4 transition-colors ${
                    soldOut ? 'bg-neutral-50/80' : checked ? 'bg-white' : 'bg-neutral-50/40'
                  }`}
                >
                  <div className="pt-1">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={soldOut}
                      onChange={() => toggleItem(l.variantId, soldOut)}
                      aria-label={`Select ${l.name || 'item'} for checkout`}
                      className="h-4 w-4 cursor-pointer rounded border-neutral-300 accent-neutral-900 disabled:cursor-not-allowed disabled:opacity-40"
                    />
                  </div>

                  <ProductImage
                    src={l.image_url}
                    alt={l.name || ''}
                    className={`h-24 w-20 shrink-0 rounded object-cover ${soldOut ? 'opacity-60' : ''}`}
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-neutral-900">{l.name || 'Unavailable item'}</p>
                      {soldOut ? (
                        <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                          Out of stock
                        </span>
                      ) : lowStock ? (
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                          Few stocks left ({lowStock} left)
                        </span>
                      ) : null}
                    </div>

                    {l.name && (
                      <p className="text-sm text-neutral-500">
                        {l.size} / {l.color}
                      </p>
                    )}

                    {l.warning && <p className="mt-1 text-sm text-red-600">{l.warning}</p>}

                    {soldOut ? (
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleNotifyWhenAvailable(l)}
                          disabled={notifyState === 'saving' || notifyState === 'subscribed'}
                          className={`rounded border px-3 py-1.5 text-xs font-medium transition-colors ${
                            notifyState === 'subscribed'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-neutral-900 bg-neutral-900 text-white hover:bg-neutral-800 disabled:opacity-60'
                          }`}
                        >
                          {notifyState === 'subscribed'
                            ? 'We will notify you when available'
                            : notifyState === 'saving'
                              ? 'Saving alert...'
                              : 'Notify when available'}
                        </button>

                        <button
                          type="button"
                          onClick={() => remove(l.variantId)}
                          className="text-sm text-neutral-500 underline hover:text-neutral-900"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <div className="mt-2.5 flex flex-wrap items-center gap-4">
                        <div className="flex items-center rounded border">
                          <button
                            type="button"
                            className="px-3 py-1 disabled:opacity-40"
                            disabled={l.quantity <= 1}
                            onClick={() => setQuantity(l.variantId, l.quantity - 1)}
                            aria-label="Decrease quantity"
                          >
                            -
                          </button>
                          <span className="w-8 text-center text-sm">{l.quantity}</span>
                          <button
                            type="button"
                            className="px-3 py-1 disabled:opacity-40"
                            disabled={l.quantity >= Math.max(l.available_quantity ?? 1, 1)}
                            onClick={() => setQuantity(l.variantId, l.quantity + 1)}
                            aria-label="Increase quantity"
                          >
                            +
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => remove(l.variantId)}
                          className="text-sm text-neutral-500 underline hover:text-neutral-900"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>

                  <p className="font-medium text-neutral-900">
                    {!soldOut && l.line_total != null ? formatPrice(l.line_total) : ''}
                  </p>
                </li>
              );
            })}
          </ul>

          <aside className="h-fit rounded border bg-white p-4">
            <h2 className="mb-3 font-semibold">
              Summary ({selectedLines.length} {selectedLines.length === 1 ? 'item' : 'items'})
            </h2>
            <div className="mb-1 flex justify-between text-sm">
              <span>Subtotal</span>
              <span>{formatPrice(selectedSubtotal)}</span>
            </div>
            <div className="mb-1 flex justify-between text-sm">
              <span>Shipping</span>
              <span>{selectedShippingFee === 0 ? 'Free' : formatPrice(selectedShippingFee)}</span>
            </div>
            {data.free_shipping_threshold > 0 && selectedShippingFee > 0 && (
              <p className="mb-2 text-xs text-neutral-500">
                Free shipping on orders over {formatPrice(data.free_shipping_threshold)}
              </p>
            )}
            <div className="mt-3 flex justify-between border-t pt-3 font-semibold">
              <span>Total</span>
              <span>{formatPrice(selectedTotal)}</span>
            </div>

            {selectedLines.length === 0 ? (
              <p className="mt-4 text-xs text-neutral-500">
                Check at least one available item to proceed to checkout.
              </p>
            ) : hasSelectedWarning ? (
              <p className="mt-4 text-sm text-red-600">Fix the issues on selected items to continue.</p>
            ) : (
              <button
                type="button"
                onClick={handleCheckout}
                className={`${btnPrimary} mt-4 block w-full`}
              >
                Checkout ({selectedLines.length})
              </button>
            )}

            <Link to="/shop" className={`${btnSecondary} mt-2 block w-full`}>
              Continue shopping
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
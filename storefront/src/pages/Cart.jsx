import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import api from '../api/client';
import { useCart } from '../context/CartContext';
import { Spinner, ErrorMessage, ProductImage, btnPrimary, btnSecondary } from '../components/ui';
import { formatPrice, getErrorMessage } from '../utils/format';

export default function Cart() {
  const { items, setQuantity, remove } = useCart();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Ask the server for the real prices and availability every time the cart changes
  useEffect(() => {
    if (items.length === 0) {
      setData(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    api
      .post('/store/cart/validate', {
        items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      })
      .then((res) => !cancelled && (setData(res.data), setError('')))
      .catch((err) => !cancelled && setError(getErrorMessage(err)))
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [items]);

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
      <h1 className="mb-6 text-2xl font-bold">Your cart</h1>
      <ErrorMessage>{error}</ErrorMessage>

      {data && (
        <div className="grid gap-8 md:grid-cols-[1fr_280px]">
          <ul className="divide-y rounded border bg-white">
            {data.lines.map((l) => (
              <li key={l.variantId} className="flex gap-4 p-4">
                <ProductImage src={l.image_url} alt={l.name || ''} className="h-24 w-20 shrink-0 rounded" />
                <div className="flex-1">
                  <p className="font-medium">{l.name || 'Unavailable item'}</p>
                  {l.name && <p className="text-sm text-neutral-500">{l.size} / {l.color}</p>}
                  {l.warning && <p className="mt-1 text-sm text-red-600">{l.warning}</p>}

                  <div className="mt-2 flex items-center gap-4">
                    <div className="flex items-center rounded border">
                      <button className="px-3 py-1 disabled:opacity-40" disabled={l.quantity <= 1} onClick={() => setQuantity(l.variantId, l.quantity - 1)} aria-label="Decrease quantity">-</button>
                      <span className="w-8 text-center text-sm">{l.quantity}</span>
                      <button className="px-3 py-1 disabled:opacity-40" disabled={l.quantity >= Math.max(l.available_quantity, 1)} onClick={() => setQuantity(l.variantId, l.quantity + 1)} aria-label="Increase quantity">+</button>
                    </div>
                    <button onClick={() => remove(l.variantId)} className="text-sm text-neutral-500 underline">
                      Remove
                    </button>
                  </div>
                </div>
                <p className="font-medium">{l.line_total != null ? formatPrice(l.line_total) : ''}</p>
              </li>
            ))}
          </ul>

          <aside className="h-fit rounded border bg-white p-4">
            <h2 className="mb-3 font-semibold">Summary</h2>
            <div className="mb-1 flex justify-between text-sm">
              <span>Subtotal</span>
              <span>{formatPrice(data.subtotal)}</span>
            </div>
            <div className="mb-1 flex justify-between text-sm">
              <span>Shipping</span>
              <span>{data.shipping_fee === 0 ? 'Free' : formatPrice(data.shipping_fee)}</span>
            </div>
            {data.free_shipping_threshold > 0 && data.shipping_fee > 0 && (
              <p className="mb-2 text-xs text-neutral-500">
                Free shipping on orders over {formatPrice(data.free_shipping_threshold)}
              </p>
            )}
            <div className="mt-3 flex justify-between border-t pt-3 font-semibold">
              <span>Total</span>
              <span>{formatPrice(data.total)}</span>
            </div>

            {data.ok ? (
              <Link to="/checkout" className={`${btnPrimary} mt-4 block w-full`}>
                Checkout
              </Link>
            ) : (
              <p className="mt-4 text-sm text-red-600">Fix the items marked above to continue.</p>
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

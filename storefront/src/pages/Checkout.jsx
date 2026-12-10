import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { Spinner, ErrorMessage, Notice, Field, inputClass, btnPrimary, btnSecondary } from '../components/ui';
import { formatPrice, getErrorMessage, paymentLabel } from '../utils/format';
import { SELECTED_CHECKOUT_KEY, readBuyNowItem, clearBuyNowItem } from '../utils/checkout';
import { uuid } from '../utils/uuid';

const emptyAddress = { recipient_name: '', phone: '', line1: '', line2: '', city: '', province: '', postal_code: '' };

export default function Checkout() {
  const { customer } = useAuth();
  const { items, remove } = useCart();
  const location = useLocation();
  const navigate = useNavigate();

  // "Buy now" hands over a single variant, including across the guest login
  // redirect, so the checkout receipt only lists that product.
  const stateBuyNow = location.state?.buyNowItem;
  const buyNowItem =
    Number.isInteger(stateBuyNow?.variantId) && stateBuyNow.quantity > 0
      ? stateBuyNow
      : readBuyNowItem();

  // Determine which cart items were checked for checkout
  const stateIds = location.state?.selectedVariantIds;
  const savedIds = (() => {
    try {
      const raw = sessionStorage.getItem(SELECTED_CHECKOUT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })();

  const targetVariantIds = Array.isArray(stateIds) && stateIds.length > 0 ? stateIds : savedIds;

  const checkoutItems = buyNowItem
    ? [{ variantId: buyNowItem.variantId, quantity: buyNowItem.quantity }]
    : Array.isArray(targetVariantIds) && targetVariantIds.length > 0
      ? items.filter((i) => targetVariantIds.includes(i.variantId))
      : items;

  const [summary, setSummary] = useState(null);
  const [settings, setSettings] = useState(null);
  const [saved, setSaved] = useState([]);
  const [loading, setLoading] = useState(true);

  const [choice, setChoice] = useState('new'); // 'new' or a saved address id
  const [address, setAddress] = useState({
    ...emptyAddress,
    recipient_name: `${customer?.first_name || ''} ${customer?.last_name || ''}`.trim(),
    phone: customer?.phone || '',
  });
  const [saveAddress, setSaveAddress] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [note, setNote] = useState('');
  const [agree, setAgree] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [needsVerify, setNeedsVerify] = useState(false);

  // One key per checkout. If the request is sent twice, the server returns the same order.
  const idempotencyKey = useRef(uuid());

  const loadSummary = () =>
    api
      .post('/store/cart/validate', {
        items: checkoutItems.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      })
      .then((res) => setSummary(res.data));

  useEffect(() => {
    if (checkoutItems.length === 0) {
      setLoading(false);
      return;
    }
    Promise.all([
      loadSummary(),
      api.get('/store/settings').then((r) => {
        setSettings(r.data);
        setPaymentMethod(r.data.payment_methods[0] || 'cod');
      }),
      api.get('/customer/addresses').then((r) => {
        setSaved(r.data);
        const def = r.data.find((a) => a.is_default) || r.data[0];
        if (def) setChoice(String(def.id));
      }),
    ])
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (checkoutItems.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="mb-4 text-2xl font-bold">No items selected for checkout</h1>
        <Link to="/cart" className={btnPrimary}>Back to cart</Link>
      </div>
    );
  }
  if (loading) return <Spinner />;

  const setField = (e) => setAddress({ ...address, [e.target.name]: e.target.value });

  const placeOrder = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setNeedsVerify(false);
    setSubmitting(true);

    const payload = {
      items: checkoutItems.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      paymentMethod,
      note: note || undefined,
    };
    if (choice === 'new') {
      payload.address = address;
      payload.saveAddress = saveAddress;
    } else {
      payload.addressId = Number(choice);
    }

    try {
      const res = await api.post('/customer/orders', payload, {
        headers: { 'Idempotency-Key': idempotencyKey.current },
      });

      // Remove only the checked-out cart items; buy-now orders never touch the cart.
      if (buyNowItem) {
        clearBuyNowItem();
      } else {
        checkoutItems.forEach((item) => remove(item.variantId));
      }
      sessionStorage.removeItem(SELECTED_CHECKOUT_KEY);

      navigate(`/order-confirmation/${res.data.order_number}`, { replace: true, state: { placed: true } });
    } catch (err) {
      const data = err.response?.data;
      setError(getErrorMessage(err));
      if (data?.code === 'EMAIL_NOT_VERIFIED') setNeedsVerify(true);
      if (data?.code === 'CART_CHANGED') loadSummary().catch(() => {}); // show what changed
    } finally {
      setSubmitting(false);
    }
  };

  const resend = async () => {
    try {
      const res = await api.post('/customer/auth/resend-verification');
      setNotice(res.data.message);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const hasProblem = summary && !summary.ok;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold">Checkout</h1>

      <form onSubmit={placeOrder} className="grid gap-8 md:grid-cols-[1fr_320px]">
        <div className="space-y-8">
          <ErrorMessage>{error}</ErrorMessage>
          <Notice>{notice}</Notice>
          {needsVerify && (
            <button type="button" onClick={resend} className={btnSecondary}>
              Resend verification email
            </button>
          )}

          <section>
            <h2 className="mb-3 font-semibold">Shipping address</h2>

            {saved.length > 0 && (
              <div className="mb-4 space-y-2">
                {saved.map((a) => (
                  <label key={a.id} className="flex cursor-pointer gap-3 rounded border bg-white p-3 text-sm">
                    <input type="radio" name="addr" checked={choice === String(a.id)} onChange={() => setChoice(String(a.id))} />
                    <span>
                      <strong>{a.recipient_name}</strong> ({a.phone})<br />
                      {a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.province} {a.postal_code}
                    </span>
                  </label>
                ))}
                <label className="flex cursor-pointer gap-3 rounded border bg-white p-3 text-sm">
                  <input type="radio" name="addr" checked={choice === 'new'} onChange={() => setChoice('new')} />
                  <span>Use a different address</span>
                </label>
              </div>
            )}

            {choice === 'new' && (
              <div className="rounded border bg-white p-4">
                <div className="grid gap-x-3 sm:grid-cols-2">
                  <Field label="Full name"><input name="recipient_name" value={address.recipient_name} onChange={setField} className={inputClass} required /></Field>
                  <Field label="Phone"><input name="phone" value={address.phone} onChange={setField} className={inputClass} required /></Field>
                </div>
                <Field label="Address"><input name="line1" value={address.line1} onChange={setField} className={inputClass} required /></Field>
                <Field label="Apartment, building, barangay (optional)"><input name="line2" value={address.line2} onChange={setField} className={inputClass} /></Field>
                <div className="grid gap-x-3 sm:grid-cols-3">
                  <Field label="City"><input name="city" value={address.city} onChange={setField} className={inputClass} required /></Field>
                  <Field label="Province / state"><input name="province" value={address.province} onChange={setField} className={inputClass} required /></Field>
                  <Field label="Postal code"><input name="postal_code" value={address.postal_code} onChange={setField} className={inputClass} required /></Field>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} />
                  Save this address for next time
                </label>
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-3 font-semibold">Payment method</h2>
            <div className="space-y-2">
              {(settings?.payment_methods || []).map((m) => (
                <label key={m} className="flex cursor-pointer gap-3 rounded border bg-white p-3 text-sm">
                  <input type="radio" name="pay" checked={paymentMethod === m} onChange={() => setPaymentMethod(m)} />
                  <span>
                    {paymentLabel[m] || m}
                    {m !== 'cod' && <span className="block text-xs text-neutral-500">Payment instructions are shown after you place the order.</span>}
                  </span>
                </label>
              ))}
            </div>
          </section>

          <section>
            <Field label="Order note (optional)">
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows="3" maxLength={500} className={inputClass} />
            </Field>
          </section>
        </div>

        <aside className="h-fit rounded border bg-white p-4">
          <h2 className="mb-3 font-semibold">Order summary</h2>
          <ul className="mb-3 space-y-2 text-sm">
            {summary?.lines.map((l) => (
              <li key={l.variantId}>
                <div className="flex justify-between gap-2">
                  <span>{l.name || 'Unavailable item'}{l.name && ` (${l.size} / ${l.color})`} x {l.quantity}</span>
                  <span>{l.line_total != null ? formatPrice(l.line_total) : ''}</span>
                </div>
                {l.warning && <p className="text-xs text-red-600">{l.warning}</p>}
              </li>
            ))}
          </ul>
          {summary && (
            <>
              <div className="flex justify-between text-sm"><span>Subtotal</span><span>{formatPrice(summary.subtotal)}</span></div>
              <div className="flex justify-between text-sm"><span>Shipping</span><span>{summary.shipping_fee === 0 ? 'Free' : formatPrice(summary.shipping_fee)}</span></div>
              <div className="mt-2 flex justify-between border-t pt-2 font-semibold"><span>Total</span><span>{formatPrice(summary.total)}</span></div>
            </>
          )}

          <label className="mt-4 flex gap-2 text-sm">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>I agree to the <Link to="/terms" target="_blank" className="underline">terms</Link> and <Link to="/shipping-returns" target="_blank" className="underline">shipping policy</Link>.</span>
          </label>

          <button type="submit" disabled={submitting || !agree || hasProblem || !paymentMethod} className={`${btnPrimary} mt-4 w-full`}>
            {submitting ? 'Placing order...' : 'Place order'}
          </button>
          {hasProblem && <p className="mt-2 text-xs text-red-600">Some items need attention. <Link to="/cart" className="underline">Back to cart</Link></p>}
        </aside>
      </form>
    </div>
  );
}
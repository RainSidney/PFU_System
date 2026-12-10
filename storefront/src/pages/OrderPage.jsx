import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import api from '../api/client';
import { Spinner, ErrorMessage, Notice, ProductImage, Field, inputClass, btnPrimary, btnSecondary } from '../components/ui';
import { formatPrice, formatDate, getErrorMessage, paymentLabel, statusLabel, statusStyles } from '../utils/format';
import { RETURN_REASON_LABEL, returnStatusInfo } from '../utils/returns';

const STEPS = ['pending', 'confirmed', 'packed', 'shipped', 'completed'];

// What the customer reads about the payment
const paymentText = (order) => {
  if (order.payment_status === 'paid') {
    return order.paid_at ? `Paid on ${formatDate(order.paid_at)}` : 'Paid';
  }
  if (order.payment_status === 'awaiting_verification') return 'Verifying your payment';
  if (order.payment_status === 'refunded') return 'Refunded';
  if (order.payment_status === 'partially_refunded') return 'Partially refunded';
  if (order.payment_status === 'failed') return 'Payment failed';
  return order.payment_method === 'cod' ? 'To be paid on delivery' : 'Waiting for payment';
};

export default function OrderPage() {
  const { orderNumber } = useParams();
  const location = useLocation();
  const justPlaced = Boolean(location.state?.placed);
  const justRequestedReturn = Boolean(location.state?.returnRequested);

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reference, setReference] = useState('');
  const [returnInfo, setReturnInfo] = useState(null);

  const load = () =>
    api
      .get(`/customer/orders/${orderNumber}`)
      .then((res) => setOrder(res.data))
      .catch((err) => setError(err.response?.status === 404 ? 'Order not found' : getErrorMessage(err)))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderNumber]);

  const loadReturns = () =>
    api
      .get(`/customer/orders/${orderNumber}/returns`)
      .then((res) => setReturnInfo(res.data))
      .catch(() => setReturnInfo(null));

  // Returns only make sense once the order was delivered
  useEffect(() => {
    if (order?.status !== 'completed') {
      setReturnInfo(null);
      return;
    }
    loadReturns();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.status, orderNumber]);

  const cancelReturn = async (returnNumber) => {
    if (!window.confirm('Cancel this return request?')) return;
    setError('');
    try {
      await api.post(`/customer/returns/${returnNumber}/cancel`);
      setNotice('Your return request was cancelled.');
      loadReturns();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const cancel = async () => {
    if (!window.confirm('Cancel this order?')) return;
    setError('');
    try {
      await api.post(`/customer/orders/${orderNumber}/cancel`);
      setNotice('Your order was cancelled.');
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const sendReference = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post(`/customer/orders/${orderNumber}/payment-reference`, {
        payment_reference: reference,
      });
      setNotice(res.data.message);
      setReference('');
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) return <Spinner />;
  if (!order) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <ErrorMessage>{error}</ErrorMessage>
        <Link to="/account/orders" className={btnSecondary}>My orders</Link>
      </div>
    );
  }

  const prepaid = order.payment_method === 'bank_transfer' || order.payment_method === 'ewallet';
  const stepIndex = STEPS.indexOf(order.status);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      {justPlaced && (
        <div className="mb-6 rounded bg-green-50 p-4 text-green-800">
          <p className="font-semibold">Thank you! Your order was placed.</p>
          <p className="text-sm">We also sent the details to your email.</p>
        </div>
      )}

      <ErrorMessage>{error}</ErrorMessage>
      <Notice>{notice}</Notice>
      {justRequestedReturn && (
        <Notice>Your return request was sent. We will email you once we have reviewed it.</Notice>
      )}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Order {order.order_number}</h1>
          <p className="text-sm text-neutral-500">Placed {formatDate(order.created_at)}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm ${statusStyles[order.status]}`}>{statusLabel[order.status]}</span>
      </div>

      {order.status === 'cancelled' ? (
        <p className="mb-6 rounded bg-red-50 p-3 text-sm text-red-700">
          This order was cancelled{order.cancelled_reason ? `: ${order.cancelled_reason}` : ''}.
        </p>
      ) : (
        <ol className="mb-8 flex">
          {STEPS.map((s, i) => (
            <li key={s} className="flex-1 text-center text-xs">
              <div className={`mx-auto mb-1 h-2 rounded ${i <= stepIndex ? 'bg-neutral-900' : 'bg-neutral-200'}`} />
              <span className={i <= stepIndex ? 'font-medium' : 'text-neutral-400'}>{statusLabel[s]}</span>
            </li>
          ))}
        </ol>
      )}

      {order.tracking_number && (
        <p className="mb-6 rounded border bg-white p-3 text-sm">
          Shipped via <strong>{order.courier || 'courier'}</strong>. Tracking number: <strong>{order.tracking_number}</strong>
        </p>
      )}

      {order.status === 'pending' && prepaid && order.payment_status !== 'paid' && (
        <section className="mb-6 rounded border border-yellow-300 bg-yellow-50 p-4">
          <h2 className="mb-2 font-semibold">How to pay</h2>
          <p className="mb-2 whitespace-pre-line text-sm">{order.payment_instructions}</p>
          <p className="mb-3 text-sm">
            Amount: <strong>{formatPrice(order.total_amount)}</strong>. Use <strong>{order.order_number}</strong> as the reference.
            {order.expires_at && <> Pay before {formatDate(order.expires_at)} or the order will be cancelled.</>}
          </p>

          {order.payment_status === 'awaiting_verification' ? (
            <p className="text-sm text-green-700">Reference received: {order.payment_reference}. We are verifying your payment.</p>
          ) : (
            <form onSubmit={sendReference}>
              <Field label="Already paid? Enter your payment reference number">
                <input value={reference} onChange={(e) => setReference(e.target.value)} className={inputClass} minLength={3} required />
              </Field>
              <button className={btnPrimary} type="submit">Submit reference</button>
            </form>
          )}
        </section>
      )}

      {order.payment_method === 'cod' &&
        order.payment_status !== 'paid' &&
        ['pending', 'confirmed', 'packed', 'shipped'].includes(order.status) && (
          <p className="mb-6 rounded border bg-white p-3 text-sm">
            {order.status === 'pending'
              ? `Cash on delivery. We will contact you to confirm this order. Please prepare ${formatPrice(order.total_amount)} for when it arrives.`
              : `Cash on delivery. Please prepare ${formatPrice(order.total_amount)} to pay when your order arrives.`}
          </p>
        )}

      <section className="mb-6 rounded border bg-white">
        <ul className="divide-y">
          {order.items.map((it, i) => (
            <li key={i} className="flex gap-3 p-3">
              <ProductImage src={it.image_url} alt={it.product_name || ''} className="h-16 w-14 rounded" />
              <div className="flex-1 text-sm">
                <p className="font-medium">{it.product_name}</p>
                <p className="text-neutral-500">{it.variant_label} x {it.quantity}</p>
                {order.status === 'completed' && it.product_id && (
                  <Link
                    to={`/product/${it.product_id}#reviews`}
                    className="mt-1 inline-block text-xs font-medium text-neutral-900 underline"
                  >
                    Write a review
                  </Link>
                )}
              </div>
              <p className="text-sm">{formatPrice(it.line_total)}</p>
            </li>
          ))}
        </ul>
        <div className="space-y-1 border-t p-3 text-sm">
          <div className="flex justify-between"><span>Subtotal</span><span>{formatPrice(order.subtotal)}</span></div>
          <div className="flex justify-between"><span>Shipping</span><span>{order.shipping_fee === 0 ? 'Free' : formatPrice(order.shipping_fee)}</span></div>
          <div className="flex justify-between font-semibold"><span>Total</span><span>{formatPrice(order.total_amount)}</span></div>
        </div>
      </section>

      <div className="mb-6 grid gap-4 text-sm sm:grid-cols-2">
        <div className="rounded border bg-white p-3">
          <p className="mb-1 font-semibold">Shipping to</p>
          <p className="text-neutral-600">{order.shipping_address}</p>
        </div>
        <div className="rounded border bg-white p-3">
          <p className="mb-1 font-semibold">Payment</p>
          <p className="text-neutral-600">{paymentLabel[order.payment_method]}</p>
          <p className="text-neutral-600">{paymentText(order)}</p>
        </div>
      </div>

      {returnInfo && (returnInfo.returns.length > 0 || returnInfo.eligible || order.status === 'completed') && (
        <section className="mb-6">
          <h2 className="mb-2 font-semibold">Returns</h2>

          {returnInfo.eligible && (
            <p className="mb-3 text-sm text-neutral-600">
              Something wrong with your order? You can request a return until {formatDate(`${returnInfo.window_ends}T00:00:00`)}.
            </p>
          )}
          {!returnInfo.eligible && returnInfo.returns.length === 0 && (
            <p className="mb-3 text-sm text-neutral-500">{returnInfo.reason}</p>
          )}

          <div className="space-y-3">
            {returnInfo.returns.map((r) => {
              const info = returnStatusInfo[r.status];
              return (
                <div key={r.id} className="rounded border bg-white p-3 text-sm">
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">{r.return_number}</p>
                    <span className={`rounded-full px-2 py-0.5 text-xs ${info.style}`}>{info.label}</span>
                  </div>
                  <p className="text-neutral-600">
                    {RETURN_REASON_LABEL[r.reason] || r.reason}:{' '}
                    {r.items.map((i) => `${i.product_name} (${i.variant_label}) x ${i.quantity}`).join(', ')}
                  </p>
                  <p className="mt-1 text-neutral-500">{info.text(r)}</p>
                  {r.status === 'approved' && returnInfo.instructions && (
                    <p className="mt-2 whitespace-pre-line rounded bg-yellow-50 p-2 text-xs text-neutral-700">
                      {returnInfo.instructions}
                      {'\n'}Return number: {r.return_number}
                    </p>
                  )}
                  {r.photo_count > 0 && (
                    <p className="mt-1 text-xs text-neutral-500">
                      {r.photo_count} photo{r.photo_count === 1 ? '' : 's'} attached
                    </p>
                  )}
                  {r.staff_note && <p className="mt-1 text-xs text-neutral-600">Note from the shop: {r.staff_note}</p>}
                  {r.status === 'requested' && (
                    <button onClick={() => cancelReturn(r.return_number)} className="mt-2 text-xs text-red-700 underline">
                      Cancel request
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="flex gap-3">
        <Link to="/account/orders" className={btnSecondary}>All orders</Link>
        {returnInfo?.eligible && (
          <Link to={`/account/orders/${orderNumber}/return`} className={btnPrimary}>Request a return</Link>
        )}
        {order.status === 'pending' && (
          <button onClick={cancel} className="rounded border border-red-300 px-5 py-2.5 text-red-700 hover:bg-red-50">
            Cancel order
          </button>
        )}
      </div>
    </div>
  );
}

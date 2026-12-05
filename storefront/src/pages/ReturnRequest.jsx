import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import api from '../api/client';
import { Spinner, ErrorMessage, ProductImage, Field, inputClass, btnPrimary, btnSecondary } from '../components/ui';
import { formatDate, getErrorMessage } from '../utils/format';
import { RETURN_REASONS } from '../utils/returns';
import PhotoPicker from '../components/PhotoPicker';

export default function ReturnRequest() {
  const { orderNumber } = useParams();
  const navigate = useNavigate();

  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [quantities, setQuantities] = useState({}); // order_item_id -> how many to return (0 = not selected)
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [photos, setPhotos] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get(`/customer/orders/${orderNumber}/returns`)
      .then((res) => setInfo(res.data))
      .catch((err) => setLoadError(err.response?.status === 404 ? 'Order not found' : getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [orderNumber]);

  if (loading) return <Spinner />;

  if (!info) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <ErrorMessage>{loadError}</ErrorMessage>
        <Link to="/account/orders" className={btnSecondary}>My orders</Link>
      </div>
    );
  }

  if (!info.eligible) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="mb-2 text-2xl font-bold">Return not available</h1>
        <p className="mb-6 text-neutral-600">{info.reason}</p>
        <Link to={`/account/orders/${orderNumber}`} className={btnSecondary}>Back to my order</Link>
      </div>
    );
  }

  const returnable = info.items.filter((i) => i.returnable > 0);
  const selected = returnable.filter((i) => (quantities[i.order_item_id] || 0) > 0);

  const toggle = (item) =>
    setQuantities((q) => ({ ...q, [item.order_item_id]: q[item.order_item_id] > 0 ? 0 : 1 }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');

    if (selected.length === 0) return setError('Choose at least one item to return.');
    if (!reason) return setError('Please choose a reason.');
    if (reason === 'other' && details.trim().length < 5) return setError('Please describe the problem.');

    setSubmitting(true);
    try {
      const data = new FormData();
      data.append('reason', reason);
      if (details.trim()) data.append('details', details.trim());
      data.append(
        'items',
        JSON.stringify(selected.map((i) => ({ orderItemId: i.order_item_id, quantity: quantities[i.order_item_id] })))
      );
      photos.forEach((p) => data.append('photos', p.file));

      await api.post(`/customer/orders/${orderNumber}/returns`, data);
      navigate(`/account/orders/${orderNumber}`, { replace: true, state: { returnRequested: true } });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="mb-1 text-2xl font-bold">Request a return</h1>
      <p className="mb-6 text-sm text-neutral-500">
        Order {orderNumber}. You can request a return until {formatDate(`${info.window_ends}T00:00:00`)}.
      </p>

      <form onSubmit={submit} className="space-y-6">
        <ErrorMessage>{error}</ErrorMessage>

        <section>
          <h2 className="mb-2 font-semibold">1. Which items?</h2>
          <ul className="divide-y rounded border bg-white">
            {returnable.map((item) => {
              const qty = quantities[item.order_item_id] || 0;
              return (
                <li key={item.order_item_id} className="flex items-center gap-3 p-3">
                  <input
                    type="checkbox"
                    checked={qty > 0}
                    onChange={() => toggle(item)}
                    aria-label={`Return ${item.product_name}`}
                  />
                  <ProductImage src={item.image_url} alt={item.product_name || ''} className="h-14 w-12 rounded" />
                  <div className="flex-1 text-sm">
                    <p className="font-medium">{item.product_name}</p>
                    <p className="text-neutral-500">{item.variant_label}</p>
                  </div>
                  {qty > 0 && item.returnable > 1 && (
                    <select
                      value={qty}
                      onChange={(e) => setQuantities((q) => ({ ...q, [item.order_item_id]: Number(e.target.value) }))}
                      className="rounded border border-neutral-300 bg-white px-2 py-1 text-sm"
                      aria-label="Quantity to return"
                    >
                      {Array.from({ length: item.returnable }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section>
          <h2 className="mb-2 font-semibold">2. What went wrong?</h2>
          <Field label="Reason">
            <select value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} required>
              <option value="">Choose a reason</option>
              {RETURN_REASONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </Field>
          <Field label={reason === 'other' ? 'Tell us what happened' : 'More details (optional)'}>
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              rows="4"
              maxLength={1000}
              className={inputClass}
              required={reason === 'other'}
            />
          </Field>
        </section>

        <section>
          <h2 className="mb-1 font-semibold">3. Photos (optional)</h2>
          <p className="mb-3 text-sm text-neutral-500">
            Clear photos of the item and the problem help us approve your return faster.
          </p>
          <PhotoPicker files={photos} onChange={setPhotos} max={5} />
        </section>

        <p className="text-xs text-neutral-500">
          We will review your request and email you. If it is approved, we will show you where to send the item back.
        </p>

        <div className="flex gap-3">
          <button type="submit" disabled={submitting} className={btnPrimary}>
            {submitting ? 'Sending...' : 'Send return request'}
          </button>
          <Link to={`/account/orders/${orderNumber}`} className={btnSecondary}>Cancel</Link>
        </div>
      </form>
    </div>
  );
}

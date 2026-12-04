import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import api from '../api/client';
import { Spinner, ErrorMessage, btnPrimary } from '../components/ui';
import {
  formatDate,
  formatPrice,
  getErrorMessage,
  paymentLabel,
  statusLabel,
  statusStyles,
} from '../utils/format';

const getShippingSummary = (order) => {
  const parts = [];

  const shipStatus =
    order?.shipping_status ||
    order?.delivery_status ||
    order?.fulfillment_status ||
    null;
  if (shipStatus) {
    parts.push(statusLabel[shipStatus] || String(shipStatus).replaceAll('_', ' '));
  }

  const courier = order?.courier || order?.shipping_carrier || order?.carrier;
  const tracking = order?.tracking_number || order?.tracking_code;
  if (courier && tracking) {
    parts.push(`${courier} · ${tracking}`);
  } else if (tracking) {
    parts.push(`Tracking: ${tracking}`);
  } else if (courier) {
    parts.push(courier);
  }

  const addr = order?.shipping_address || order?.address;
  if (typeof addr === 'string' && addr.trim()) {
    parts.push(addr.trim());
  } else if (addr && typeof addr === 'object') {
    const loc = [addr.city, addr.province].filter(Boolean).join(', ');
    if (loc) parts.push(`Ship to ${loc}`);
  } else if (order?.city || order?.province) {
    const loc = [order.city, order.province].filter(Boolean).join(', ');
    parts.push(`Ship to ${loc}`);
  }

  if (parts.length === 0) {
    if (order?.status === 'cancelled') return 'Order cancelled · No shipment';
    if (order?.status === 'completed') return 'Delivered / Fulfilled';
    return 'Standard shipping · Details inside';
  }

  return parts.join(' · ');
};

const getPaymentSummary = (order) => {
  const rawMethod = order?.payment_method || order?.paymentMethod;
  if (!rawMethod) return null;
  const label = paymentLabel?.[rawMethod] || String(rawMethod).toUpperCase();
  const payStatus = order?.payment_status;
  return payStatus ? `${label} (${String(payStatus).replaceAll('_', ' ')})` : label;
};

export default function OrderHistory() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/customer/orders')
      .then((res) => setOrders(Array.isArray(res.data) ? res.data : res.data?.data || []))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner />;

  return (
    <div>
      <ErrorMessage>{error}</ErrorMessage>
      {orders.length === 0 ? (
        <div className="rounded border bg-white py-10 text-center">
          <p className="mb-4 text-neutral-500">You have not placed any orders yet.</p>
          <Link to="/shop" className={btnPrimary}>
            Start shopping
          </Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {orders.map((o) => {
            const paymentText = getPaymentSummary(o);
            const shippingText = getShippingSummary(o);
            const itemCount = o.item_count ?? 0;

            return (
              <li key={o.order_number}>
                <Link
                  to={`/account/orders/${o.order_number}`}
                  className="group flex flex-col justify-between gap-3 rounded-lg border border-neutral-200 bg-white p-4 transition-all hover:border-neutral-400 hover:bg-neutral-50/70 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <p className="font-semibold tracking-tight text-neutral-900">
                        {o.order_number}
                      </p>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          statusStyles[o.status] || 'bg-neutral-100 text-neutral-700'
                        }`}
                      >
                        {statusLabel[o.status] || o.status}
                      </span>
                    </div>

                    <p className="text-sm text-neutral-500">
                      {formatDate(o.created_at)} · {itemCount}{' '}
                      {itemCount === 1 ? 'item' : 'items'}
                      {paymentText ? ` · ${paymentText}` : ''}
                    </p>

                    <p className="text-xs text-neutral-600">{shippingText}</p>
                  </div>

                  <div className="flex items-center justify-between gap-4 border-t border-neutral-100 pt-2.5 sm:justify-end sm:border-t-0 sm:pt-0">
                    <div className="text-left sm:text-right">
                      <p className="text-sm font-semibold text-neutral-900">
                        {formatPrice(o.total_amount)}
                      </p>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-neutral-500 transition-colors group-hover:text-neutral-900">
                        View order <span aria-hidden="true">→</span>
                      </span>
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import api from '../api/client';
import { Spinner, ErrorMessage, btnPrimary } from '../components/ui';
import { formatDate, formatPrice, getErrorMessage, statusLabel, statusStyles } from '../utils/format';

export default function OrderHistory() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/customer/orders')
      .then((res) => setOrders(res.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner />;

  return (
    <div>
      <ErrorMessage>{error}</ErrorMessage>
      {orders.length === 0 ? (
        <div className="py-10 text-center">
          <p className="mb-4 text-neutral-500">You have not placed any orders yet.</p>
          <Link to="/shop" className={btnPrimary}>Start shopping</Link>
        </div>
      ) : (
        <ul className="divide-y rounded border bg-white">
          {orders.map((o) => (
            <li key={o.order_number}>
              <Link to={`/account/orders/${o.order_number}`} className="flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-neutral-50">
                <div>
                  <p className="font-medium">{o.order_number}</p>
                  <p className="text-sm text-neutral-500">{formatDate(o.created_at)} · {o.item_count} items</p>
                </div>
                <div className="flex items-center gap-4">
                  <span className={`rounded-full px-3 py-1 text-xs ${statusStyles[o.status]}`}>{statusLabel[o.status]}</span>
                  <span className="font-medium">{formatPrice(o.total_amount)}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

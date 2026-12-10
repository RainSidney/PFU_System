import { useEffect, useState } from 'react';
import api from '../api/axios';
import { formatPrice, statusStyles } from '../utils/format';
import OrderDetailModal from '../components/OrderDetailModal';
import { FilterBar, SearchField, SelectField, DateField } from '../components/filters';
import { IconEye } from '../components/DashIcons';

const STATUSES = ['pending', 'confirmed', 'packed', 'shipped', 'completed', 'cancelled'];

const METHOD_LABEL = {
    cod: 'Cash on delivery',
    bank_transfer: 'Bank transfer',
    ewallet: 'E-wallet',
    card: 'Card',
};

const PAYMENT_LABEL = {
    unpaid: 'Unpaid',
    awaiting_verification: 'Awaiting verification',
    paid: 'Paid',
    failed: 'Failed',
    refunded: 'Refunded',
    partially_refunded: 'Partially refunded',
};

const PAYMENT_TEXT = {
    unpaid: 'text-amber-700',
    awaiting_verification: 'text-blue-700',
    paid: 'text-green-700',
    failed: 'text-red-700',
    refunded: 'text-gray-500',
    partially_refunded: 'text-orange-700',
};

const defaultFilters = {
    q: '',
    status: 'all',
    method: 'all',
    payment: 'all',
    handler: 'all',
    from: '',
    to: '',
    sort: 'newest',
};

export default function Orders() {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [filters, setFilters] = useState(defaultFilters);
    const [searchText, setSearchText] = useState('');
    const [selectedOrderId, setSelectedOrderId] = useState(null);

    // Wait until the user stops typing before asking the server
    useEffect(() => {
        const timer = setTimeout(() => setFilters((f) => ({ ...f, q: searchText })), 300);
        return () => clearTimeout(timer);
    }, [searchText]);

    const loadOrders = async () => {
        try {
            const params = {};
            Object.entries(filters).forEach(([key, value]) => {
                if (value && value !== 'all' && !(key === 'sort' && value === 'newest')) params[key] = value;
            });
            const res = await api.get('/orders/search', { params });
            setOrders(res.data);
            setError('');
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load orders');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadOrders();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [JSON.stringify(filters)]);

    const set = (key) => (value) => setFilters((f) => ({ ...f, [key]: value }));
    const active = JSON.stringify(filters) !== JSON.stringify(defaultFilters);

    const clearFilters = () => {
        setSearchText('');
        setFilters(defaultFilters);
    };

    return (
        <div className="p-6">
            <div className="mb-4">
                <h1 className="text-2xl font-bold">Orders</h1>
                <p className="text-gray-500">Order fulfillment and status management</p>
            </div>

            <FilterBar active={active} onClear={clearFilters}>
                <SearchField
                    value={searchText}
                    onChange={setSearchText}
                    placeholder="Order #, customer, email"
                />
                <SelectField
                    label="Status"
                    value={filters.status}
                    onChange={set('status')}
                    options={[{ value: 'all', label: 'All' }, ...STATUSES.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))]}
                />
                <SelectField
                    label="Payment method"
                    value={filters.method}
                    onChange={set('method')}
                    options={[{ value: 'all', label: 'All' }, ...Object.entries(METHOD_LABEL).map(([value, label]) => ({ value, label }))]}
                />
                <SelectField
                    label="Payment status"
                    value={filters.payment}
                    onChange={set('payment')}
                    options={[{ value: 'all', label: 'All' }, ...Object.entries(PAYMENT_LABEL).map(([value, label]) => ({ value, label }))]}
                />
                <SelectField
                    label="Handled by"
                    value={filters.handler}
                    onChange={set('handler')}
                    options={[
                        { value: 'all', label: 'Anyone' },
                        { value: 'me', label: 'Me' },
                        { value: 'unassigned', label: 'Unassigned' },
                    ]}
                />
                <DateField label="From" value={filters.from} onChange={set('from')} />
                <DateField label="To" value={filters.to} onChange={set('to')} />
                <SelectField
                    label="Sort by"
                    value={filters.sort}
                    onChange={set('sort')}
                    options={[
                        { value: 'newest', label: 'Newest first' },
                        { value: 'oldest', label: 'Oldest first' },
                        { value: 'total_desc', label: 'Total: high to low' },
                        { value: 'total_asc', label: 'Total: low to high' },
                    ]}
                />
            </FilterBar>

            {error && (
                <div className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">{error}</div>
            )}

            <div className="overflow-x-auto rounded-lg bg-white shadow">
                <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 text-gray-600">
                        <tr>
                            <th className="p-3">Order #</th>
                            <th className="p-3">Customer</th>
                            <th className="p-3">Date</th>
                            <th className="p-3">Items</th>
                            <th className="p-3">Total</th>
                            <th className="p-3">Payment</th>
                            <th className="p-3">Status</th>
                            <th className="p-3">Handled by</th>
                            <th className="p-3 text-right">Details</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan="9" className="p-6 text-center text-gray-500">
                                    Loading orders...
                                </td>
                            </tr>
                        ) : orders.length > 0 ? (
                            orders.map((o) => (
                                <tr
                                    key={o.id}
                                    onClick={() => setSelectedOrderId(o.id)}
                                    className="cursor-pointer border-t border-black/30 hover:bg-gray-50"
                                >
                                    <td className="p-3 font-medium">{o.order_number || `#${o.id}`}</td>
                                    <td className="p-3">
                                        {o.customer_name}
                                        {o.customer_email && (
                                            <span className="block text-xs text-gray-400">{o.customer_email}</span>
                                        )}
                                    </td>
                                    <td className="p-3">
                                        {o.created_at ? new Date(o.created_at).toLocaleDateString() : '-'}
                                    </td>
                                    <td className="p-3">{o.item_lines}</td>
                                    <td className="p-3">{formatPrice(o.total_amount)}</td>
                                    <td className="p-3">
                                        <span className="block">{METHOD_LABEL[o.payment_method] || o.payment_method}</span>
                                        <span className={`text-xs ${PAYMENT_TEXT[o.payment_status] || 'text-gray-500'}`}>
                                            {PAYMENT_LABEL[o.payment_status] || o.payment_status}
                                        </span>
                                    </td>
                                    <td className="p-3">
                                        <span
                                            className={`rounded-full px-2 py-1 text-xs capitalize ${
                                                statusStyles[o.status] || 'bg-gray-100 text-gray-700'
                                            }`}
                                        >
                                            {o.status}
                                        </span>
                                    </td>
                                    <td className="p-3 text-gray-600">{o.handled_by_name || '-'}</td>
                                    <td className="p-3 text-right">
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setSelectedOrderId(o.id);
                                            }}
                                            title="View order"
                                            aria-label="View order"
                                            className="p-1 text-gray-500 transition-colors hover:text-gray-700"
                                        >
                                            <IconEye className="h-4 w-4" />
                                        </button>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="9" className="p-6 text-center text-gray-500">
                                    No orders match your filters
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {orders.length === 500 && (
                <p className="mt-2 text-xs text-gray-500">Showing the first 500 matches. Narrow the filters to see more.</p>
            )}

            {selectedOrderId && (
                <OrderDetailModal
                    orderId={selectedOrderId}
                    onClose={() => setSelectedOrderId(null)}
                    onUpdated={() => loadOrders()}
                />
            )}
        </div>
    );
}

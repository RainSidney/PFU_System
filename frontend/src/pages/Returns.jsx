import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import api from '../api/axios';
import { formatPrice } from '../utils/format';
import { FilterBar, SearchField, SelectField, DateField } from '../components/filters';
import ReturnDetailModal from '../components/ReturnDetailModal';
import { REASON_LABEL, RETURN_STATUS_LABEL, RETURN_STATUS_STYLE } from '../utils/returns';
import { IconEye } from '../components/DashIcons';

const defaultFilters = { q: '', status: 'all', reason: 'all', from: '', to: '' };

export default function Returns() {
    const [params, setParams] = useSearchParams();
    const [returns, setReturns] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [filters, setFilters] = useState(defaultFilters);
    const [searchText, setSearchText] = useState('');
    // A link like /returns?open=12 opens that return straight away (the order window uses it)
    const [selectedId, setSelectedId] = useState(Number(params.get('open')) || null);

    useEffect(() => {
        const timer = setTimeout(() => setFilters((f) => ({ ...f, q: searchText })), 300);
        return () => clearTimeout(timer);
    }, [searchText]);

    const loadReturns = async () => {
        try {
            const query = {};
            Object.entries(filters).forEach(([key, value]) => {
                if (value && value !== 'all') query[key] = value;
            });
            const res = await api.get('/returns', { params: query });
            setReturns(res.data);
            setError('');
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load returns');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadReturns();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [JSON.stringify(filters)]);

    const set = (key) => (value) => setFilters((f) => ({ ...f, [key]: value }));
    const active = JSON.stringify(filters) !== JSON.stringify(defaultFilters);

    const clearFilters = () => {
        setSearchText('');
        setFilters(defaultFilters);
    };

    const closeModal = () => {
        setSelectedId(null);
        if (params.get('open')) setParams({}, { replace: true });
    };

    return (
        <div className="p-6">
            <div className="mb-4">
                <h1 className="text-2xl font-bold">Returns</h1>
                <p className="text-gray-500">Review return requests, restock items, and record refunds</p>
            </div>

            <FilterBar active={active} onClear={clearFilters}>
                <SearchField value={searchText} onChange={setSearchText} placeholder="Return #, order #, customer" />
                <SelectField
                    label="Status"
                    value={filters.status}
                    onChange={set('status')}
                    options={[{ value: 'all', label: 'All' }, ...Object.entries(RETURN_STATUS_LABEL).map(([value, label]) => ({ value, label }))]}
                />
                <SelectField
                    label="Reason"
                    value={filters.reason}
                    onChange={set('reason')}
                    options={[{ value: 'all', label: 'All' }, ...Object.entries(REASON_LABEL).map(([value, label]) => ({ value, label }))]}
                />
                <DateField label="From" value={filters.from} onChange={set('from')} />
                <DateField label="To" value={filters.to} onChange={set('to')} />
            </FilterBar>

            {error && (
                <div className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">{error}</div>
            )}

            <div className="overflow-x-auto rounded-lg bg-white shadow">
                <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 text-gray-600">
                        <tr>
                            <th className="p-3">Return #</th>
                            <th className="p-3">Order</th>
                            <th className="p-3">Customer</th>
                            <th className="p-3">Reason</th>
                            <th className="p-3">Items</th>
                            <th className="p-3">Status</th>
                            <th className="p-3">Refund</th>
                            <th className="p-3">Requested</th>
                            <th className="p-3 text-right">Details</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan="9" className="p-6 text-center text-gray-500">Loading returns...</td>
                            </tr>
                        ) : returns.length > 0 ? (
                            returns.map((r) => (
                                <tr
                                    key={r.id}
                                    onClick={() => setSelectedId(r.id)}
                                    className="cursor-pointer border-t border-black/30 hover:bg-gray-50"
                                >
                                    <td className="p-3 font-medium">{r.return_number || `#${r.id}`}</td>
                                    <td className="p-3">{r.order_ref}</td>
                                    <td className="p-3">{r.customer_name}</td>
                                    <td className="p-3">{REASON_LABEL[r.reason] || r.reason}</td>
                                    <td className="p-3">{r.item_count}</td>
                                    <td className="p-3">
                                        <span className={`rounded-full px-2 py-1 text-xs ${RETURN_STATUS_STYLE[r.status] || 'bg-gray-100 text-gray-700'}`}>
                                            {RETURN_STATUS_LABEL[r.status] || r.status}
                                        </span>
                                    </td>
                                    <td className="p-3">
                                        {r.status === 'completed'
                                            ? r.resolution === 'refund'
                                                ? formatPrice(r.refund_amount)
                                                : 'Replacement'
                                            : '-'}
                                    </td>
                                    <td className="p-3">{new Date(r.created_at).toLocaleDateString()}</td>
                                    <td className="p-3 text-right">
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setSelectedId(r.id);
                                            }}
                                            title="View return"
                                            aria-label="View return"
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
                                    No returns match your filters
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {selectedId && (
                <ReturnDetailModal returnId={selectedId} onClose={closeModal} onUpdated={() => loadReturns()} />
            )}
        </div>
    );
}

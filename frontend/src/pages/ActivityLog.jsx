import { useEffect, useState } from 'react';
import api from '../api/axios';
import { formatDateTime } from '../utils/format';
import { FilterBar, SearchField, SelectField, DateField } from '../components/filters';

const ACTIONS = {
  login: ['Login', 'bg-gray-100 text-gray-700'],
  order_status: ['Order status', 'bg-blue-100 text-blue-700'],
  product_create: ['Product added', 'bg-green-100 text-green-700'],
  product_update: ['Product edited', 'bg-yellow-100 text-yellow-800'],
  product_delete: ['Product deleted', 'bg-red-100 text-red-700'],
  variant_add: ['Variant added', 'bg-green-100 text-green-700'],
  variant_update: ['Stock / variant', 'bg-yellow-100 text-yellow-800'],
  variant_delete: ['Variant deleted', 'bg-red-100 text-red-700'],
  staff_create: ['Staff added', 'bg-green-100 text-green-700'],
  staff_update: ['Staff edited', 'bg-yellow-100 text-yellow-800'],
  staff_password_reset: ['Password reset', 'bg-purple-100 text-purple-700'],
  category_create: ['Category added', 'bg-green-100 text-green-700'],
  order_payment: ['Payment', 'bg-emerald-100 text-emerald-700'],
  return_update: ['Return', 'bg-orange-100 text-orange-800'],
  review_update: ['Review', 'bg-orange-100 text-orange-800'],
  review_delete: ['Review deleted', 'bg-red-100 text-red-700'],
};

const ENTITIES = [
  { value: 'all', label: 'Everything' },
  { value: 'order', label: 'Orders' },
  { value: 'product', label: 'Products' },
  { value: 'variant', label: 'Variants and stock' },
  { value: 'staff', label: 'Staff accounts' },
  { value: 'category', label: 'Categories' },
  { value: 'user', label: 'Logins' },
  { value: 'return', label: 'Returns' },
  { value: 'review', label: 'Reviews' },
];

const defaults = { q: '', user: 'all', entity: 'all', from: '', to: '' };

export default function ActivityLog() {
  const [filters, setFilters] = useState(defaults);
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ data: [], total: 0, limit: 25 });
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/staff').then((res) => setUsers(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((f) => ({ ...f, q: searchText }));
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  useEffect(() => {
    const params = { page };
    Object.entries(filters).forEach(([key, value]) => {
      if (value && value !== 'all') params[key] = value;
    });

    setLoading(true);
    api
      .get('/activity', { params })
      .then((res) => {
        setResult(res.data);
        setError('');
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load the activity log'))
      .finally(() => setLoading(false));
  }, [filters, page]);

  const set = (key) => (value) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };
  const active = JSON.stringify(filters) !== JSON.stringify(defaults);
  const pages = Math.max(1, Math.ceil(result.total / result.limit));

  const clear = () => {
    setSearchText('');
    setFilters(defaults);
    setPage(1);
  };

  return (
    <div className="p-6">
      <div className="mb-4">
        <h1 className="text-2xl font-bold">Activity log</h1>
        <p className="text-gray-500">Who did what, and when. Entries cannot be edited or deleted.</p>
      </div>

      <FilterBar active={active} onClear={clear}>
        <SearchField value={searchText} onChange={setSearchText} placeholder="Search the details" />
        <SelectField
          label="Who"
          value={filters.user}
          onChange={set('user')}
          options={[
            { value: 'all', label: 'Everyone' },
            ...users.map((u) => ({ value: String(u.id), label: `${u.first_name} ${u.last_name}` })),
          ]}
        />
        <SelectField label="What" value={filters.entity} onChange={set('entity')} options={ENTITIES} />
        <DateField label="From" value={filters.from} onChange={set('from')} />
        <DateField label="To" value={filters.to} onChange={set('to')} />
      </FilterBar>

      {error && <div className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <div className="overflow-x-auto rounded-lg bg-white shadow">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th className="p-3">When</th>
              <th className="p-3">Who</th>
              <th className="p-3">Action</th>
              <th className="p-3">Details</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="4" className="p-6 text-center text-gray-500">Loading...</td>
              </tr>
            ) : result.data.length === 0 ? (
              <tr>
                <td colSpan="4" className="p-6 text-center text-gray-500">No activity matches your filters</td>
              </tr>
            ) : (
              result.data.map((e) => {
                const [label, style] = ACTIONS[e.action] || [e.action, 'bg-gray-100 text-gray-700'];
                return (
                  <tr key={e.id} className="border-t border-black/30">
                    <td className="whitespace-nowrap p-3 text-gray-600">{formatDateTime(e.created_at)}</td>
                    <td className="p-3">
                      {e.user_name}
                      {e.user_role && <span className="ml-1 text-xs capitalize text-gray-400">({e.user_role})</span>}
                    </td>
                    <td className="p-3">
                      <span className={`whitespace-nowrap rounded-full px-2 py-1 text-xs ${style}`}>{label}</span>
                    </td>
                    <td className="p-3">{e.summary}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-4 text-sm">
          <button className="rounded border bg-white px-3 py-1.5 disabled:opacity-40" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span>Page {page} of {pages} · {result.total} entries</span>
          <button className="rounded border bg-white px-3 py-1.5 disabled:opacity-40" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </div>
      )}
    </div>
  );
}

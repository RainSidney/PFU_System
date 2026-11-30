import { useEffect, useState } from 'react';
import api from '../api/axios';
import { formatDate, formatPrice, getErrorMessage } from '../utils/format';
import { FilterBar, SearchField, SelectField } from './filters';

const defaults = { search: '', orders: 'all', sort: 'newest' };

export default function CustomersTab() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState(defaults);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/customers');
        setCustomers(res.data);
      } catch (err) {
        setError(getErrorMessage(err, 'Failed to load customers'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return <p>Loading customers...</p>;
  if (error) return <p className="text-red-600">{error}</p>;

  const term = filters.search.trim().toLowerCase();
  const sorters = {
    newest: (a, b) => new Date(b.created_at) - new Date(a.created_at),
    name: (a, b) => `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`),
    most_orders: (a, b) => Number(b.order_count) - Number(a.order_count),
    top_spenders: (a, b) => Number(b.total_spent) - Number(a.total_spent),
  };

  const filtered = customers
    .filter((c) => {
      if (term && !`${c.first_name} ${c.last_name} ${c.email || ''} ${c.phone || ''} ${c.city || ''}`.toLowerCase().includes(term)) {
        return false;
      }
      if (filters.orders === 'with' && Number(c.order_count) === 0) return false;
      if (filters.orders === 'none' && Number(c.order_count) > 0) return false;
      return true;
    })
    .sort(sorters[filters.sort] || sorters.newest);

  const set = (key) => (value) => setFilters({ ...filters, [key]: value });
  const active = JSON.stringify(filters) !== JSON.stringify(defaults);

  return (
    <div>
      <FilterBar active={active} onClear={() => setFilters(defaults)}>
        <SearchField value={filters.search} onChange={set('search')} placeholder="Name, email, phone, city" width="w-64" />
        <SelectField
          label="Orders"
          value={filters.orders}
          onChange={set('orders')}
          options={[
            { value: 'all', label: 'All customers' },
            { value: 'with', label: 'Has ordered' },
            { value: 'none', label: 'Never ordered' },
          ]}
        />
        <SelectField
          label="Sort by"
          value={filters.sort}
          onChange={set('sort')}
          options={[
            { value: 'newest', label: 'Newest' },
            { value: 'name', label: 'Name A to Z' },
            { value: 'most_orders', label: 'Most orders' },
            { value: 'top_spenders', label: 'Highest spent' },
          ]}
        />
      </FilterBar>

      <div className="overflow-x-auto rounded-lg bg-white shadow">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Email</th>
              <th className="p-3">Phone</th>
              <th className="p-3">City</th>
              <th className="p-3">Orders</th>
              <th className="p-3">Total spent</th>
              <th className="p-3">Joined</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan="7" className="p-6 text-center text-gray-500">
                  No customers found
                </td>
              </tr>
            ) : (
              filtered.map((c) => (
                <tr key={c.id} className="border-t border-black/30">
                  <td className="p-3 font-medium">
                    {c.first_name} {c.last_name}
                  </td>
                  <td className="p-3">{c.email || '—'}</td>
                  <td className="p-3">{c.phone || '—'}</td>
                  <td className="p-3">{c.city || '—'}</td>
                  <td className="p-3">{c.order_count}</td>
                  <td className="p-3">{formatPrice(c.total_spent)}</td>
                  <td className="p-3">{formatDate(c.created_at)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-gray-500">{filtered.length} of {customers.length} customers</p>
    </div>
  );
}

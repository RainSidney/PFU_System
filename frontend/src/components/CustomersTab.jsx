import { useEffect, useState } from 'react';
import api from '../api/axios';
import { formatDate, formatPrice, getErrorMessage } from '../utils/format';

export default function CustomersTab() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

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

  const term = search.toLowerCase();
  const filtered = customers.filter((c) =>
    `${c.first_name} ${c.last_name} ${c.email || ''} ${c.phone || ''}`
      .toLowerCase()
      .includes(term)
  );

  return (
    <div>
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by name, email, or phone..."
        className="mb-4 w-full max-w-sm rounded border bg-white p-2"
      />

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
                <tr key={c.id} className="border-t">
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
    </div>
  );
}

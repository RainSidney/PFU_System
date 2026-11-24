import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import api from '../api/axios';
import { formatPrice, formatDate, statusStyles, getErrorMessage } from '../utils/format';

function StatCard({ label, value, tone = 'text-gray-900' }) {
  return (
    <div className="rounded-lg bg-white p-4 shadow">
      <p className="text-sm text-gray-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tone}`}>{value}</p>
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/dashboard');
        setData(res.data);
      } catch (err) {
        setError(getErrorMessage(err, 'Failed to load dashboard'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return <p className="p-6">Loading dashboard...</p>;
  if (error) return <p className="p-6 text-red-600">{error}</p>;

  const { stats, salesLast7Days, ordersByStatus, lowStockItems, recentOrders } = data;

  const chartData = salesLast7Days.map((d) => ({
    label: new Date(`${d.date}T00:00:00`).toLocaleDateString(undefined, {
      weekday: 'short',
      day: 'numeric',
    }),
    revenue: d.revenue,
  }));

  return (
    <div className="p-6">
      <h1 className="mb-6 text-2xl font-bold">Dashboard</h1>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Revenue (paid orders)" value={formatPrice(stats.revenue)} />
        <StatCard
          label="Pending orders"
          value={stats.pendingOrders}
          tone={stats.pendingOrders > 0 ? 'text-yellow-600' : undefined}
        />
        <StatCard
          label="Low stock variants"
          value={stats.lowStock}
          tone={stats.lowStock > 0 ? 'text-yellow-600' : undefined}
        />
        <StatCard
          label="Out of stock variants"
          value={stats.outOfStock}
          tone={stats.outOfStock > 0 ? 'text-red-600' : undefined}
        />
        <StatCard label="Active products" value={stats.totalProducts} />
        <StatCard label="Units in stock" value={stats.totalUnits} />
        <StatCard label="Total orders" value={stats.totalOrders} />
        <StatCard label="Customers" value={stats.totalCustomers} />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <div className="rounded-lg bg-white p-4 shadow lg:col-span-2">
          <h2 className="mb-4 font-semibold">Sales, last 7 days</h2>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" />
              <YAxis />
              <Tooltip formatter={(value) => formatPrice(value)} />
              <Bar dataKey="revenue" fill="#2563eb" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-lg bg-white p-4 shadow">
          <h2 className="mb-4 font-semibold">Orders by status</h2>
          {ordersByStatus.length === 0 ? (
            <p className="text-sm text-gray-500">No orders yet</p>
          ) : (
            <ul className="space-y-2">
              {ordersByStatus.map((s) => (
                <li key={s.status} className="flex items-center justify-between text-sm">
                  <span
                    className={`rounded-full px-2 py-1 text-xs capitalize ${statusStyles[s.status]}`}
                  >
                    {s.status}
                  </span>
                  <span className="font-medium">{s.total}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg bg-white p-4 shadow">
          <h2 className="mb-4 font-semibold">Needs restocking</h2>
          {lowStockItems.length === 0 ? (
            <p className="text-sm text-gray-500">Everything is well stocked</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="text-gray-500">
                <tr>
                  <th className="pb-2">Product</th>
                  <th className="pb-2">Variant</th>
                  <th className="pb-2">Stock</th>
                </tr>
              </thead>
              <tbody>
                {lowStockItems.map((v) => (
                  <tr key={v.id} className="border-t">
                    <td className="py-2">{v.product_name}</td>
                    <td className="py-2">
                      {v.size} / {v.color}
                    </td>
                    <td
                      className={`py-2 font-medium ${
                        v.stock === 0 ? 'text-red-600' : 'text-yellow-600'
                      }`}
                    >
                      {v.stock}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="rounded-lg bg-white p-4 shadow">
          <h2 className="mb-4 font-semibold">Recent orders</h2>
          {recentOrders.length === 0 ? (
            <p className="text-sm text-gray-500">No orders yet</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="text-gray-500">
                <tr>
                  <th className="pb-2">Order</th>
                  <th className="pb-2">Customer</th>
                  <th className="pb-2">Total</th>
                  <th className="pb-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((o) => (
                  <tr key={o.id} className="border-t">
                    <td className="py-2">
                      #{o.id}
                      <span className="ml-2 text-xs text-gray-400">{formatDate(o.created_at)}</span>
                    </td>
                    <td className="py-2">{o.customer_name}</td>
                    <td className="py-2">{formatPrice(o.total_amount)}</td>
                    <td className="py-2">
                      <span
                        className={`rounded-full px-2 py-1 text-xs capitalize ${statusStyles[o.status]}`}
                      >
                        {o.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

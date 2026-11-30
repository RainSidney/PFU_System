import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import api from '../api/axios';
import { formatPrice, formatDate, statusStyles, getErrorMessage } from '../utils/format';

const COLORS = ['#2563eb', '#16a34a', '#f59e0b', '#dc2626', '#7c3aed', '#9ca3af'];

const GROUPS = [
  { value: 'day', label: 'Days', hint: 'Last 30 days' },
  { value: 'week', label: 'Weeks', hint: 'Last 12 weeks' },
  { value: 'month', label: 'Months', hint: 'Last 12 months' },
  { value: 'year', label: 'Years', hint: 'Last 5 years' },
];

const RANGES = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: '12m', label: 'Last 12 months' },
  { value: 'all', label: 'All time' },
];

const axisLabel = (group, key) => {
  if (group === 'year') return key;
  if (group === 'month') {
    return new Date(`${key}-01T00:00:00`).toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
  }
  return new Date(`${key}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

function StatCard({ label, value, tone = 'text-gray-900' }) {
  return (
    <div className="rounded-lg bg-white p-4 shadow">
      <p className="text-sm text-gray-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tone}`}>{value}</p>
    </div>
  );
}

function Toggle({ options, value, onChange }) {
  return (
    <div className="inline-flex overflow-hidden rounded border text-sm">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`px-3 py-1 ${value === o.value ? 'bg-[#586FFB] text-white' : 'bg-white text-gray-700 hover:bg-gray-100'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [group, setGroup] = useState('day');
  const [sales, setSales] = useState(null);
  const [salesError, setSalesError] = useState('');

  const [by, setBy] = useState('product');
  const [range, setRange] = useState('30d');
  const [best, setBest] = useState(null);
  const [bestError, setBestError] = useState('');

  useEffect(() => {
    api
      .get('/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => setError(getErrorMessage(err, 'Failed to load dashboard')))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    api
      .get('/dashboard/sales', { params: { group } })
      .then((res) => {
        setSales(res.data);
        setSalesError('');
      })
      .catch((err) => setSalesError(getErrorMessage(err, 'Failed to load sales')));
  }, [group]);

  useEffect(() => {
    api
      .get('/dashboard/best-sellers', { params: { by, range } })
      .then((res) => {
        setBest(res.data);
        setBestError('');
      })
      .catch((err) => setBestError(getErrorMessage(err, 'Failed to load best sellers')));
  }, [by, range]);

  if (loading) return <p className="p-6">Loading dashboard...</p>;
  if (error) return <p className="p-6 text-red-600">{error}</p>;

  const { stats, lowStockItems, recentOrders } = data;
  const chartData = (sales?.points || []).map((p) => ({ ...p, label: axisLabel(group, p.key) }));
  const groupHint = GROUPS.find((g) => g.value === group)?.hint;

  return (
    <div className="p-6">
      <h1 className="mb-6 text-2xl font-bold">Dashboard</h1>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Revenue" value={formatPrice(stats.revenue)} />
        <StatCard label="Pending orders" value={stats.pendingOrders} tone={stats.pendingOrders > 0 ? 'text-yellow-600' : undefined} />
        <StatCard label="Low stock variants" value={stats.lowStock} tone={stats.lowStock > 0 ? 'text-yellow-600' : undefined} />
        <StatCard label="Out of stock variants" value={stats.outOfStock} tone={stats.outOfStock > 0 ? 'text-red-600' : undefined} />
        <StatCard label="Active products" value={stats.totalProducts} />
        <StatCard label="Units in stock" value={stats.totalUnits} />
        <StatCard label="Total orders" value={stats.totalOrders} />
        <StatCard label="Customers" value={stats.totalCustomers} />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        {/* Sales line chart */}
        <div className="rounded-lg bg-white p-4 shadow lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold">Sales</h2>
              <p className="text-xs text-gray-500">
                {groupHint}
                {sales && ` · ${formatPrice(sales.totals.revenue)} from ${sales.totals.orders} orders`}
              </p>
            </div>
            <Toggle options={GROUPS} value={group} onChange={setGroup} />
          </div>

          {salesError ? (
            <p className="text-sm text-red-600">{salesError}</p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" interval="preserveStartEnd" minTickGap={20} />
                <YAxis />
                <Tooltip
                  formatter={(value, name) => (name === 'revenue' ? [formatPrice(value), 'Revenue'] : [value, 'Orders'])}
                  labelFormatter={(label) => (group === 'week' ? `Week of ${label}` : label)}
                />
                <Line type="monotone" dataKey="revenue" stroke="#2563eb" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Best sellers pie chart */}
        <div className="rounded-lg bg-white p-4 shadow">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Best sellers</h2>
            <Toggle
              options={[
                { value: 'product', label: 'Product' },
                { value: 'variant', label: 'Variant' },
              ]}
              value={by}
              onChange={setBy}
            />
          </div>

          <select
            value={range}
            onChange={(e) => setRange(e.target.value)}
            className="mb-3 w-full rounded border bg-white px-3 py-1.5 text-sm"
            aria-label="Best sellers period"
          >
            {RANGES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>

          {bestError ? (
            <p className="text-sm text-red-600">{bestError}</p>
          ) : !best ? (
            <p className="text-sm text-gray-500">Loading...</p>
          ) : best.items.length === 0 ? (
            <p className="py-10 text-center text-sm text-gray-500">No sales in this period</p>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={best.items} dataKey="units" nameKey="label" innerRadius={40} outerRadius={80} paddingAngle={2}>
                    {best.items.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, name, item) => [
                      item.payload.revenue != null ? `${value} units (${formatPrice(item.payload.revenue)})` : `${value} units`,
                      name,
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>

              <ul className="mt-2 space-y-1 text-sm">
                {best.items.map((item, i) => (
                  <li key={item.label} className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: COLORS[i % COLORS.length] }} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="shrink-0 font-medium">{item.units}</span>
                  </li>
                ))}
              </ul>
            </>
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
                  <tr key={v.id} className="border-t border-black/30">
                    <td className="py-2">{v.product_name}</td>
                    <td className="py-2">{v.size} / {v.color}</td>
                    <td className={`py-2 font-medium ${v.stock === 0 ? 'text-red-600' : 'text-yellow-600'}`}>{v.stock}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="rounded-lg bg-white p-4 shadow">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">Recent orders</h2>
            <Link to="/orders" className="text-sm text-[#586FFB] hover:underline">View all</Link>
          </div>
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
                  <tr key={o.id} className="border-t border-black/30">
                    <td className="py-2">
                      {o.order_number || `#${o.id}`}
                      <span className="ml-2 text-xs text-gray-400">{formatDate(o.created_at)}</span>
                    </td>
                    <td className="py-2">{o.customer_name}</td>
                    <td className="py-2">{formatPrice(o.total_amount)}</td>
                    <td className="py-2">
                      <span className={`rounded-full px-2 py-1 text-xs capitalize ${statusStyles[o.status] || 'bg-gray-100 text-gray-700'}`}>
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

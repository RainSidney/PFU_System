import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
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
import SummaryCards from '../components/SummaryCards';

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

const formatCount = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString() : '0';
};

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

  const [traffic, setTraffic] = useState(null);
  const [trafficError, setTrafficError] = useState('');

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

  useEffect(() => {
    api
      .get('/dashboard/visits', { params: { days: 14 } })
      .then((res) => {
        setTraffic(res.data);
        setTrafficError('');
      })
      .catch((err) => setTrafficError(getErrorMessage(err, 'Failed to load site traffic')));
  }, []);

  if (loading) return <p className="p-6">Loading dashboard...</p>;
  if (error) return <p className="p-6 text-red-600">{error}</p>;

  const { lowStockItems, recentOrders } = data;
  const chartData = (sales?.points || []).map((p) => ({ ...p, label: axisLabel(group, p.key) }));
  const groupHint = GROUPS.find((g) => g.value === group)?.hint;
  const trafficData = (traffic?.points || []).map((p) => ({
    ...p,
    label: new Date(`${p.day}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
  }));
  const trafficTotals = traffic?.totals;

  return (
    <div className="p-6">
      <h1 className="mb-6 text-2xl font-bold">Dashboard</h1>

      <SummaryCards data={data} />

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

            <Toggle
              options={GROUPS}
              value={group}
              onChange={setGroup}
              className="border border-black/30"
            />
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
                <Line
                  type="monotone"
                  dataKey="revenue"
                  stroke="#586FFB"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#586FFB' }}
                  activeDot={{ r: 5, fill: '#586FFB' }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Best sellers pie chart */}
        <div className="rounded-lg border-black/30 bg-white p-4 shadow">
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
            className="mb-3 w-full rounded border border-black/30 bg-white px-3 py-1.5 text-sm"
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

      {/* Site traffic (storefront visit counter) */}
      <div className="mb-6 rounded-lg bg-white p-4 shadow">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-semibold">Site traffic</h2>
            <p className="text-xs text-gray-500">Storefront visits · last 14 days</p>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {[
              { label: 'All-time visits', value: trafficTotals?.visits },
              { label: 'Unique visitors', value: trafficTotals?.visitors },
              { label: 'Visits today', value: trafficTotals?.today_visits },
              { label: 'Visitors today', value: trafficTotals?.today_visitors },
            ].map((item) => (
              <div key={item.label}>
                <p className="text-[11px] font-medium tracking-wide text-gray-500 uppercase">{item.label}</p>
                <p className="text-xl font-bold text-gray-900">{formatCount(item.value)}</p>
              </div>
            ))}
          </div>
        </div>

        {trafficError ? (
          <p className="text-sm text-red-600">{trafficError}</p>
        ) : !traffic ? (
          <p className="text-sm text-gray-500">Loading...</p>
        ) : (
          <>
            <div className="mb-1 flex items-center gap-4 text-xs text-gray-500">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#586FFB]" /> Visits
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#16a34a]" /> Unique visitors
              </span>
            </div>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={trafficData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" interval="preserveStartEnd" minTickGap={20} />
                <YAxis allowDecimals={false} />
                <Tooltip
                  formatter={(value, name) => [formatCount(value), name === 'visitors' ? 'Unique visitors' : 'Visits']}
                  labelFormatter={(label) => label}
                />
                <Bar dataKey="visits" name="visits" fill="#586FFB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="visitors" name="visitors" fill="#16a34a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg bg-white p-4 shadow">
          <h2 className="mb-4 font-semibold">Needs restocking</h2>
          {lowStockItems.length === 0 ? (
            <p className="text-sm text-gray-500">Everything is well stocked</p>
          ) : (
            <div className="overflow-x-auto">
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
            </div>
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
            <div className="overflow-x-auto">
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

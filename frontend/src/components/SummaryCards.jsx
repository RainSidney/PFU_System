import { formatPrice } from '../utils/format';
import {
  IconWallet,
  IconTrendUp,
  IconTrendDown,
  IconMinus,
  IconClock,
  IconAlert,
  IconBan,
  IconCube,
  IconShirt,
  IconBag,
  IconUsers,
  IconCheck,
} from './DashIcons';

// Soft tinted tiles for the icons. Written out in full so Tailwind can find every class.
const TONES = {
  brand: 'bg-[#586FFB]/10 text-[#586FFB]',
  green: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  red: 'bg-red-50 text-red-600',
  gray: 'bg-gray-100 text-gray-500',
};

const TEXT = {
  up: 'text-emerald-600',
  down: 'text-red-600',
  flat: 'text-gray-500',
  green: 'text-emerald-600',
  amber: 'text-amber-600',
  red: 'text-red-600',
  gray: 'text-gray-500',
};

// How much a number moved compared with the period before it
const changeOf = (current, previous) => {
  if (previous === 0 && current === 0) return { kind: 'none' };
  if (previous === 0) return { kind: 'new' };
  const pct = ((current - previous) / previous) * 100;
  if (pct > 0.5) return { kind: 'up', pct };
  if (pct < -0.5) return { kind: 'down', pct };
  return { kind: 'flat', pct: 0 };
};

const timeAgo = (value) => {
  const seconds = (Date.now() - new Date(value).getTime()) / 1000;
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
};

const variantName = (v) => `${v.product_name} (${v.size} / ${v.color})`;

function Card({ label, value, icon: Icon, tone = 'brand', children }) {
  return (
    <div className="rounded-lg bg-white p-4 shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-gray-500">{label}</p>
          <p className="mt-1 truncate text-2xl font-bold text-gray-900">{value}</p>
        </div>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${TONES[tone]}`}>
          <Icon className="h-[18px] w-[18px]" />
        </span>
      </div>
      <div className="mt-2 space-y-0.5 text-xs text-gray-500">{children}</div>
    </div>
  );
}

// "+12.4% vs previous 30 days" with a small arrow
function Trend({ change }) {
  if (change.kind === 'none') return <p className="text-gray-400">No activity yet</p>;

  const map = {
    up: [IconTrendUp, TEXT.up, `+${change.pct?.toFixed(1)}% vs previous 30 days`],
    down: [IconTrendDown, TEXT.down, `${change.pct?.toFixed(1)}% vs previous 30 days`],
    flat: [IconMinus, TEXT.flat, 'No change vs previous 30 days'],
    new: [IconTrendUp, TEXT.up, 'New activity vs previous 30 days'],
  };
  const [Icon, color, text] = map[change.kind];

  return (
    <p className={`flex items-center gap-1 ${color}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{text}</span>
    </p>
  );
}

export default function SummaryCards({ data }) {
  const { stats } = data;

  // Safe defaults, so the page still works if the backend has not been updated yet
  const trends = data.trends || {
    revenue: { current: stats.revenue, previous: 0 },
    orders: { current: stats.totalOrders, previous: 0 },
    newCustomers: 0,
    unitsSold30: 0,
  };
  const { latestPending, lowestLow, firstOut } = data;

  // ----- revenue -----
  const revenueChange = changeOf(trends.revenue.current, trends.revenue.previous);
  const revenueIcon =
    revenueChange.kind === 'up' || revenueChange.kind === 'new'
      ? [IconTrendUp, 'green']
      : revenueChange.kind === 'down'
      ? [IconTrendDown, 'red']
      : [IconWallet, 'brand'];

  // ----- active products -----
  const totalProducts = stats.totalProducts + (stats.inactiveProducts || 0);
  const activePct = totalProducts === 0 ? 0 : Math.round((stats.totalProducts / totalProducts) * 100);

  // ----- units in stock: how many days would it last at the current sales pace? -----
  const dailySales = trends.unitsSold30 / 30;
  const daysOfCover = dailySales > 0 ? Math.round(stats.totalUnits / dailySales) : null;
  let cover = { tone: 'gray', label: 'No sales in the last 30 days', text: 'gray' };
  if (stats.totalUnits === 0) {
    cover = { tone: 'red', label: 'Nothing in stock', text: 'red' };
  } else if (daysOfCover !== null) {
    const days = daysOfCover > 365 ? 'over a year' : `about ${daysOfCover} days`;
    cover =
      daysOfCover >= 30
        ? { tone: 'green', label: `Ample: ${days} of stock`, text: 'green' }
        : daysOfCover >= 14
        ? { tone: 'amber', label: `Moderate: ${days} of stock`, text: 'amber' }
        : { tone: 'red', label: `Running low: ${days} of stock`, text: 'red' };
  }

  // ----- orders -----
  const ordersChange = changeOf(trends.orders.current, trends.orders.previous);

  return (
    <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Card label="Revenue (last 30 days)" value={formatPrice(trends.revenue.current)} icon={revenueIcon[0]} tone={revenueIcon[1]}>
        <Trend change={revenueChange} />
        <p className="text-gray-400">All time: {formatPrice(stats.revenue)}</p>
      </Card>

      <Card
        label="Pending orders"
        value={stats.pendingOrders}
        icon={stats.pendingOrders > 0 ? IconClock : IconCheck}
        tone={stats.pendingOrders > 0 ? 'amber' : 'green'}
      >
        {latestPending ? (
          <p className="truncate">
            Latest: {latestPending.order_number || `#${latestPending.id}`} · {latestPending.customer_name} ·{' '}
            {timeAgo(latestPending.created_at)}
          </p>
        ) : (
          <p className="text-emerald-600">All caught up</p>
        )}
      </Card>

      <Card
        label="Low stock variants"
        value={stats.lowStock}
        icon={stats.lowStock > 0 ? IconAlert : IconCheck}
        tone={stats.lowStock > 0 ? 'amber' : 'green'}
      >
        {lowestLow ? (
          <>
            <p className="truncate">
              {variantName(lowestLow)}: {lowestLow.stock} left
            </p>
            {stats.lowStock > 1 && <p className="text-gray-400">+{stats.lowStock - 1} more</p>}
          </>
        ) : (
          <p className="text-emerald-600">Nothing running low</p>
        )}
      </Card>

      <Card
        label="Out of stock variants"
        value={stats.outOfStock}
        icon={stats.outOfStock > 0 ? IconBan : IconCheck}
        tone={stats.outOfStock > 0 ? 'red' : 'green'}
      >
        {firstOut ? (
          <>
            <p className="truncate">{variantName(firstOut)}</p>
            {stats.outOfStock > 1 && <p className="text-gray-400">+{stats.outOfStock - 1} more</p>}
          </>
        ) : (
          <p className="text-emerald-600">Nothing sold out</p>
        )}
      </Card>

      <Card label="Active products" value={stats.totalProducts} icon={IconShirt} tone="brand">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
          <div className="h-full rounded-full bg-emerald-500" style={{ width: `${activePct}%` }} />
        </div>
        <p>
          {stats.totalProducts} active · {stats.inactiveProducts || 0} inactive
        </p>
      </Card>

      <Card label="Units in stock" value={stats.totalUnits} icon={IconCube} tone={cover.tone}>
        <p className={TEXT[cover.text]}>{cover.label}</p>
      </Card>

      <Card label="Total orders" value={stats.totalOrders} icon={IconBag} tone="brand">
        <Trend change={ordersChange} />
        <p className="text-gray-400">{trends.orders.current} placed in the last 30 days</p>
      </Card>

      <Card label="Customers" value={stats.totalCustomers} icon={IconUsers} tone="brand">
        {trends.newCustomers > 0 ? (
          <p className="flex items-center gap-1 text-emerald-600">
            <IconTrendUp className="h-3.5 w-3.5 shrink-0" />
            +{trends.newCustomers} new in the last 30 days
          </p>
        ) : (
          <p className="text-gray-400">No new customers in the last 30 days</p>
        )}
      </Card>
    </div>
  );
}

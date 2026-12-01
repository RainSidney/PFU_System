import { useEffect, useState } from 'react';
import api from '../api/axios';
import { downloadBlob, toInputDate } from '../utils/download';
import { DateField, SelectField } from '../components/filters';

const REPORT_TYPES = [
  { value: 'orders', label: 'Orders', hint: 'Every order in the period, with customer, payment, and who handled it', usesRange: true },
  { value: 'sales-by-product', label: 'Sales by product', hint: 'Units sold and revenue for each product (cancelled orders excluded)', usesRange: true },
  { value: 'inventory', label: 'Inventory', hint: 'Current stock for every variant, with low-stock status and stock value', usesRange: false },
  { value: 'customers', label: 'Customers', hint: 'Every customer with their orders and spending in the period', usesRange: true },
];

const PRESETS = [
  { value: 'last7', label: 'Last 7 days' },
  { value: 'last30', label: 'Last 30 days' },
  { value: 'last90', label: 'Last 90 days' },
  { value: 'thisMonth', label: 'This month' },
  { value: 'lastMonth', label: 'Last month' },
  { value: 'thisYear', label: 'This year' },
  { value: 'custom', label: 'Custom range' },
];

const rangeFor = (preset) => {
  const today = new Date();
  const daysAgo = (n) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - n);

  switch (preset) {
    case 'last7':
      return { from: toInputDate(daysAgo(6)), to: toInputDate(today) };
    case 'last90':
      return { from: toInputDate(daysAgo(89)), to: toInputDate(today) };
    case 'thisMonth':
      return { from: toInputDate(new Date(today.getFullYear(), today.getMonth(), 1)), to: toInputDate(today) };
    case 'lastMonth':
      return {
        from: toInputDate(new Date(today.getFullYear(), today.getMonth() - 1, 1)),
        to: toInputDate(new Date(today.getFullYear(), today.getMonth(), 0)),
      };
    case 'thisYear':
      return { from: toInputDate(new Date(today.getFullYear(), 0, 1)), to: toInputDate(today) };
    default:
      return { from: toInputDate(daysAgo(29)), to: toInputDate(today) };
  }
};

export default function Reports() {
  const [type, setType] = useState('orders');
  const [preset, setPreset] = useState('last30');
  const [range, setRange] = useState(rangeFor('last30'));
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  const current = REPORT_TYPES.find((r) => r.value === type);

  const changePreset = (value) => {
    setPreset(value);
    if (value !== 'custom') setRange(rangeFor(value));
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get(`/reports/${type}`, { params: { from: range.from, to: range.to, format: 'json' } })
      .then((res) => {
        if (!cancelled) {
          setReport(res.data);
          setError('');
        }
      })
      .catch((err) => !cancelled && setError(err.response?.data?.message || 'Failed to load the report'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [type, range.from, range.to]);

  const download = async () => {
    setDownloading(true);
    setError('');
    try {
      const res = await api.get(`/reports/${type}`, {
        params: { from: range.from, to: range.to, format: 'csv' },
        responseType: 'blob',
      });
      const name = current.usesRange
        ? `pfu-${type}-${range.from}_to_${range.to}.csv`
        : `pfu-${type}-${toInputDate(new Date())}.csv`;
      downloadBlob(res.data, name);
    } catch {
      setError('The download failed. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="p-6">
      <div className="mb-4">
        <h1 className="text-2xl font-bold">Reports</h1>
        <p className="text-gray-500">Preview a report, then download it as a CSV file that opens in Excel or Google Sheets.</p>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {REPORT_TYPES.map((r) => (
          <button
            key={r.value}
            type="button"
            onClick={() => setType(r.value)}
            className={`rounded-lg border border-black/30 p-3 text-left ${
              type === r.value ? 'border-[#586FFB] bg-[#586FFB]/10' : 'bg-white hover:bg-gray-50'
            }`}
          >
            <p className="font-semibold">{r.label}</p>
            <p className="mt-1 text-xs text-gray-500">{r.hint}</p>
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg bg-white p-3 shadow">
        {current.usesRange ? (
          <>
            <SelectField label="Period" value={preset} onChange={changePreset} options={PRESETS} />
            <DateField
              label="From"
              value={range.from}
              onChange={(v) => {
                setPreset('custom');
                setRange({ ...range, from: v });
              }}
            />
            <DateField
              label="To"
              value={range.to}
              onChange={(v) => {
                setPreset('custom');
                setRange({ ...range, to: v });
              }}
            />
          </>
        ) : (
          <p className="text-sm text-gray-500">This report shows the current stock, so it has no date range.</p>
        )}

        <button
          type="button"
          onClick={download}
          disabled={downloading || loading || !report || report.total === 0}
          className="ml-auto rounded bg-[#586FFB] px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {downloading ? 'Preparing...' : 'Download CSV'}
        </button>
      </div>

      {error && <div className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <div className="overflow-x-auto rounded-lg bg-white shadow">
        {loading ? (
          <p className="p-6 text-sm text-gray-500">Loading preview...</p>
        ) : !report || report.rows.length === 0 ? (
          <p className="p-6 text-center text-sm text-gray-500">No data for this report and period.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                {report.columns.map((c) => (
                  <th key={c.key} className="whitespace-nowrap p-3">{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.rows.map((row, i) => (
                <tr key={i} className="border-t border-black/30">
                  {report.columns.map((c) => (
                    <td key={c.key} className="whitespace-nowrap p-3">{row[c.key] ?? ''}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {report && report.total > 0 && (
        <p className="mt-2 text-xs text-gray-500">
          {report.total > report.rows.length
            ? `Showing the first ${report.rows.length} of ${report.total} rows. The download contains all ${report.total}.`
            : `${report.total} rows.`}
        </p>
      )}
    </div>
  );
}

// Small building blocks so every search bar in the app looks and behaves the same.
const control =
  'rounded border border-gray-300 bg-white px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none';

export function FilterBar({ children, active = false, onClear }) {
  return (
    <div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg bg-white p-3 shadow">
      {children}
      {active && (
        <button type="button" onClick={onClear} className="pb-1.5 text-sm text-blue-600 hover:underline">
          Clear filters
        </button>
      )}
    </div>
  );
}

function Labeled({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-gray-500">{label}</span>
      {children}
    </label>
  );
}

export function SearchField({ label = 'Search', value, onChange, placeholder = 'Search...', width = 'w-56' }) {
  return (
    <Labeled label={label}>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`${control} ${width}`}
      />
    </Labeled>
  );
}

// options: [{ value, label }]
export function SelectField({ label, value, onChange, options }) {
  return (
    <Labeled label={label}>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={control}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Labeled>
  );
}

export function DateField({ label, value, onChange }) {
  return (
    <Labeled label={label}>
      <input type="date" value={value} onChange={(e) => onChange(e.target.value)} className={control} />
    </Labeled>
  );
}

export function NumberField({ label, value, onChange, placeholder = '', width = 'w-24' }) {
  return (
    <Labeled label={label}>
      <input
        type="number"
        min="0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`${control} ${width}`}
      />
    </Labeled>
  );
}

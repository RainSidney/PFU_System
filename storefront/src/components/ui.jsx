export const inputClass =
  'w-full rounded border border-neutral-300 bg-white px-3 py-2 focus:border-neutral-900 focus:outline-none';
export const btnPrimary =
  'inline-block rounded bg-neutral-900 px-5 py-2.5 text-center text-white hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-50';
export const btnSecondary =
  'inline-block rounded border border-neutral-300 bg-white px-5 py-2.5 text-center hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50';

export function Spinner({ label = 'Loading...' }) {
  return <p className="p-10 text-center text-neutral-500">{label}</p>;
}

export function ErrorMessage({ children }) {
  if (!children) return null;
  return <p className="mb-4 rounded bg-red-50 p-3 text-sm text-red-700">{children}</p>;
}

export function Notice({ children }) {
  if (!children) return null;
  return <p className="mb-4 rounded bg-green-50 p-3 text-sm text-green-700">{children}</p>;
}

export function Field({ label, children }) {
  return (
    <label className="mb-3 block">
      <span className="mb-1 block text-sm text-neutral-600">{label}</span>
      {children}
    </label>
  );
}

export function ProductImage({ src, alt, className = '' }) {
  if (!src) {
    return (
      <div className={`flex items-center justify-center bg-neutral-100 text-4xl text-neutral-300 ${className}`}>
        {(alt || '?').charAt(0)}
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" className={`object-cover ${className}`} />;
}

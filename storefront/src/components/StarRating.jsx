import { useState } from 'react';

const STAR = 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z';
const LABELS = ['Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

function Star({ filled, className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={STAR} />
    </svg>
  );
}

// Read-only stars, for example <Stars value={4.5} />
export function Stars({ value, className = 'h-4 w-4' }) {
  const filled = Math.round(Number(value) || 0);
  return (
    <span className="inline-flex gap-0.5 text-amber-400" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} filled={n <= filled} className={className} />
      ))}
    </span>
  );
}

// Clickable stars for the review form
export function StarInput({ value, onChange }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  return (
    <div className="flex items-center gap-3">
      <div className="inline-flex gap-1 text-amber-400" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            onMouseEnter={() => setHover(n)}
            aria-label={`${n} star${n > 1 ? 's' : ''}`}
            aria-pressed={value === n}
          >
            <Star filled={n <= shown} className="h-8 w-8" />
          </button>
        ))}
      </div>
      <span className="text-sm text-neutral-500">{shown ? LABELS[shown - 1] : 'Tap a star'}</span>
    </div>
  );
}

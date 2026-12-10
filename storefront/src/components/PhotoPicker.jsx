import { useEffect, useRef, useState } from 'react';
import { uuid } from '../utils/uuid';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

// Choose photos, see previews, remove the ones you do not want.
// The parent keeps the list: files = [{ id, file, preview }] and onChange(newList).
export default function PhotoPicker({ files, onChange, max = 5 }) {
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  // Free the preview memory when the form goes away
  const latest = useRef(files);
  latest.current = files;
  useEffect(() => () => latest.current.forEach((f) => URL.revokeObjectURL(f.preview)), []);

  const add = (list) => {
    const chosen = Array.from(list || []);
    if (chosen.length === 0) return;

    if (files.length + chosen.length > max) return setError(`You can add up to ${max} photos`);
    for (const f of chosen) {
      if (!TYPES.includes(f.type)) return setError(`"${f.name}" is not a JPG, PNG, or WebP image`);
      if (f.size > MAX_BYTES) return setError(`"${f.name}" is larger than 5 MB`);
    }

    setError('');
    onChange([
      ...files,
      ...chosen.map((file) => ({ id: uuid(), file, preview: URL.createObjectURL(file) })),
    ]);
  };

  const remove = (index) => {
    URL.revokeObjectURL(files[index].preview);
    onChange(files.filter((_, i) => i !== index));
  };

  return (
    <div>
      {error && <p className="mb-2 rounded bg-red-50 p-2 text-xs text-red-700">{error}</p>}

      {files.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-3">
          {files.map((f, i) => (
            <li key={f.id} className="relative">
              <img src={f.preview} alt={`Photo ${i + 1}`} className="h-20 w-20 rounded border object-cover" />
              <button
                type="button"
                onClick={() => remove(i)}
                aria-label="Remove photo"
                className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-neutral-900 text-xs text-white"
              >
                x
              </button>
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={files.length >= max}
        className="rounded border border-neutral-300 bg-white px-4 py-2 text-sm hover:bg-neutral-100 disabled:opacity-50"
      >
        Add photos
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        onChange={(e) => {
          add(e.target.files);
          e.target.value = ''; // so choosing the same file again still works
        }}
      />
      <span className="ml-3 text-xs text-neutral-500">
        JPG, PNG, or WebP, up to 5 MB each ({files.length}/{max})
      </span>
    </div>
  );
}

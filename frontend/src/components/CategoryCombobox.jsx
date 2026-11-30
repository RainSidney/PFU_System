import { useEffect, useRef, useState } from 'react';
import api from '../api/axios';

const label = (c) => c.name ?? c.category_name ?? '';

// A text box that is also a dropdown. Type to search; if the category does not exist,
// "Create ..." appears and adds it for everyone.
//
//   categories   the list you already load for the product form
//   value        the selected category id ('' for none)
//   onChange(id) called with the new id (or '' when the text no longer matches)
//   onCreated(c) optional: called with { id, name, category_name } after a new category is created
export default function CategoryCombobox({ categories, value, onChange, onCreated }) {
  const selected = categories.find((c) => String(c.id) === String(value));

  const [text, setText] = useState(selected ? label(selected) : '');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const wrapRef = useRef(null);

  // When the selection changes from outside (opening a product to edit), show its name
  useEffect(() => {
    setText(selected ? label(selected) : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, categories.length]);

  // Close the list when clicking elsewhere
  useEffect(() => {
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const typed = text.trim();
  const options = categories.filter((c) => label(c).toLowerCase().includes(typed.toLowerCase()));
  const exact = categories.find((c) => label(c).toLowerCase() === typed.toLowerCase());

  const pick = (c) => {
    onChange(c.id);
    setText(label(c));
    setOpen(false);
    setError('');
  };

  const create = async () => {
    if (!typed || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/categories', { name: typed });
      const created = { id: res.data.id, name: res.data.name, category_name: res.data.name };
      if (!res.data.existing && onCreated) onCreated(created);
      pick(created);
    } catch (err) {
      setError(err.response?.data?.errors?.[0]?.message || err.response?.data?.message || 'Could not add the category');
    } finally {
      setBusy(false);
    }
  };

  const handleInput = (e) => {
    const next = e.target.value;
    setText(next);
    setOpen(true);
    setError('');
    // Editing the text un-selects the old category until a new one is picked
    if (selected && next !== label(selected)) onChange('');
  };

  const handleKey = (e) => {
    if (e.key === 'Escape') return setOpen(false);
    if (e.key !== 'Enter') return;
    e.preventDefault(); // never submit the product form from here
    if (exact) pick(exact);
    else if (options.length === 1) pick(options[0]);
    else if (options.length === 0 && typed) create();
  };

  return (
    <div ref={wrapRef} className="relative">
      <input
        value={text}
        onChange={handleInput}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKey}
        placeholder="Type to search or add a category"
        autoComplete="off"
        className="w-full rounded border p-2"
      />

      {open && (
        <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded border bg-white shadow-lg">
          {options.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => pick(c)}
                className="block w-full px-3 py-2 text-left text-sm hover:bg-gray-100"
              >
                {label(c)}
              </button>
            </li>
          ))}

          {typed && !exact && (
            <li>
              <button
                type="button"
                onClick={create}
                disabled={busy}
                className="block w-full border-t px-3 py-2 text-left text-sm font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50"
              >
                {busy ? 'Adding...' : `+ Create "${typed}"`}
              </button>
            </li>
          )}

          {options.length === 0 && !typed && <li className="px-3 py-2 text-sm text-gray-500">No categories yet</li>}
        </ul>
      )}

      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

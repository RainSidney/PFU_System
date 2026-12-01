import { useEffect, useMemo, useRef, useState } from 'react';
import api from '../api/axios';

const label = (c) => c.name ?? c.category_name ?? '';

export default function CategoryCombobox({ categories = [], value, onChange, onCreated }) {
  const [extraCategories, setExtraCategories] = useState([]);

  // Merge prop categories with any newly created ones so it shows immediately
  const allCategories = useMemo(() => {
    const map = new Map();
    for (const c of categories) {
      if (c?.id != null) map.set(String(c.id), c);
    }
    for (const c of extraCategories) {
      if (c?.id != null && !map.has(String(c.id))) {
        map.set(String(c.id), c);
      }
    }
    return Array.from(map.values());
  }, [categories, extraCategories]);

  const selected = allCategories.find((c) => String(c.id) === String(value));

  const [text, setText] = useState(selected ? label(selected) : '');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const wrapRef = useRef(null);

  // Sync input label when an existing product is loaded or selection changes externally
  useEffect(() => {
    if (selected) {
      setText(label(selected));
    } else if (!value) {
      // Only clear if nothing is selected and user isn't actively typing a new name
      setText((prev) => (open ? prev : ''));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, allCategories.length]);

  // Close the list when clicking elsewhere
  useEffect(() => {
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const typed = text.trim();
  const options = allCategories.filter((c) => label(c).toLowerCase().includes(typed.toLowerCase()));
  const exact = allCategories.find((c) => label(c).toLowerCase() === typed.toLowerCase());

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
      const payload = res.data?.category ?? res.data?.data ?? res.data ?? {};
      const resolvedName = payload.name ?? payload.category_name ?? typed;
      const created = {
        id: payload.id,
        name: resolvedName,
        category_name: resolvedName,
      };

      setExtraCategories((prev) => [...prev, created]);
      if (!payload.existing && onCreated) onCreated(created);
      pick(created);
    } catch (err) {
      setError(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Could not add the category'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleInput = (e) => {
    const next = e.target.value;
    setText(next);
    setOpen(true);
    setError('');
    if (selected && next !== label(selected)) onChange('');
  };

  const handleKey = (e) => {
    if (e.key === 'Escape') return setOpen(false);
    if (e.key !== 'Enter') return;
    e.preventDefault();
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
        className="w-full rounded border border-black/30 p-2"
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
                className="block w-full border-t px-3 py-2 text-left text-sm font-medium text-[#586FFB] hover:bg-[#586FFB]/10 disabled:opacity-50"
              >
                {busy ? 'Adding...' : `+ Create "${typed}"`}
              </button>
            </li>
          )}

          {options.length === 0 && !typed && (
            <li className="px-3 py-2 text-sm text-gray-500">No categories yet</li>
          )}
        </ul>
      )}

      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
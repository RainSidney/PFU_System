import { useEffect, useRef, useState } from 'react';
import api from '../api/axios';

const MAX_FILES = 10;
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const errorText = (err) => err.response?.data?.message || 'Something went wrong. Please try again.';

// Upload, reorder, and remove product images. The FIRST image is the main one
// (shown in the products table and as the cover in the shop).
//
//   productId        the product being edited, or null while creating a new one
//   staged           (new product only) images chosen but not uploaded yet, kept by the parent form
//   onStagedChange   (new product only) updates that list
//   onChanged(imgs)  (existing product) called after every change with the saved list
export default function ImageManager({ productId, staged = [], onStagedChange, onChanged }) {
  const serverMode = Boolean(productId);

  const [images, setImages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);

  // Lets the cleanup below see the latest list
  const stagedRef = useRef(staged);
  stagedRef.current = staged;

  const load = async () => {
    const res = await api.get(`/products/${productId}/images`);
    setImages(res.data);
    if (onChanged) onChanged(res.data);
  };

  useEffect(() => {
    if (!serverMode) return;
    load().catch(() => setError('Could not load the images'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  // Free the preview memory when the form closes
  useEffect(() => () => stagedRef.current.forEach((s) => URL.revokeObjectURL(s.preview)), []);

  const items = serverMode
    ? images.map((i) => ({ key: i.id, src: i.url }))
    : staged.map((s) => ({ key: s.id, src: s.preview }));
  const count = items.length;

  const checkFiles = (files) => {
    if (count + files.length > MAX_FILES) return `A product can have up to ${MAX_FILES} images`;
    for (const f of files) {
      if (!TYPES.includes(f.type)) return `"${f.name}" is not a JPG, PNG, or WebP image`;
      if (f.size > MAX_BYTES) return `"${f.name}" is larger than 5 MB`;
    }
    return '';
  };

  const addFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    const problem = checkFiles(files);
    if (problem) return setError(problem);
    setError('');

    if (!serverMode) {
      onStagedChange([
        ...staged,
        ...files.map((file) => ({ id: crypto.randomUUID(), file, preview: URL.createObjectURL(file) })),
      ]);
      return;
    }

    setBusy(true);
    try {
      const data = new FormData();
      files.forEach((f) => data.append('images', f));
      await api.post(`/products/${productId}/images`, data);
      await load();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const move = async (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= count) return;
    setError('');

    if (!serverMode) {
      const next = [...staged];
      [next[index], next[target]] = [next[target], next[index]];
      onStagedChange(next);
      return;
    }

    setBusy(true);
    try {
      const next = [...images];
      [next[index], next[target]] = [next[target], next[index]];
      await api.put(`/products/${productId}/images/order`, { order: next.map((i) => i.id) });
      await load();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (index) => {
    setError('');

    if (!serverMode) {
      URL.revokeObjectURL(staged[index].preview);
      onStagedChange(staged.filter((_, i) => i !== index));
      return;
    }

    if (!window.confirm('Remove this image?')) return;
    setBusy(true);
    try {
      await api.delete(`/products/${productId}/images/${images[index].id}`);
      await load();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const small = 'rounded border px-1.5 py-0.5 text-xs hover:bg-gray-100 disabled:opacity-40';

  return (
    <div>
      {error && (
        <div className="mb-2 rounded border border-red-300 bg-red-50 p-2 text-xs text-red-700">{error}</div>
      )}

      {count > 0 && (
        <ul className="mb-3 flex flex-wrap gap-3">
          {items.map((item, i) => (
            <li key={item.key} className="w-24">
              <div className="relative">
                <img src={item.src} alt={`Product ${i + 1}`} className="h-24 w-24 rounded border object-cover" />
                {i === 0 && (
                  <span className="absolute left-1 top-1 rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-medium text-white">
                    Main
                  </span>
                )}
              </div>
              <div className="mt-1 flex justify-between gap-1">
                <button type="button" className={small} disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label="Move left">
                  &larr;
                </button>
                <button type="button" className={`${small} text-red-600`} disabled={busy} onClick={() => remove(i)} aria-label="Remove image">
                  Remove
                </button>
                <button type="button" className={small} disabled={busy || i === count - 1} onClick={() => move(i, 1)} aria-label="Move right">
                  &rarr;
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
        className={`rounded border-2 border-dashed p-4 text-center text-sm ${
          dragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 bg-gray-50'
        }`}
      >
        <p className="text-gray-600">Drag images here, or</p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy || count >= MAX_FILES}
          className="mt-1 rounded bg-gray-800 px-3 py-1.5 text-xs text-white hover:bg-gray-700 disabled:opacity-50"
        >
          {busy ? 'Uploading...' : 'Choose images'}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = ''; // so choosing the same file again still works
          }}
        />
        <p className="mt-2 text-xs text-gray-400">
          JPG, PNG, or WebP, up to 5 MB each ({count}/{MAX_FILES}). The first image is the main one.
          {!serverMode && count > 0 && ' New images are uploaded when you click Save.'}
        </p>
      </div>
    </div>
  );
}

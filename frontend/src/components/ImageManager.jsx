import { useEffect, useRef, useState } from 'react';
import api from '../api/axios';
import { uuid } from '../utils/uuid';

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
//   colors           the product's colours, offered as tags so the storefront can filter photos
export default function ImageManager({ productId, staged = [], onStagedChange, onChanged, colors = [] }) {
  const serverMode = Boolean(productId);

  const [images, setImages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [draggingDropzone, setDraggingDropzone] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);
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
    ? images.map((i) => ({ key: i.id, src: i.url, color: i.color }))
    : staged.map((s) => ({ key: s.id, src: s.preview, color: s.color }));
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
        ...files.map((file) => ({ id: uuid(), file, preview: URL.createObjectURL(file) })),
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

  const reorder = async (fromIndex, toIndex) => {
    if (fromIndex === null || toIndex === null || fromIndex === toIndex) return;
    if (fromIndex < 0 || toIndex < 0 || fromIndex >= count || toIndex >= count) return;
    setError('');

    if (!serverMode) {
      const next = [...staged];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      onStagedChange(next);
      return;
    }

    setBusy(true);
    try {
      const next = [...images];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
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

  const resetDragState = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  // Tag a photo with the colour it shows. Saved immediately for existing products.
  const setColor = async (index, value) => {
    const color = value || null;
    setError('');

    if (!serverMode) {
      onStagedChange(staged.map((s, i) => (i === index ? { ...s, color } : s)));
      return;
    }

    const image = images[index];
    if (!image) return;
    setImages((prev) => prev.map((im, i) => (i === index ? { ...im, color } : im)));
    try {
      await api.patch(`/products/${productId}/images/${image.id}`, { color });
    } catch (err) {
      setImages((prev) => prev.map((im, i) => (i === index ? { ...im, color: image.color } : im)));
      setError(errorText(err));
    }
  };

  return (
    <div>
      {error && (
        <div className="mb-2 rounded border border-red-300 bg-red-50 p-2 text-xs text-red-700">{error}</div>
      )}

      {count > 0 && (
        <ul className="mb-3 flex flex-wrap gap-3">
          {items.map((item, i) => {
            const isDragging = draggedIndex === i;
            const isTarget = dragOverIndex === i && draggedIndex !== i;

            return (
              <li key={item.key} className="w-24">
                <div
                draggable={!busy}
                onDragStart={(e) => {
                  setDraggedIndex(i);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', String(i));
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverIndex !== i) setDragOverIndex(i);
                }}
                onDragLeave={() => {
                  if (dragOverIndex === i) setDragOverIndex(null);
                }}
                onDrop={async (e) => {
                  e.preventDefault();
                  const raw = e.dataTransfer.getData('text/plain');
                  const sourceIndex = draggedIndex ?? (raw !== '' ? Number(raw) : null);
                  resetDragState();
                  await reorder(sourceIndex, i);
                }}
                onDragEnd={resetDragState}
                className={`group relative h-24 w-24 select-none rounded border transition-all ${
                  busy ? 'cursor-not-allowed opacity-70' : 'cursor-grab active:cursor-grabbing'
                } ${isDragging ? 'scale-95 opacity-45' : 'opacity-100'} ${
                  isTarget ? 'ring-2 ring-[#586FFB] border-[#586FFB]' : 'border-gray-200'
                }`}
              >
                <img
                  src={item.src}
                  alt={`Product ${i + 1}`}
                  draggable={false}
                  className="h-24 w-24 rounded object-cover"
                />

                {i === 0 && (
                  <span className="pointer-events-none absolute top-1 left-1 rounded bg-[#586FFB] px-1.5 py-0.5 text-[10px] font-medium text-white shadow-sm">
                    Main
                  </span>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={(e) => {
                    e.stopPropagation();
                    remove(i);
                  }}
                  title="Remove image"
                  aria-label="Remove image"
                  className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white opacity-90 transition-all hover:bg-red-600 focus:opacity-100 disabled:opacity-40 sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
                </div>

                <select
                  value={item.color || ''}
                  disabled={busy}
                  onChange={(e) => setColor(i, e.target.value)}
                  aria-label={`Colour for image ${i + 1}`}
                  className="w-full rounded-b border-0 border-t border-gray-200 bg-white px-1 py-0.5 text-[11px] text-gray-700"
                >
                  <option value="">No colour</option>
                  {colors.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                  {item.color && !colors.includes(item.color) && (
                    <option value={item.color}>{item.color}</option>
                  )}
                </select>
              </li>
            );
          })}
        </ul>
      )}

      <div
        onDragOver={(e) => {
          // Only treat as a file drop if files are being dragged from outside
          if (!Array.from(e.dataTransfer.types).includes('Files')) return;
          e.preventDefault();
          setDraggingDropzone(true);
        }}
        onDragLeave={() => setDraggingDropzone(false)}
        onDrop={(e) => {
          if (!Array.from(e.dataTransfer.types).includes('Files')) return;
          e.preventDefault();
          setDraggingDropzone(false);
          addFiles(e.dataTransfer.files);
        }}
        className={`rounded border-2 border-dashed p-4 text-center text-sm transition-colors ${
          draggingDropzone ? 'border-[#586FFB] bg-[#586FFB]/5' : 'border-gray-300 bg-gray-50'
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
          JPG, PNG, or WebP, up to 5 MB each ({count}/{MAX_FILES}). Drag thumbnails to reorder; first image is main.
          {!serverMode && count > 0 && ' New images are uploaded when you click Save.'}
        </p>
      </div>
    </div>
  );
}
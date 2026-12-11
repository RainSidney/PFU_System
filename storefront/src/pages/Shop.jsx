import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import api from '../api/client';
import ProductCard from '../components/ProductCard';
import { Spinner, ErrorMessage, inputClass, btnSecondary } from '../components/ui';
import { getErrorMessage } from '../utils/format';

const SIZE_ORDER = [
  'XXS', '2XS',
  'XS', 'X-SMALL', 'EXTRA SMALL',
  'S', 'SM', 'SMALL',
  'M', 'MD', 'MED', 'MEDIUM',
  'L', 'LG', 'LARGE',
  'XL', 'X-LARGE', 'EXTRA LARGE',
  '2XL', 'XXL', '2X-LARGE',
  '3XL', 'XXXL', '3X-LARGE',
  '4XL', 'XXXXL',
  'FREE SIZE', 'ONE SIZE', 'OS',
];

export function sortApparelSizes(sizes = []) {
  return [...sizes].sort((a, b) => {
    const normA = String(a).trim().toUpperCase();
    const normB = String(b).trim().toUpperCase();
    const idxA = SIZE_ORDER.indexOf(normA);
    const idxB = SIZE_ORDER.indexOf(normB);

    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return String(a).localeCompare(String(b));
  });
}

export default function Shop() {
  const [params, setParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState([]);
  const [filters, setFilters] = useState({ sizes: [], colors: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const page = Number(params.get('page')) || 1;
  const limit = 12;
  const pages = Math.max(1, Math.ceil(total / limit));

  useEffect(() => {
    api.get('/store/categories').then((r) => setCategories(r.data)).catch(() => {});
    api.get('/store/filters').then((r) => setFilters(r.data)).catch(() => {});
  }, []);

  const orderedSizes = useMemo(() => sortApparelSizes(filters.sizes), [filters.sizes]);

  // Every filter lives in the URL, so a filtered page can be shared or bookmarked
  const query = params.toString();
  useEffect(() => {
    setLoading(true);
    api
      .get(`/store/products?${query}&limit=${limit}`)
      .then((res) => {
        setProducts(res.data.data);
        setTotal(res.data.total);
        setError('');
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [query]);

  const setParam = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };

  const applyPrice = (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    setParam({ minPrice: form.get('minPrice'), maxPrice: form.get('maxPrice') });
  };

  const activeFilters = ['search', 'category', 'size', 'color', 'minPrice', 'maxPrice'].some((k) => params.get(k));

  const chip = (active) =>
    `rounded border px-3 py-1 text-sm ${active ? 'border-neutral-900 bg-neutral-900 text-white' : 'bg-white hover:bg-neutral-100'}`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">
          {params.get('search') ? `Results for "${params.get('search')}"` : 'Shop'}
        </h1>
        <select
          value={params.get('sort') || 'newest'}
          onChange={(e) => setParam({ sort: e.target.value === 'newest' ? '' : e.target.value })}
          className="rounded border border-neutral-300 bg-white px-3 py-2 text-sm"
          aria-label="Sort products"
        >
          <option value="newest">Newest</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
        </select>
      </div>

      <div className="grid gap-8 md:grid-cols-[220px_1fr]">
        <aside className="space-y-6">
          <div>
            <h2 className="mb-2 text-sm font-semibold">Category</h2>
            <div className="flex flex-wrap gap-2">
              <button className={chip(!params.get('category'))} onClick={() => setParam({ category: '' })}>
                All
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  className={chip(params.get('category') === String(c.id))}
                  onClick={() => setParam({ category: String(c.id) })}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          {orderedSizes.length > 0 && (
            <div>
              <h2 className="mb-2 text-sm font-semibold">Size</h2>
              <div className="flex flex-wrap gap-2">
                {orderedSizes.map((s) => (
                  <button
                    key={s}
                    className={chip(params.get('size') === s)}
                    onClick={() => setParam({ size: params.get('size') === s ? '' : s })}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {filters.colors.length > 0 && (
            <div>
              <h2 className="mb-2 text-sm font-semibold">Color</h2>
              <div className="flex flex-wrap gap-2">
                {filters.colors.map((c) => (
                  <button
                    key={c}
                    className={chip(params.get('color') === c)}
                    onClick={() => setParam({ color: params.get('color') === c ? '' : c })}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={applyPrice}>
            <h2 className="mb-2 text-sm font-semibold">Price</h2>
            <div className="flex gap-2">
              <input name="minPrice" type="number" min="0" placeholder="Min" defaultValue={params.get('minPrice') || ''} className={inputClass} />
              <input name="maxPrice" type="number" min="0" placeholder="Max" defaultValue={params.get('maxPrice') || ''} className={inputClass} />
            </div>
            <button type="submit" className={`${btnSecondary} mt-2 w-full !py-1.5 text-sm`}>
              Apply
            </button>
          </form>

          {activeFilters && (
            <button onClick={() => setParams(new URLSearchParams())} className="text-sm text-neutral-500 underline">
              Clear all filters
            </button>
          )}
        </aside>

        <section>
          <ErrorMessage>{error}</ErrorMessage>
          {loading ? (
            <Spinner />
          ) : products.length === 0 ? (
            <p className="py-10 text-center text-neutral-500">No products match your filters.</p>
          ) : (
            <>
              <p className="mb-4 text-sm text-neutral-500">{total} products</p>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} color={params.get('color')} />
                ))}
              </div>

              {pages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-4">
                  <button className={btnSecondary} disabled={page <= 1} onClick={() => setParam({ page: String(page - 1) })}>
                    Previous
                  </button>
                  <span className="text-sm">
                    Page {page} of {pages}
                  </span>
                  <button className={btnSecondary} disabled={page >= pages} onClick={() => setParam({ page: String(page + 1) })}>
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
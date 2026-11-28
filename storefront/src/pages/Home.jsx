import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import api from '../api/client';
import ProductCard from '../components/ProductCard';
import { Spinner, ErrorMessage, btnPrimary } from '../components/ui';
import { getErrorMessage } from '../utils/format';

export default function Home() {
  const [featured, setFeatured] = useState([]);
  const [latest, setLatest] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/store/products', { params: { featured: 1, limit: 4 } }),
      api.get('/store/products', { params: { sort: 'newest', limit: 8 } }),
      api.get('/store/categories'),
    ])
      .then(([f, l, c]) => {
        setFeatured(f.data.data);
        setLatest(l.data.data);
        setCategories(c.data);
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <section className="bg-neutral-900 text-white">
        <div className="mx-auto max-w-6xl px-4 py-20 text-center">
          <h1 className="mb-3 text-4xl font-bold tracking-tight sm:text-5xl">PFU Clothing Line</h1>
          <p className="mb-6 text-neutral-300">Everyday pieces, simple fits, made to last.</p>
          <Link to="/shop" className="inline-block rounded bg-white px-6 py-3 font-medium text-neutral-900">
            Shop now
          </Link>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-10">
        <ErrorMessage>{error}</ErrorMessage>
        {loading ? (
          <Spinner />
        ) : (
          <>
            {categories.length > 0 && (
              <section className="mb-12">
                <h2 className="mb-4 text-xl font-semibold">Shop by category</h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {categories.map((c) => (
                    <Link
                      key={c.id}
                      to={`/shop?category=${c.id}`}
                      className="rounded border bg-white p-6 text-center font-medium hover:bg-neutral-100"
                    >
                      {c.name}
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {featured.length > 0 && (
              <section className="mb-12">
                <h2 className="mb-4 text-xl font-semibold">Featured</h2>
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  {featured.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              </section>
            )}

            <section>
              <h2 className="mb-4 text-xl font-semibold">New arrivals</h2>
              {latest.length === 0 ? (
                <p className="text-neutral-500">No products yet. Check back soon.</p>
              ) : (
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  {latest.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              )}
              <div className="mt-8 text-center">
                <Link to="/shop" className={btnPrimary}>
                  View all products
                </Link>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

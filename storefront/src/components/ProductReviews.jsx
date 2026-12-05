import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Stars, StarInput } from './StarRating';
import PhotoPicker from './PhotoPicker';
import { ErrorMessage, Notice, Field, inputClass, btnPrimary, btnSecondary } from './ui';
import { formatDate, getErrorMessage } from '../utils/format';

const LIMIT = 5;

function ReviewForm({ productId, onSaved }) {
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [photos, setPhotos] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!rating) return setError('Please choose a star rating.');

    setSubmitting(true);
    try {
      const data = new FormData();
      data.append('rating', String(rating));
      if (title.trim()) data.append('title', title.trim());
      if (body.trim()) data.append('body', body.trim());
      photos.forEach((p) => data.append('images', p.file));

      await api.post(`/customer/products/${productId}/reviews`, data);
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="mb-8 rounded border bg-white p-4">
      <h3 className="mb-3 font-semibold">Write a review</h3>
      <ErrorMessage>{error}</ErrorMessage>

      <div className="mb-4">
        <p className="mb-1 text-sm text-neutral-600">Your rating</p>
        <StarInput value={rating} onChange={setRating} />
      </div>

      <Field label="Title (optional)">
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className={inputClass} />
      </Field>
      <Field label="Your review (optional)">
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows="4"
          maxLength={2000}
          placeholder="How is the fit, the fabric, the quality?"
          className={inputClass}
        />
      </Field>

      <div className="mb-4">
        <p className="mb-2 text-sm text-neutral-600">Photos (optional)</p>
        <PhotoPicker files={photos} onChange={setPhotos} max={5} />
      </div>

      <button type="submit" disabled={submitting} className={btnPrimary}>
        {submitting ? 'Posting...' : 'Post review'}
      </button>
    </form>
  );
}

// The whole reviews section of a product page: summary, list, and the form for customers who bought it.
export default function ProductReviews({ productId }) {
  const { customer } = useAuth();
  const location = useLocation();

  const [summary, setSummary] = useState(null);
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState('newest');
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [status, setStatus] = useState(null); // what this customer may do
  const [formOpen, setFormOpen] = useState(false);
  const [zoom, setZoom] = useState(null);

  const loadReviews = async (nextPage = 1, nextSort = sort) => {
    try {
      const res = await api.get(`/store/products/${productId}/reviews`, {
        params: { page: nextPage, limit: LIMIT, sort: nextSort },
      });
      setSummary(res.data.summary);
      setItems((prev) => (nextPage === 1 ? res.data.data : [...prev, ...res.data.data]));
      setPage(nextPage);
      setHasMore(nextPage * LIMIT < res.data.summary.total);
      setError('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const loadStatus = () => {
    if (!customer) return setStatus(null);
    api
      .get(`/customer/products/${productId}/review-status`)
      .then((res) => setStatus(res.data))
      .catch(() => setStatus(null));
  };

  useEffect(() => {
    setLoading(true);
    loadReviews(1, sort);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, sort]);

  useEffect(() => {
    loadStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, customer?.id]);

  const saved = () => {
    setFormOpen(false);
    setNotice('Thank you for your review!');
    loadReviews(1, sort);
    loadStatus();
  };

  const deleteMine = async () => {
    if (!window.confirm('Delete your review?')) return;
    try {
      await api.delete(`/customer/reviews/${status.my_review.id}`);
      setNotice('Your review was deleted.');
      loadReviews(1, sort);
      loadStatus();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const total = summary?.total || 0;

  return (
    <section id="reviews" className="mt-16 border-t pt-10">
      <h2 className="mb-6 text-xl font-semibold">Customer reviews</h2>

      <ErrorMessage>{error}</ErrorMessage>
      <Notice>{notice}</Notice>

      {loading && !summary ? (
        <p className="text-neutral-500">Loading reviews...</p>
      ) : (
        <>
          <div className="mb-8 grid gap-6 sm:grid-cols-[200px_1fr]">
            <div>
              <p className="text-4xl font-bold">{total > 0 ? summary.average.toFixed(1) : '-'}</p>
              <Stars value={summary?.average || 0} className="h-5 w-5" />
              <p className="mt-1 text-sm text-neutral-500">
                {total} review{total === 1 ? '' : 's'}
              </p>
            </div>

            <ul className="space-y-1.5">
              {[5, 4, 3, 2, 1].map((n) => {
                const count = summary?.distribution[n] || 0;
                return (
                  <li key={n} className="flex items-center gap-3 text-sm">
                    <span className="w-12 shrink-0 text-neutral-600">{n} star</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-200">
                      <div className="h-full rounded-full bg-amber-400" style={{ width: `${total ? (count / total) * 100 : 0}%` }} />
                    </div>
                    <span className="w-8 text-right text-neutral-500">{count}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* What this visitor can do */}
          {!customer ? (
            <p className="mb-8 text-sm text-neutral-600">
              <Link to="/login" state={{ from: location }} className="underline">Log in</Link> to write a review.
            </p>
          ) : status?.has_reviewed ? (
            <div className="mb-8 rounded border bg-white p-4 text-sm">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">Your review</p>
                <button onClick={deleteMine} className="text-xs text-red-700 underline">Delete my review</button>
              </div>
              <Stars value={status.my_review.rating} />
              {status.my_review.title && <p className="mt-1 font-medium">{status.my_review.title}</p>}
              {status.my_review.body && <p className="whitespace-pre-line text-neutral-700">{status.my_review.body}</p>}
              {status.my_review.status === 'hidden' && (
                <p className="mt-2 rounded bg-yellow-50 p-2 text-xs text-yellow-800">
                  The shop has hidden your review, so it is not shown on the page.
                </p>
              )}
            </div>
          ) : status?.can_review ? (
            formOpen ? (
              <ReviewForm productId={productId} onSaved={saved} />
            ) : (
              <button onClick={() => setFormOpen(true)} className={`${btnPrimary} mb-8`}>
                Write a review
              </button>
            )
          ) : status ? (
            <p className="mb-8 text-sm text-neutral-500">Only customers who received this product can review it.</p>
          ) : null}

          {/* The reviews */}
          {total > 0 && (
            <div className="mb-4 flex justify-end">
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="rounded border border-neutral-300 bg-white px-3 py-1.5 text-sm"
                aria-label="Sort reviews"
              >
                <option value="newest">Newest</option>
                <option value="highest">Highest rating</option>
                <option value="lowest">Lowest rating</option>
              </select>
            </div>
          )}

          {total === 0 ? (
            <p className="text-neutral-500">No reviews yet.</p>
          ) : (
            <ul className="divide-y rounded border bg-white">
              {items.map((r) => (
                <li key={r.id} className="p-4">
                  <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Stars value={r.rating} />
                    {r.title && <span className="font-medium">{r.title}</span>}
                  </div>
                  <p className="text-xs text-neutral-500">
                    {r.author} · {formatDate(r.created_at)} ·{' '}
                    <span className="text-green-700">Verified purchase</span>
                  </p>
                  {r.body && <p className="mt-2 whitespace-pre-line text-sm text-neutral-700">{r.body}</p>}
                  {r.images.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {r.images.map((url) => (
                        <button key={url} type="button" onClick={() => setZoom(url)} aria-label="View photo">
                          <img src={url} alt="Review photo" loading="lazy" className="h-20 w-20 rounded border object-cover hover:opacity-80" />
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}

          {hasMore && (
            <div className="mt-4 text-center">
              <button onClick={() => loadReviews(page + 1)} className={btnSecondary}>
                Show more reviews
              </button>
            </div>
          )}
        </>
      )}

      {zoom && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setZoom(null)}
        >
          <img src={zoom} alt="Review photo" className="max-h-full max-w-full rounded" />
        </div>
      )}
    </section>
  );
}

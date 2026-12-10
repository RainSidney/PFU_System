import { useEffect, useState } from 'react';
import api from '../api/axios';
import { FilterBar, SearchField, SelectField } from '../components/filters';
import { IconEye, IconEyeOff, IconTrash } from '../components/DashIcons';

const defaultFilters = { q: '', status: 'all', rating: 'all' };

const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

export default function Reviews() {
    const [reviews, setReviews] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [filters, setFilters] = useState(defaultFilters);
    const [searchText, setSearchText] = useState('');
    const [busyId, setBusyId] = useState(null);

    const isAdmin = (JSON.parse(localStorage.getItem('user') || '{}').role || '').toLowerCase() === 'admin';

    useEffect(() => {
        const timer = setTimeout(() => setFilters((f) => ({ ...f, q: searchText })), 300);
        return () => clearTimeout(timer);
    }, [searchText]);

    const loadReviews = async () => {
        try {
            const params = {};
            Object.entries(filters).forEach(([key, value]) => {
                if (value && value !== 'all') params[key] = value;
            });
            const res = await api.get('/reviews', { params });
            setReviews(res.data);
            setError('');
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load reviews');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadReviews();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [JSON.stringify(filters)]);

    const set = (key) => (value) => setFilters((f) => ({ ...f, [key]: value }));
    const active = JSON.stringify(filters) !== JSON.stringify(defaultFilters);

    const clearFilters = () => {
        setSearchText('');
        setFilters(defaultFilters);
    };

    const run = async (id, request, failMessage) => {
        setBusyId(id);
        setError('');
        try {
            await request();
            await loadReviews();
        } catch (err) {
            setError(err.response?.data?.errors?.[0]?.message || err.response?.data?.message || failMessage);
        } finally {
            setBusyId(null);
        }
    };

    const hide = (review) => {
        const note = window.prompt(
            'Hide this review from the product page?\nOptional: write the reason (only staff see it).',
            ''
        );
        if (note === null) return;
        run(review.id, () => api.patch(`/reviews/${review.id}`, { status: 'hidden', ...(note.trim() ? { note: note.trim() } : {}) }), 'Could not hide the review');
    };

    const show = (review) =>
        run(review.id, () => api.patch(`/reviews/${review.id}`, { status: 'published' }), 'Could not show the review');

    const remove = (review) => {
        if (!window.confirm('Delete this review and its photos for good? This cannot be undone.')) return;
        run(review.id, () => api.delete(`/reviews/${review.id}`), 'Could not delete the review');
    };

    return (
        <div className="p-6">
            <div className="mb-4">
                <h1 className="text-2xl font-bold">Reviews</h1>
                <p className="text-gray-500">Customer reviews shown on the product pages. Hide anything that should not be public.</p>
            </div>

            <FilterBar active={active} onClear={clearFilters}>
                <SearchField value={searchText} onChange={setSearchText} placeholder="Product, customer, or text" />
                <SelectField
                    label="Status"
                    value={filters.status}
                    onChange={set('status')}
                    options={[
                        { value: 'all', label: 'All' },
                        { value: 'published', label: 'Visible' },
                        { value: 'hidden', label: 'Hidden' },
                    ]}
                />
                <SelectField
                    label="Rating"
                    value={filters.rating}
                    onChange={set('rating')}
                    options={[{ value: 'all', label: 'All' }, ...[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} stars` }))]}
                />
            </FilterBar>

            {error && (
                <div className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">{error}</div>
            )}

            <div className="overflow-x-auto rounded-lg bg-white shadow">
                <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 text-gray-600">
                        <tr>
                            <th className="p-3">Product</th>
                            <th className="p-3">Customer</th>
                            <th className="p-3">Rating</th>
                            <th className="p-3">Review</th>
                            <th className="p-3">Status</th>
                            <th className="p-3">Date</th>
                            <th className="p-3 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan="7" className="p-6 text-center text-gray-500">Loading reviews...</td>
                            </tr>
                        ) : reviews.length > 0 ? (
                            reviews.map((r) => (
                                <tr key={r.id} className="border-t border-black/30 align-top hover:bg-gray-50">
                                    <td className="p-3 font-medium">{r.product_name}</td>
                                    <td className="p-3">
                                        {r.customer_name}
                                        <span className="block text-xs text-gray-400">{r.customer_email}</span>
                                    </td>
                                    <td className="whitespace-nowrap p-3 text-amber-500" title={`${r.rating} out of 5`}>
                                        {stars(r.rating)}
                                    </td>
                                    <td className="max-w-xs p-3">
                                        {r.title && <p className="font-medium">{r.title}</p>}
                                        {r.body && <p className="whitespace-pre-line text-gray-700">{r.body}</p>}
                                        {!r.title && !r.body && <p className="text-gray-400">(no text)</p>}
                                        {r.images.length > 0 && (
                                            <div className="mt-2 flex flex-wrap gap-2">
                                                {r.images.map((url) => (
                                                    <a key={url} href={url} target="_blank" rel="noreferrer">
                                                        <img src={url} alt="Review photo" loading="lazy" className="h-14 w-14 rounded border object-cover" />
                                                    </a>
                                                ))}
                                            </div>
                                        )}
                                        {r.status === 'hidden' && r.moderation_note && (
                                            <p className="mt-1 text-xs text-gray-500">Hidden because: {r.moderation_note}</p>
                                        )}
                                    </td>
                                    <td className="p-3">
                                        <span
                                            className={`rounded-full px-2 py-1 text-xs ${
                                                r.status === 'published' ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-700'
                                            }`}
                                        >
                                            {r.status === 'published' ? 'Visible' : 'Hidden'}
                                        </span>
                                    </td>
                                    <td className="whitespace-nowrap p-3">{new Date(r.created_at).toLocaleDateString()}</td>
                                    <td className="p-3 text-right">
                                        <div className="inline-flex gap-3">
                                            {r.status === 'published' ? (
                                                <button
                                                    type="button"
                                                    disabled={busyId === r.id}
                                                    onClick={() => hide(r)}
                                                    title="Hide review"
                                                    aria-label="Hide review"
                                                    className="p-1 text-gray-500 transition-colors hover:text-gray-700 disabled:opacity-50"
                                                >
                                                    <IconEyeOff className="h-4 w-4" />
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    disabled={busyId === r.id}
                                                    onClick={() => show(r)}
                                                    title="Show review"
                                                    aria-label="Show review"
                                                    className="p-1 text-gray-500 transition-colors hover:text-gray-700 disabled:opacity-50"
                                                >
                                                    <IconEye className="h-4 w-4" />
                                                </button>
                                            )}
                                            {isAdmin && (
                                                <button
                                                    type="button"
                                                    disabled={busyId === r.id}
                                                    onClick={() => remove(r)}
                                                    title="Delete review"
                                                    aria-label="Delete review"
                                                    className="p-1 text-gray-500 transition-colors hover:text-red-600 disabled:opacity-50"
                                                >
                                                    <IconTrash className="h-4 w-4" />
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="7" className="p-6 text-center text-gray-500">
                                    No reviews match your filters
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

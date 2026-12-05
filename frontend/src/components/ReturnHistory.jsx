import { useEffect, useState } from 'react';
import api from '../api/axios';
import { formatDateTime } from '../utils/format';

// "Who did what" for one return. Reloads whenever refreshKey changes (for example the status).
export default function ReturnHistory({ returnId, refreshKey }) {
    const [entries, setEntries] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        api
            .get(`/activity/return/${returnId}`)
            .then((res) => {
                setEntries(res.data);
                setError('');
            })
            .catch(() => setError('Could not load the history'));
    }, [returnId, refreshKey]);

    return (
        <div className="rounded border border-black/30 p-3">
            <h3 className="mb-2 text-sm font-semibold text-gray-800">History</h3>

            {error && <p className="text-sm text-red-600">{error}</p>}
            {!entries && !error && <p className="text-sm text-gray-500">Loading...</p>}
            {entries && entries.length === 0 && (
                <p className="text-sm text-gray-500">No staff actions recorded for this return yet.</p>
            )}

            {entries && entries.length > 0 && (
                <ul className="space-y-2">
                    {entries.map((e) => (
                        <li key={e.id} className="flex gap-3 text-sm">
                            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-500" />
                            <div>
                                <p className="text-gray-800">{e.summary}</p>
                                <p className="text-xs text-gray-500">
                                    {e.user_name}
                                    {e.user_role ? ` (${e.user_role})` : ''} · {formatDateTime(e.created_at)}
                                </p>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

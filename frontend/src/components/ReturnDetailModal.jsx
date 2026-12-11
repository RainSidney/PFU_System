import { useEffect, useState } from 'react';
import api from '../api/axios';
import { formatPrice } from '../utils/format';
import { REASON_LABEL, RETURN_STATUS_LABEL, RETURN_STATUS_STYLE } from '../utils/returns';
import ReturnHistory from './ReturnHistory';
import AuthImage from './AuthImage';

const PAYMENT_LABEL = {
    unpaid: 'Unpaid',
    awaiting_verification: 'Awaiting verification',
    paid: 'Paid',
    failed: 'Failed',
    refunded: 'Refunded',
    partially_refunded: 'Partially refunded',
};

const buttonBase = 'rounded px-3 py-1.5 text-xs font-medium disabled:opacity-50';

export default function ReturnDetailModal({ returnId, onClose, onUpdated }) {
    const [ret, setRet] = useState(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    const [note, setNote] = useState('');
    const [dispositions, setDispositions] = useState({});
    const [resolution, setResolution] = useState('refund');
    const [amount, setAmount] = useState('');
    const [viewer, setViewer] = useState(null); // path of the photo shown full size

    const load = async () => {
        try {
            setError('');
            const res = await api.get(`/returns/${returnId}`);
            const r = res.data;
            setRet(r);

            // Sensible starting values for the next step
            setDispositions(
                Object.fromEntries(r.items.map((i) => [i.id, r.reason === 'damaged' ? 'discard' : 'restock']))
            );
            const refundable = ['paid', 'partially_refunded'].includes(r.order.payment_status);
            setResolution(refundable ? 'refund' : 'replacement');
            setAmount(Math.max(0, Math.min(r.items_value, r.refundable_remaining)).toFixed(2));
            setNote('');
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load the return');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!returnId) return;
        setLoading(true);
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [returnId]);

    const send = async (payload, confirmText) => {
        if (confirmText && !window.confirm(confirmText)) return;

        setSubmitting(true);
        setError('');
        try {
            await api.patch(`/returns/${ret.id}/status`, payload);
            await load();
            if (onUpdated) await onUpdated();
        } catch (err) {
            setError(err.response?.data?.errors?.[0]?.message || err.response?.data?.message || 'The action failed');
        } finally {
            setSubmitting(false);
        }
    };

    const trimmed = note.trim();
    const withNote = trimmed ? { note: trimmed } : {};

    const approve = () => send({ action: 'approve', ...withNote });

    const reject = () => {
        if (trimmed.length < 3) {
            return setError('Write the reason for the customer in the note box first.');
        }
        send({ action: 'reject', note: trimmed }, 'Reject this return? The customer will be emailed your note.');
    };

    const receive = () =>
        send(
            {
                action: 'receive',
                dispositions: ret.items.map((i) => ({ returnItemId: i.id, disposition: dispositions[i.id] })),
                ...withNote,
            },
            'Confirm the parcel arrived? Items marked "Restock" go back into stock now.'
        );

    const complete = () => {
        if (resolution === 'refund') {
            const value = Number(amount);
            if (!(value > 0)) return setError('Enter the amount to refund.');
            send(
                { action: 'complete', resolution: 'refund', amount: value, ...withNote },
                `Complete this return and record a refund of ${formatPrice(value)}? Make sure the money was sent to the customer.`
            );
        } else {
            send(
                { action: 'complete', resolution: 'replacement', ...withNote },
                'Complete this return as a replacement? You will send the replacement yourself.'
            );
        }
    };

    const canRefundMoney = ret && ['paid', 'partially_refunded'].includes(ret.order.payment_status);
    const shopFault = ret && ['damaged', 'wrong_item'].includes(ret.reason);
    const active = ret && ['requested', 'approved', 'received'].includes(ret.status);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg bg-white p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                    <div>
                        <h2 className="text-xl font-bold">Return {ret ? ret.return_number || `#${ret.id}` : `#${returnId}`}</h2>
                        {ret && (
                            <p className="text-xs text-gray-500">
                                Requested on {new Date(ret.created_at).toLocaleDateString()} for order{' '}
                                {ret.order.order_number || `#${ret.order.id}`}
                            </p>
                        )}
                    </div>
                    {ret && (
                        <span className={`rounded-full px-3 py-1 text-xs font-medium ${RETURN_STATUS_STYLE[ret.status]}`}>
                            {RETURN_STATUS_LABEL[ret.status]}
                        </span>
                    )}
                </div>

                {error && (
                    <div className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">{error}</div>
                )}

                {loading ? (
                    <p className="py-6 text-sm text-gray-500">Loading return...</p>
                ) : !ret ? (
                    <p className="py-6 text-sm text-gray-500">Return not found.</p>
                ) : (
                    <div className="space-y-5">
                        {/* Customer and reason */}
                        <div className="rounded border border-black/30 bg-gray-50 p-3 text-sm">
                            <p className="text-gray-700">
                                <span className="font-medium">Customer:</span> {ret.customer.name}
                                {ret.customer.email ? ` · ${ret.customer.email}` : ''}
                                {ret.customer.phone ? ` · ${ret.customer.phone}` : ''}
                            </p>
                            <p className="text-gray-700">
                                <span className="font-medium">Reason:</span> {REASON_LABEL[ret.reason] || ret.reason}
                            </p>
                            {ret.details && (
                                <p className="whitespace-pre-line text-gray-700">
                                    <span className="font-medium">Customer's note:</span> {ret.details}
                                </p>
                            )}
                            {ret.staff_note && (
                                <p className="whitespace-pre-line text-gray-700">
                                    <span className="font-medium">Note to customer:</span> {ret.staff_note}
                                </p>
                            )}
                        </div>

                        {/* Photos from the customer */}
                        {ret.images && ret.images.length > 0 && (
                            <div className="rounded border border-black/30 p-3">
                                <h3 className="mb-2 text-sm font-semibold text-gray-800">
                                    Photos from the customer ({ret.images.length})
                                </h3>
                                <div className="flex flex-wrap gap-2">
                                    {ret.images.map((img) => (
                                        <button
                                            key={img.id}
                                            type="button"
                                            onClick={() => setViewer(img.path)}
                                            className="overflow-hidden rounded border border-black/30 hover:opacity-80"
                                            aria-label="View photo"
                                        >
                                            <AuthImage path={img.path} alt="Return photo" className="h-20 w-20 object-cover" />
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Items */}
                        <div className="overflow-x-auto rounded border border-black/30">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-gray-50 text-gray-600">
                                    <tr>
                                        <th className="p-2.5">Product</th>
                                        <th className="p-2.5">Variant</th>
                                        <th className="p-2.5">Qty</th>
                                        <th className="p-2.5">Value</th>
                                        <th className="p-2.5">{ret.status === 'approved' ? 'When it arrives' : 'Outcome'}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {ret.items.map((item) => (
                                        <tr key={item.id} className="border-t border-black/30">
                                            <td className="p-2.5 font-medium">{item.product_name}</td>
                                            <td className="p-2.5 text-gray-600">{item.variant_label}</td>
                                            <td className="p-2.5">{item.quantity}</td>
                                            <td className="p-2.5">{formatPrice(item.quantity * item.unit_price)}</td>
                                            <td className="p-2.5">
                                                {ret.status === 'approved' ? (
                                                    <select
                                                        value={dispositions[item.id] || 'restock'}
                                                        onChange={(e) =>
                                                            setDispositions({ ...dispositions, [item.id]: e.target.value })
                                                        }
                                                        className="rounded border bg-white px-2 py-1 text-xs"
                                                    >
                                                        <option value="restock">Restock (back on the shelf)</option>
                                                        <option value="discard">Discard (damaged)</option>
                                                    </select>
                                                ) : item.disposition ? (
                                                    <span className="text-xs capitalize text-gray-600">
                                                        {item.disposition === 'restock' ? 'Restocked' : 'Discarded'}
                                                    </span>
                                                ) : (
                                                    <span className="text-xs text-gray-400">-</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Order and payment context */}
                        <div className="rounded border border-black/30 p-3 text-sm text-gray-700">
                            <p>
                                <span className="font-medium">Order total:</span> {formatPrice(ret.order.total_amount)} ·{' '}
                                <span className="font-medium">Payment:</span>{' '}
                                {PAYMENT_LABEL[ret.order.payment_status] || ret.order.payment_status}
                            </p>
                            {ret.order.refunded_amount > 0 && (
                                <p>
                                    <span className="font-medium">Already refunded on this order:</span>{' '}
                                    {formatPrice(ret.order.refunded_amount)}
                                </p>
                            )}
                            {ret.status === 'completed' && (
                                <p className="mt-1">
                                    <span className="font-medium">Result:</span>{' '}
                                    {ret.resolution === 'refund'
                                        ? `Refunded ${formatPrice(ret.refund_amount)}`
                                        : 'Replacement sent'}
                                    {ret.handled_by_name ? ` · handled by ${ret.handled_by_name}` : ''}
                                </p>
                            )}
                        </div>

                        {/* What staff can do next */}
                        {active && (
                            <div className="rounded border border-black/30 p-3 text-sm">
                                <h3 className="mb-2 font-semibold text-gray-800">
                                    {ret.status === 'requested' && 'Review this request'}
                                    {ret.status === 'approved' && 'Waiting for the parcel'}
                                    {ret.status === 'received' && 'Finish the return'}
                                </h3>

                                {ret.status === 'received' && (
                                    <div className="mb-3 space-y-2">
                                        <label className="flex items-center gap-2">
                                            <input
                                                type="radio"
                                                name="resolution"
                                                checked={resolution === 'refund'}
                                                disabled={!canRefundMoney}
                                                onChange={() => setResolution('refund')}
                                            />
                                            Refund money
                                        </label>
                                        {!canRefundMoney && (
                                            <p className="ml-6 text-xs text-gray-500">
                                                No payment was received for this order, so there is nothing to refund.
                                            </p>
                                        )}
                                        {resolution === 'refund' && canRefundMoney && (
                                            <div className="ml-6">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="0.01"
                                                        value={amount}
                                                        onChange={(e) => setAmount(e.target.value)}
                                                        className="w-32 rounded border bg-white px-2 py-1"
                                                    />
                                                    {shopFault && ret.order.shipping_fee > 0 && (
                                                        <button
                                                            type="button"
                                                            className="rounded border border-black/30 px-2 py-1 text-xs hover:bg-gray-100"
                                                            onClick={() =>
                                                                setAmount(
                                                                    Math.min(
                                                                        Number(amount || 0) + ret.order.shipping_fee,
                                                                        ret.refundable_remaining
                                                                    ).toFixed(2)
                                                                )
                                                            }
                                                        >
                                                            Add shipping fee ({formatPrice(ret.order.shipping_fee)})
                                                        </button>
                                                    )}
                                                </div>
                                                <p className="mt-1 text-xs text-gray-500">
                                                    Returned items are worth {formatPrice(ret.items_value)}. You can refund up
                                                    to {formatPrice(ret.refundable_remaining)} on this order.
                                                </p>
                                            </div>
                                        )}
                                        <label className="flex items-center gap-2">
                                            <input
                                                type="radio"
                                                name="resolution"
                                                checked={resolution === 'replacement'}
                                                onChange={() => setResolution('replacement')}
                                            />
                                            Send a replacement (you arrange it yourself)
                                        </label>
                                    </div>
                                )}

                                <label className="mb-1 block text-xs text-gray-500">
                                    Note to the customer (they see it){ret.status !== 'received' ? ', required when rejecting' : ''}
                                </label>
                                <textarea
                                    value={note}
                                    onChange={(e) => setNote(e.target.value)}
                                    rows="2"
                                    maxLength={500}
                                    className="mb-3 w-full rounded border bg-white p-2 text-sm"
                                />

                                <div className="flex flex-wrap gap-2">
                                    {ret.status === 'requested' && (
                                        <button type="button" disabled={submitting} onClick={approve} className={`${buttonBase} bg-green-600 text-white hover:bg-green-700`}>
                                            Approve return
                                        </button>
                                    )}
                                    {ret.status === 'approved' && (
                                        <button type="button" disabled={submitting} onClick={receive} className={`${buttonBase} bg-blue-600 text-white hover:bg-blue-700`}>
                                            Mark parcel received
                                        </button>
                                    )}
                                    {ret.status === 'received' && (
                                        <button type="button" disabled={submitting} onClick={complete} className={`${buttonBase} bg-green-600 text-white hover:bg-green-700`}>
                                            Complete return
                                        </button>
                                    )}
                                    {['requested', 'approved'].includes(ret.status) && (
                                        <button type="button" disabled={submitting} onClick={reject} className={`${buttonBase} bg-red-600 text-white hover:bg-red-700`}>
                                            Reject
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}

                        <ReturnHistory returnId={ret.id} refreshKey={`${ret.status}-${ret.refund_amount}`} />

                        <div className="flex justify-end border-t pt-4">
                            <button
                                type="button"
                                onClick={onClose}
                                className="rounded border border-black/30 px-4 py-1.5 text-sm text-gray-700 hover:bg-gray-100"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {viewer && (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4"
                    onClick={() => setViewer(null)}
                >
                    <AuthImage path={viewer} alt="Return photo" className="max-h-[90vh] max-w-[90vw] rounded" />
                </div>
            )}
        </div>
    );
}

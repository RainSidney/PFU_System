import { useEffect, useState } from 'react';
import api from '../api/axios';
import { formatPrice, statusStyles } from '../utils/format';
import { Link } from 'react-router';
import OrderHistory from './OrderHistory';
import { REASON_LABEL, RETURN_STATUS_LABEL, RETURN_STATUS_STYLE } from '../utils/returns';

const NEXT = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['packed', 'cancelled'],
    packed: ['shipped', 'cancelled'],
    shipped: ['completed', 'cancelled'],
    completed: [],
    cancelled: [],
};

const METHOD_LABEL = {
    cod: 'Cash on delivery',
    bank_transfer: 'Bank transfer',
    ewallet: 'E-wallet',
    card: 'Card',
};

const PAYMENT_LABEL = {
    unpaid: 'Unpaid',
    awaiting_verification: 'Awaiting verification',
    paid: 'Paid',
    failed: 'Failed',
    refunded: 'Refunded',
    partially_refunded: 'Partially refunded',
};

const PAYMENT_STYLE = {
    unpaid: 'bg-amber-100 text-amber-800',
    awaiting_verification: 'bg-blue-100 text-blue-800',
    paid: 'bg-green-100 text-green-800',
    failed: 'bg-red-100 text-red-700',
    refunded: 'bg-gray-200 text-gray-700',
    partially_refunded: 'bg-orange-100 text-orange-800',
};

const actionButtonStyle = (nextStatus) => {
    if (nextStatus === 'cancelled') {
        return 'bg-red-600 text-white hover:bg-red-700';
    }
    if (nextStatus === 'completed') {
        return 'bg-green-600 text-white hover:bg-green-700';
    }
    return 'bg-blue-600 text-white hover:bg-blue-700';
};

export default function OrderDetailModal({ orderId, onClose, onUpdated }) {
    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    const fetchOrderDetail = async () => {
        try {
            setError('');
            const res = await api.get(`/orders/${orderId}`);
            setOrder(res.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load order details');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!orderId) return;
        setLoading(true);
        fetchOrderDetail();
    }, [orderId]);

    const changeStatus = async (newStatus) => {
        if (newStatus === 'cancelled') {
            const confirmed = window.confirm(
                order.payment_status === 'paid'
                    ? 'Cancel this order? Stock will be restored. Payment was already received, so you will need to refund the customer, then click "Mark as refunded".'
                    : 'Cancel this order? Stock will be restored.'
            );
            if (!confirmed) return;
        }

        setSubmitting(true);
        setError('');
        try {
            await api.patch(`/orders/${order.id}/status`, { status: newStatus });
            await fetchOrderDetail();
            if (onUpdated) {
                await onUpdated();
            }
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to update status');
        } finally {
            setSubmitting(false);
        }
    };

    const markPayment = async (action) => {
        let reference = '';

        if (action === 'received') {
            const answer = window.prompt(
                `Confirm you received ${formatPrice(order.total_amount)} for this order.\nOptional: enter a receipt or reference number, then press OK.`,
                ''
            );
            if (answer === null) return;
            reference = answer.trim();
        } else if (
            !window.confirm('Mark this order as refunded? Only do this after the money was returned to the customer.')
        ) {
            return;
        }

        setSubmitting(true);
        setError('');
        try {
            await api.patch(`/orders/${order.id}/payment`, { action, ...(reference ? { reference } : {}) });
            await fetchOrderDetail();
            if (onUpdated) {
                await onUpdated();
            }
        } catch (err) {
            setError(
                err.response?.data?.errors?.[0]?.message || err.response?.data?.message || 'Failed to update payment'
            );
        } finally {
            setSubmitting(false);
        }
    };

    const items = order?.items || [];
    const computedSubtotal = items.reduce(
        (sum, item) => sum + Number(item.quantity) * Number(item.unit_price),
        0
    );
    const nextActions = order ? NEXT[order.status] || [] : [];
    const isCod = order?.payment_method === 'cod';
    const canReceive =
        Boolean(order) &&
        order.status !== 'cancelled' &&
        ['unpaid', 'awaiting_verification', 'failed'].includes(order.payment_status) &&
        !(isCod && order.status === 'pending');
    const canRefund = Boolean(order) && order.status === 'cancelled' && order.payment_status === 'paid';

    // Transfer and e-wallet orders cannot be confirmed until the payment is verified
    const blockedReason = (nextStatus) =>
        nextStatus === 'confirmed' && order.payment_method !== 'cod' && order.payment_status !== 'paid'
            ? 'Mark the payment received first'
            : undefined;

    const paymentHint = () => {
        if (!order) return '';
        if (order.status === 'cancelled') {
            return order.payment_status === 'paid'
                ? 'Cancelled after payment. Refund the customer, then click "Mark as refunded".'
                : '';
        }
        if (['paid', 'refunded', 'partially_refunded'].includes(order.payment_status)) return '';
        if (isCod) {
            return order.status === 'pending'
                ? 'Cash on delivery: confirm the order first. The cash is collected when the parcel is delivered.'
                : 'Cash on delivery: click "Mark payment received" once the cash is collected or the courier has remitted it.';
        }
        return order.payment_status === 'awaiting_verification'
            ? 'The customer sent a payment reference. Check your bank or e-wallet, then click "Mark payment received".'
            : 'Waiting for the customer to pay. The order is cancelled automatically if payment does not arrive in time.';
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg bg-white p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                    <div>
                        <h2 className="text-xl font-bold">
                            Order {order ? order.order_number || `#${order.id}` : `#${orderId}`}
                        </h2>
                        {order?.created_at && (
                            <p className="text-xs text-gray-500">
                                Placed on {new Date(order.created_at).toLocaleDateString()}
                            </p>
                        )}
                    </div>

                    {order && (
                        <span
                            className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
                                statusStyles[order.status] || 'bg-gray-100 text-gray-700'
                            }`}
                        >
                            {order.status}
                        </span>
                    )}
                </div>

                {error && (
                    <div className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
                        {error}
                    </div>
                )}

                {loading ? (
                    <p className="py-6 text-sm text-gray-500">Loading order details...</p>
                ) : !order ? (
                    <p className="py-6 text-sm text-gray-500">Order not found.</p>
                ) : (
                    <div className="space-y-5">
                        {/* Customer & Shipping Info */}
                        <div className="rounded border border-black/30 bg-gray-50 p-3 text-sm">
                            <h3 className="mb-1 font-semibold text-gray-800">Customer & Shipping</h3>
                            <p className="text-gray-700">
                                <span className="font-medium">Name:</span> {order.customer_name || '-'}
                            </p>
                            <p className="text-gray-700">
                                <span className="font-medium">Contact:</span>{' '}
                                {order.customer_phone || order.customer_email || '-'}
                            </p>
                            <p className="text-gray-700">
                                <span className="font-medium">Shipping Address:</span>{' '}
                                {order.shipping_address || order.address || '-'}
                            </p>
                        </div>

                        {/* Items Table */}
                        <div className="overflow-x-auto rounded border border-black/30">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-gray-50 text-gray-600">
                                    <tr>
                                        <th className="p-2.5">Product</th>
                                        <th className="p-2.5">Size / Color</th>
                                        <th className="p-2.5">Qty</th>
                                        <th className="p-2.5">Unit Price</th>
                                        <th className="p-2.5 text-right">Line Total</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.length > 0 ? (
                                        items.map((item) => {
                                            const lineTotal =
                                                Number(item.quantity) * Number(item.unit_price);
                                            return (
                                                <tr key={item.id} className="border-t border-black/30">
                                                    <td className="p-2.5 font-medium">
                                                        {item.product_name}
                                                        {item.sku && (
                                                            <span className="ml-1.5 text-xs text-gray-400">
                                                                ({item.sku})
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="p-2.5 text-gray-600">
                                                        {[item.size, item.color].filter(Boolean).join(' / ') || '-'}
                                                    </td>
                                                    <td className="p-2.5">{item.quantity}</td>
                                                    <td className="p-2.5">{formatPrice(item.unit_price)}</td>
                                                    <td className="p-2.5 text-right font-medium">
                                                        {formatPrice(lineTotal)}
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    ) : (
                                        <tr>
                                            <td colSpan="5" className="p-4 text-center text-gray-500">
                                                No items in this order
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Order Total & Sanity Check */}
                        <div className="flex flex-col items-end space-y-1 border-t pt-3 text-sm">
                            <div className="text-gray-600">
                                Items Subtotal Check:{' '}
                                <span className="font-medium">{formatPrice(computedSubtotal)}</span>
                            </div>
                            <div className="text-base font-bold text-gray-900">
                                Order Total: {formatPrice(order.total_amount)}
                            </div>
                        </div>

                        {/* Payment */}
                        <div className="rounded border border-black/30 p-3 text-sm">
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                <h3 className="font-semibold text-gray-800">Payment</h3>
                                <span
                                    className={`rounded-full px-2 py-1 text-xs font-medium ${
                                        PAYMENT_STYLE[order.payment_status] || 'bg-gray-100 text-gray-700'
                                    }`}
                                >
                                    {PAYMENT_LABEL[order.payment_status] || order.payment_status}
                                </span>
                            </div>
                            <p className="text-gray-700">
                                <span className="font-medium">Method:</span>{' '}
                                {METHOD_LABEL[order.payment_method] || order.payment_method}
                            </p>
                            {order.payment_reference && (
                                <p className="text-gray-700">
                                    <span className="font-medium">Reference:</span> {order.payment_reference}
                                </p>
                            )}
                            {order.paid_at && order.payment_status === 'paid' && (
                                <p className="text-gray-700">
                                    <span className="font-medium">Received:</span>{' '}
                                    {new Date(order.paid_at).toLocaleString()}
                                    {order.paid_by_name ? ` by ${order.paid_by_name}` : ''}
                                </p>
                            )}
                            {Number(order.refunded_amount) > 0 && (
                                <p className="text-gray-700">
                                    <span className="font-medium">Refunded so far:</span> {formatPrice(order.refunded_amount)}
                                </p>
                            )}
                            {paymentHint() && <p className="mt-2 text-xs text-gray-500">{paymentHint()}</p>}

                            {(canReceive || canRefund) && (
                                <div className="mt-3 flex gap-2">
                                    {canReceive && (
                                        <button
                                            type="button"
                                            disabled={submitting}
                                            onClick={() => markPayment('received')}
                                            className="rounded bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50"
                                        >
                                            Mark payment received
                                        </button>
                                    )}
                                    {canRefund && (
                                        <button
                                            type="button"
                                            disabled={submitting}
                                            onClick={() => markPayment('refunded')}
                                            className="rounded border border-black/30 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                                        >
                                            Mark as refunded
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Returns */}
                        {order.returns && order.returns.length > 0 && (
                            <div className="rounded border border-black/30 p-3 text-sm">
                                <h3 className="mb-2 font-semibold text-gray-800">Returns</h3>
                                <ul className="space-y-2">
                                    {order.returns.map((r) => (
                                        <li key={r.id} className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="text-gray-700">
                                                {r.return_number || `#${r.id}`} · {REASON_LABEL[r.reason] || r.reason}
                                                {r.status === 'completed' && r.resolution === 'refund'
                                                    ? ` · refunded ${formatPrice(r.refund_amount)}`
                                                    : ''}
                                            </span>
                                            <span className="flex items-center gap-2">
                                                <span className={`rounded-full px-2 py-0.5 text-xs ${RETURN_STATUS_STYLE[r.status] || 'bg-gray-100 text-gray-700'}`}>
                                                    {RETURN_STATUS_LABEL[r.status] || r.status}
                                                </span>
                                                <Link to={`/returns?open=${r.id}`} className="text-xs text-blue-600 underline">
                                                    Open
                                                </Link>
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {/* Who changed what */}
                        <OrderHistory orderId={order.id} refreshKey={`${order.status}-${order.payment_status}`} />

                        {/* Workflow Actions & Footer */}
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                            <div className="flex flex-wrap gap-2">
                                {nextActions.map((nextStatus) => (
                                    <button
                                        key={nextStatus}
                                        type="button"
                                        disabled={submitting || Boolean(blockedReason(nextStatus))}
                                        title={blockedReason(nextStatus)}
                                        onClick={() => changeStatus(nextStatus)}
                                        className={`rounded bg-[#586FFB] px-3 py-1.5 text-xs font-medium capitalize disabled:opacity-50 ${actionButtonStyle(
                                            nextStatus
                                        )}`}
                                    >
                                        Mark as {nextStatus}
                                    </button>
                                ))}
                            </div>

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
        </div>
    );
}
import { formatPrice } from './format';

export const RETURN_REASONS = [
  { value: 'damaged', label: 'Damaged or defective' },
  { value: 'wrong_item', label: 'Wrong item received' },
  { value: 'wrong_size', label: 'Wrong size' },
  { value: 'not_as_described', label: 'Not as described' },
  { value: 'other', label: 'Other' },
];

export const RETURN_REASON_LABEL = Object.fromEntries(RETURN_REASONS.map((r) => [r.value, r.label]));

// What the customer sees for each step of a return
export const returnStatusInfo = {
  requested: {
    label: 'Request received',
    style: 'bg-yellow-100 text-yellow-800',
    text: () => 'We are reviewing your request. You can cancel it until it is approved.',
  },
  approved: {
    label: 'Approved',
    style: 'bg-blue-100 text-blue-800',
    text: () => 'Your return was approved. Please send the item(s) back to us as described below.',
  },
  received: {
    label: 'Item received',
    style: 'bg-indigo-100 text-indigo-800',
    text: () => 'We received your parcel and are finishing your return.',
  },
  completed: {
    label: 'Completed',
    style: 'bg-green-100 text-green-800',
    text: (r) => (r.resolution === 'refund' ? `We refunded ${formatPrice(r.refund_amount)}.` : 'We will send you a replacement.'),
  },
  rejected: {
    label: 'Not approved',
    style: 'bg-red-100 text-red-800',
    text: () => 'We could not approve this return.',
  },
  cancelled: {
    label: 'Cancelled',
    style: 'bg-neutral-200 text-neutral-700',
    text: () => 'You cancelled this request.',
  },
};

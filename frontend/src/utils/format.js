export const formatPrice = (value) =>
  new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(
    Number(value) || 0
  );

export const formatDate = (value) => (value ? new Date(value).toLocaleDateString() : '—');

export const formatDateTime = (value) =>
  value ? new Date(value).toLocaleString() : 'Never';

export const statusStyles = {
  pending: 'bg-yellow-100 text-yellow-700',
  confirmed: 'bg-blue-100 text-blue-700',
  packed: 'bg-indigo-100 text-indigo-700',
  shipped: 'bg-purple-100 text-purple-700',
  completed: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
};

// Handles both error shapes from the backend:
// { message } and { message, errors: [{ field, message }] } from Zod
export const getErrorMessage = (err, fallback = 'Something went wrong') => {
  const data = err.response?.data;
  if (data?.errors?.length) {
    return data.errors.map((e) => `${e.field}: ${e.message}`).join(', ');
  }
  return data?.message || (err.response ? fallback : 'Cannot reach the server');
};

import { useEffect, useState } from 'react';
import api from '../api/client';
import { Spinner, ErrorMessage, Field, inputClass, btnPrimary, btnSecondary } from '../components/ui';
import { getErrorMessage } from '../utils/format';

const empty = { label: '', recipient_name: '', phone: '', line1: '', line2: '', city: '', province: '', postal_code: '' };
const fieldsOf = (a) => ({
  label: a.label || '',
  recipient_name: a.recipient_name,
  phone: a.phone,
  line1: a.line1,
  line2: a.line2 || '',
  city: a.city,
  province: a.province,
  postal_code: a.postal_code,
});

export default function Addresses() {
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const load = () =>
    api
      .get('/customer/addresses')
      .then((res) => setAddresses(res.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, []);

  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const startNew = () => {
    setForm(empty);
    setEditingId(null);
    setShowForm(true);
  };

  const startEdit = (a) => {
    setForm(fieldsOf(a));
    setEditingId(a.id);
    setShowForm(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) await api.put(`/customer/addresses/${editingId}`, form);
      else await api.post('/customer/addresses', form);
      setShowForm(false);
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const makeDefault = async (a) => {
    try {
      await api.put(`/customer/addresses/${a.id}`, { ...fieldsOf(a), is_default: true });
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const remove = async (a) => {
    if (!window.confirm('Delete this address?')) return;
    try {
      await api.delete(`/customer/addresses/${a.id}`);
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) return <Spinner />;

  return (
    <div>
      <ErrorMessage>{error}</ErrorMessage>

      {!showForm && (
        <button onClick={startNew} className={`${btnPrimary} mb-4`}>Add address</button>
      )}

      {showForm && (
        <form onSubmit={submit} className="mb-6 rounded border bg-white p-4">
          <h2 className="mb-3 font-semibold">{editingId ? 'Edit address' : 'New address'}</h2>
          <Field label="Label (optional, e.g. Home)"><input name="label" value={form.label} onChange={set} className={inputClass} /></Field>
          <div className="grid gap-x-3 sm:grid-cols-2">
            <Field label="Full name"><input name="recipient_name" value={form.recipient_name} onChange={set} className={inputClass} required /></Field>
            <Field label="Phone"><input name="phone" value={form.phone} onChange={set} className={inputClass} required /></Field>
          </div>
          <Field label="Address"><input name="line1" value={form.line1} onChange={set} className={inputClass} required /></Field>
          <Field label="Apartment, building, barangay (optional)"><input name="line2" value={form.line2} onChange={set} className={inputClass} /></Field>
          <div className="grid gap-x-3 sm:grid-cols-3">
            <Field label="City"><input name="city" value={form.city} onChange={set} className={inputClass} required /></Field>
            <Field label="Province / state"><input name="province" value={form.province} onChange={set} className={inputClass} required /></Field>
            <Field label="Postal code"><input name="postal_code" value={form.postal_code} onChange={set} className={inputClass} required /></Field>
          </div>
          <div className="flex gap-2">
            <button type="submit" className={btnPrimary}>Save</button>
            <button type="button" onClick={() => setShowForm(false)} className={btnSecondary}>Cancel</button>
          </div>
        </form>
      )}

      {addresses.length === 0 && !showForm ? (
        <p className="text-neutral-500">You have no saved addresses.</p>
      ) : (
        <ul className="space-y-3">
          {addresses.map((a) => (
            <li key={a.id} className="rounded border bg-white p-4 text-sm">
              <p className="font-medium">
                {a.recipient_name} {a.label && <span className="text-neutral-500">({a.label})</span>}
                {a.is_default && <span className="ml-2 rounded bg-neutral-900 px-2 py-0.5 text-xs text-white">Default</span>}
              </p>
              <p className="text-neutral-600">
                {a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.province} {a.postal_code} · {a.phone}
              </p>
              <div className="mt-2 flex gap-4">
                <button onClick={() => startEdit(a)} className="underline">Edit</button>
                {!a.is_default && <button onClick={() => makeDefault(a)} className="underline">Make default</button>}
                <button onClick={() => remove(a)} className="text-red-600 underline">Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

import { useState } from 'react';
import { Link } from 'react-router';
import api from '../api/client';
import { ErrorMessage, Notice, Field, inputClass, btnPrimary } from '../components/ui';
import { getErrorMessage } from '../utils/format';

export default function Register() {
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/customer/auth/register', { ...form, phone: form.phone || undefined });
      setMessage(res.data.message);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  if (message) {
    return (
      <div className="mx-auto max-w-sm px-4 py-12 text-center">
        <Notice>{message}</Notice>
        <Link to="/login" className={btnPrimary}>Go to log in</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-sm px-4 py-12">
      <h1 className="mb-6 text-2xl font-bold">Create an account</h1>
      <form onSubmit={submit} className="rounded border bg-white p-6">
        <ErrorMessage>{error}</ErrorMessage>
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name"><input name="first_name" value={form.first_name} onChange={set} className={inputClass} required /></Field>
          <Field label="Last name"><input name="last_name" value={form.last_name} onChange={set} className={inputClass} required /></Field>
        </div>
        <Field label="Email"><input name="email" type="email" value={form.email} onChange={set} className={inputClass} autoComplete="email" required /></Field>
        <Field label="Phone (optional)"><input name="phone" value={form.phone} onChange={set} className={inputClass} /></Field>
        <Field label="Password (at least 8 characters)"><input name="password" type="password" value={form.password} onChange={set} className={inputClass} autoComplete="new-password" minLength={8} required /></Field>
        <button type="submit" disabled={loading} className={`${btnPrimary} w-full`}>
          {loading ? 'Creating...' : 'Create account'}
        </button>
      </form>
      <p className="mt-4 text-center text-sm">
        Already have an account? <Link to="/login" className="underline">Log in</Link>
      </p>
    </div>
  );
}

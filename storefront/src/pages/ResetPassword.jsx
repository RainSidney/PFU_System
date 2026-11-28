import { useState } from 'react';
import { Link, useParams } from 'react-router';
import api from '../api/client';
import { ErrorMessage, Notice, Field, inputClass, btnPrimary } from '../components/ui';
import { getErrorMessage } from '../utils/format';

export default function ResetPassword() {
  const { token } = useParams();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (password !== confirm) return setError('Passwords do not match');

    setLoading(true);
    try {
      const res = await api.post('/customer/auth/reset-password', { token, password });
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
        <Link to="/login" className={btnPrimary}>Log in</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-sm px-4 py-12">
      <h1 className="mb-6 text-2xl font-bold">Choose a new password</h1>
      <form onSubmit={submit} className="rounded border bg-white p-6">
        <ErrorMessage>{error}</ErrorMessage>
        <Field label="New password (at least 8 characters)">
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} minLength={8} autoComplete="new-password" required />
        </Field>
        <Field label="Confirm new password">
          <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} autoComplete="new-password" required />
        </Field>
        <button type="submit" disabled={loading} className={`${btnPrimary} w-full`}>
          {loading ? 'Saving...' : 'Save password'}
        </button>
      </form>
    </div>
  );
}

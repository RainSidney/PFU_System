import { useState } from 'react';
import { Link } from 'react-router';
import api from '../api/client';
import { ErrorMessage, Notice, Field, inputClass, btnPrimary } from '../components/ui';
import { getErrorMessage } from '../utils/format';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/customer/auth/forgot-password', { email });
      setMessage(res.data.message);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-sm px-4 py-12">
      <h1 className="mb-6 text-2xl font-bold">Forgot your password?</h1>
      <form onSubmit={submit} className="rounded border bg-white p-6">
        <ErrorMessage>{error}</ErrorMessage>
        <Notice>{message}</Notice>
        <Field label="Email">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} required />
        </Field>
        <button type="submit" disabled={loading} className={`${btnPrimary} w-full`}>
          {loading ? 'Sending...' : 'Send reset link'}
        </button>
      </form>
      <p className="mt-4 text-center text-sm"><Link to="/login" className="underline">Back to log in</Link></p>
    </div>
  );
}

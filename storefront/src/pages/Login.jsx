import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { ErrorMessage, Field, inputClass, btnPrimary } from '../components/ui';
import { getErrorMessage } from '../utils/format';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-sm px-4 py-12">
      <h1 className="mb-6 text-2xl font-bold">Log in</h1>
      <form onSubmit={submit} className="rounded border bg-white p-6">
        <ErrorMessage>{error}</ErrorMessage>
        <Field label="Email">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} autoComplete="email" required />
        </Field>
        <Field label="Password">
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} autoComplete="current-password" required />
        </Field>
        <button type="submit" disabled={loading} className={`${btnPrimary} w-full`}>
          {loading ? 'Logging in...' : 'Log in'}
        </button>
        <p className="mt-4 text-center text-sm">
          <Link to="/forgot-password" className="underline">Forgot your password?</Link>
        </p>
      </form>
      <p className="mt-4 text-center text-sm">
        New here? <Link to="/register" className="underline">Create an account</Link>
      </p>
    </div>
  );
}

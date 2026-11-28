import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Spinner, ErrorMessage, Notice, btnPrimary } from '../components/ui';
import { getErrorMessage } from '../utils/format';

export default function VerifyEmail() {
  const { token } = useParams();
  const { customer, reload } = useAuth();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const ran = useRef(false);

  useEffect(() => {
    // StrictMode runs effects twice in development; the link is single-use, so only call once
    if (ran.current) return;
    ran.current = true;

    api
      .post('/customer/auth/verify-email', { token })
      .then((res) => {
        setMessage(res.data.message);
        if (customer) reload().catch(() => {});
      })
      .catch((err) => setError(getErrorMessage(err)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <div className="mx-auto max-w-sm px-4 py-12 text-center">
      {!message && !error && <Spinner label="Verifying your email..." />}
      <Notice>{message}</Notice>
      <ErrorMessage>{error}</ErrorMessage>
      {(message || error) && (
        <Link to={customer ? '/shop' : '/login'} className={btnPrimary}>
          {customer ? 'Continue shopping' : 'Log in'}
        </Link>
      )}
    </div>
  );
}

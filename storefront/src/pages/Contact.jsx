import { useState } from 'react';
import api from '../api/client';
import { ErrorMessage, Notice, Field, inputClass, btnPrimary } from '../components/ui';
import { getErrorMessage } from '../utils/format';

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/store/contact', form);
      setMessage(res.data.message);
      setForm({ name: '', email: '', message: '' });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <h1 className="mb-2 text-2xl font-bold">Contact us</h1>
      <p className="mb-6 text-neutral-600">Questions about an order or a product? Send us a message.</p>
      <form onSubmit={submit} className="rounded border bg-white p-6">
        <ErrorMessage>{error}</ErrorMessage>
        <Notice>{message}</Notice>
        <Field label="Name"><input name="name" value={form.name} onChange={set} className={inputClass} required /></Field>
        <Field label="Email"><input name="email" type="email" value={form.email} onChange={set} className={inputClass} required /></Field>
        <Field label="Message"><textarea name="message" value={form.message} onChange={set} rows="5" maxLength={2000} className={inputClass} required /></Field>
        <button type="submit" disabled={loading} className={btnPrimary}>{loading ? 'Sending...' : 'Send message'}</button>
      </form>
    </div>
  );
}

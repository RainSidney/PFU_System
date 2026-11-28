import { useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ErrorMessage, Notice, Field, inputClass, btnPrimary, btnSecondary } from '../components/ui';
import { getErrorMessage } from '../utils/format';

export default function Profile() {
  const { customer, setCustomer } = useAuth();

  const [form, setForm] = useState({
    first_name: customer.first_name,
    last_name: customer.last_name,
    phone: customer.phone || '',
  });
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });

  const [pw, setPw] = useState({ current_password: '', new_password: '', confirm: '' });
  const [pwMsg, setPwMsg] = useState({ type: '', text: '' });
  const [verifyMsg, setVerifyMsg] = useState('');

  const saveProfile = async (e) => {
    e.preventDefault();
    setProfileMsg({ type: '', text: '' });
    try {
      const res = await api.put('/customer/profile', { ...form, phone: form.phone || undefined });
      setCustomer(res.data.customer);
      setProfileMsg({ type: 'ok', text: 'Profile saved' });
    } catch (err) {
      setProfileMsg({ type: 'error', text: getErrorMessage(err) });
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setPwMsg({ type: '', text: '' });
    if (pw.new_password !== pw.confirm) {
      return setPwMsg({ type: 'error', text: 'New passwords do not match' });
    }
    try {
      await api.put('/customer/password', {
        current_password: pw.current_password,
        new_password: pw.new_password,
      });
      setPw({ current_password: '', new_password: '', confirm: '' });
      setPwMsg({ type: 'ok', text: 'Password changed. Other devices were signed out.' });
    } catch (err) {
      setPwMsg({ type: 'error', text: getErrorMessage(err) });
    }
  };

  const resend = async () => {
    try {
      const res = await api.post('/customer/auth/resend-verification');
      setVerifyMsg(res.data.message);
    } catch (err) {
      setVerifyMsg(getErrorMessage(err));
    }
  };

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <form onSubmit={saveProfile} className="rounded border bg-white p-6">
        <h2 className="mb-4 font-semibold">Profile</h2>
        {profileMsg.type === 'ok' && <Notice>{profileMsg.text}</Notice>}
        {profileMsg.type === 'error' && <ErrorMessage>{profileMsg.text}</ErrorMessage>}

        <div className="grid grid-cols-2 gap-3">
          <Field label="First name"><input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} className={inputClass} required /></Field>
          <Field label="Last name"><input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} className={inputClass} required /></Field>
        </div>
        <Field label="Phone"><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputClass} /></Field>

        <p className="mb-1 text-sm text-neutral-500">Email</p>
        <p className="mb-1">{customer.email}</p>
        {customer.email_verified ? (
          <p className="mb-4 text-sm text-green-700">Verified</p>
        ) : (
          <div className="mb-4 text-sm">
            <p className="text-yellow-700">Not verified yet.</p>
            <button type="button" onClick={resend} className="underline">Resend verification email</button>
            {verifyMsg && <p className="mt-1 text-neutral-600">{verifyMsg}</p>}
          </div>
        )}

        <button type="submit" className={btnPrimary}>Save profile</button>
      </form>

      <form onSubmit={savePassword} className="h-fit rounded border bg-white p-6">
        <h2 className="mb-4 font-semibold">Change password</h2>
        {pwMsg.type === 'ok' && <Notice>{pwMsg.text}</Notice>}
        {pwMsg.type === 'error' && <ErrorMessage>{pwMsg.text}</ErrorMessage>}

        <Field label="Current password"><input type="password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} className={inputClass} autoComplete="current-password" required /></Field>
        <Field label="New password (at least 8 characters)"><input type="password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} className={inputClass} minLength={8} autoComplete="new-password" required /></Field>
        <Field label="Confirm new password"><input type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} className={inputClass} autoComplete="new-password" required /></Field>
        <button type="submit" className={btnSecondary}>Change password</button>
      </form>
    </div>
  );
}

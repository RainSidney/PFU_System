import { useEffect, useState } from 'react';
import api from '../api/axios';
import { formatDateTime, getErrorMessage } from '../utils/format';

const inputClass = 'w-full rounded border p-2';

function Notice({ notice }) {
  if (!notice) return null;
  const style =
    notice.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700';
  return <p className={`mb-4 rounded p-2 text-sm ${style}`}>{notice.text}</p>;
}

export default function Settings() {
  const [profile, setProfile] = useState(null);
  const [names, setNames] = useState({ first_name: '', last_name: '' });
  const [profileNotice, setProfileNotice] = useState(null);

  const [pw, setPw] = useState({ current_password: '', new_password: '', confirm: '' });
  const [pwNotice, setPwNotice] = useState(null);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/settings/profile');
        setProfile(res.data);
        setNames({ first_name: res.data.first_name, last_name: res.data.last_name });
      } catch (err) {
        setLoadError(getErrorMessage(err, 'Failed to load profile'));
      }
    };
    load();
  }, []);

  const saveProfile = async (e) => {
    e.preventDefault();
    setProfileNotice(null);

    try {
      const res = await api.put('/settings/profile', names);

      // Keep the stored user in sync (the sidebar reads it on refresh)
      const stored = JSON.parse(localStorage.getItem('user') || '{}');
      localStorage.setItem(
        'user',
        JSON.stringify({
          ...stored,
          firstName: res.data.first_name,
          lastName: res.data.last_name,
        })
      );

      setProfileNotice({ type: 'success', text: 'Profile updated. Refresh to see it in the sidebar.' });
    } catch (err) {
      setProfileNotice({ type: 'error', text: getErrorMessage(err) });
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setPwNotice(null);

    if (pw.new_password !== pw.confirm) {
      setPwNotice({ type: 'error', text: 'New passwords do not match' });
      return;
    }

    try {
      await api.put('/settings/password', {
        current_password: pw.current_password,
        new_password: pw.new_password,
      });
      setPw({ current_password: '', new_password: '', confirm: '' });
      setPwNotice({ type: 'success', text: 'Password changed' });
    } catch (err) {
      setPwNotice({ type: 'error', text: getErrorMessage(err) });
    }
  };

  if (loadError) return <p className="p-6 text-red-600">{loadError}</p>;
  if (!profile) return <p className="p-6">Loading settings...</p>;

  return (
    <div className="p-6">
      <h1 className="mb-6 text-2xl font-bold">Settings</h1>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={saveProfile} className="rounded-lg bg-white p-6 shadow">
          <h2 className="mb-4 font-semibold">Profile</h2>
          <Notice notice={profileNotice} />

          <div className="mb-3 grid grid-cols-2 gap-3">
            <input
              value={names.first_name}
              onChange={(e) => setNames({ ...names, first_name: e.target.value })}
              placeholder="First name"
              className={`${inputClass} border-black/30`}
            />
            <input
              value={names.last_name}
              onChange={(e) => setNames({ ...names, last_name: e.target.value })}
              placeholder="Last name"
              className={`${inputClass} border-black/30`}
            />
          </div>

          <p className="mb-1 text-sm text-gray-500">Email</p>
          <p className="mb-3">{profile.email}</p>

          <p className="mb-1 text-sm text-gray-500">Role</p>
          <p className="mb-3 capitalize">{profile.role}</p>

          <p className="mb-1 text-sm text-gray-500">Last login</p>
          <p className="mb-4">{formatDateTime(profile.last_login_at)}</p>

          <button type="submit" className="rounded bg-[#586FFB] px-4 py-2 text-white">
            Save profile
          </button>
        </form>

        <form onSubmit={savePassword} className="rounded-lg bg-white p-6 shadow">
          <h2 className="mb-4 font-semibold">Change password</h2>
          <Notice notice={pwNotice} />

          <input
            type="password"
            value={pw.current_password}
            onChange={(e) => setPw({ ...pw, current_password: e.target.value })}
            placeholder="Current password"
            className={`${inputClass} mb-3 border-black/30`}
          />
          <input
            type="password"
            value={pw.new_password}
            onChange={(e) => setPw({ ...pw, new_password: e.target.value })}
            placeholder="New password (min 8 characters)"
            className={`${inputClass} mb-3 border-black/30`}
          />
          <input
            type="password"
            value={pw.confirm}
            onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
            placeholder="Confirm new password"
            className={`${inputClass} mb-4 border-black/30`}
          />

          <button type="submit" className="rounded bg-[#586FFB] px-4 py-2 text-white">
            Change password
          </button>
        </form>
      </div>
    </div>
  );
}

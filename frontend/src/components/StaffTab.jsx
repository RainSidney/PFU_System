import { useEffect, useState } from 'react';
import api from '../api/axios';
import { formatDateTime, getErrorMessage } from '../utils/format';
import { FilterBar, SearchField, SelectField } from './filters';

const inputClass = 'w-full rounded border p-2';
const defaults = { search: '', role: 'all', status: 'all', sort: 'newest' };

function StaffModal({ staff, onClose, onSaved }) {
  const editing = Boolean(staff);

  const [form, setForm] = useState({
    first_name: staff?.first_name || '',
    last_name: staff?.last_name || '',
    email: staff?.email || '',
    password: '',
    role: staff?.role || 'staff',
    is_active: staff ? Boolean(staff.is_active) : true,
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);

    try {
      if (editing) {
        await api.put(`/staff/${staff.id}`, {
          first_name: form.first_name,
          last_name: form.last_name,
          role: form.role,
          is_active: form.is_active,
        });
      } else {
        await api.post('/staff', {
          first_name: form.first_name,
          last_name: form.last_name,
          email: form.email,
          password: form.password,
          role: form.role,
        });
      }
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form
        onSubmit={handleSubmit}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-lg bg-white p-6"
      >
        <h2 className="mb-4 text-xl font-bold">{editing ? 'Edit Staff' : 'Add Staff'}</h2>

        {error && <p className="mb-4 rounded bg-red-100 p-2 text-sm text-red-700">{error}</p>}

        <div className="mb-3 grid grid-cols-2 gap-3">
          <input name="first_name" value={form.first_name} onChange={handleChange} placeholder="First name" className={`${inputClass} border-black/30`} />
          <input name="last_name" value={form.last_name} onChange={handleChange} placeholder="Last name" className={`${inputClass} border-black/30`} />
        </div>

        <input
          name="email"
          type="email"
          value={form.email}
          onChange={handleChange}
          placeholder="Email"
          disabled={editing}
          className={`${inputClass} mb-3 disabled:bg-gray-100 border-black/30`}
        />

        {!editing && (
          <input
            name="password"
            type="password"
            value={form.password}
            onChange={handleChange}
            placeholder="Password (min 8 characters)"
            className={`${inputClass} mb-3 border-black/30`}
          />
        )}

        <label className="mb-1 block text-sm text-gray-600">Role</label>
        <select name="role" value={form.role} onChange={handleChange} className={`${inputClass} mb-3 border-black/30`}>
          <option value="staff">Staff</option>
          <option value="admin">Admin</option>
        </select>

        {editing && (
          <label className="mb-3 flex items-center gap-2 text-sm">
            <input type="checkbox" name="is_active" checked={form.is_active} onChange={handleChange} />
            Account is active
          </label>
        )}

        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded border border-black/30 px-4 py-2">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="rounded bg-[#586FFB] px-4 py-2 text-white disabled:opacity-50">
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function StaffTab() {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null); // null = closed, 'new' = create, object = edit
  const [filters, setFilters] = useState(defaults);

  const me = JSON.parse(localStorage.getItem('user') || '{}');

  const loadStaff = async () => {
    try {
      const res = await api.get('/staff');
      setStaff(res.data);
      setError('');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load staff'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStaff();
  }, []);

  const resetPassword = async (s) => {
    const password = window.prompt(`New password for ${s.first_name} (min 8 characters):`);
    if (!password) return;

    try {
      await api.patch(`/staff/${s.id}/password`, { password });
      alert('Password updated');
    } catch (err) {
      alert(getErrorMessage(err));
    }
  };

  if (loading) return <p>Loading staff...</p>;
  if (error) return <p className="text-red-600">{error}</p>;

  const term = filters.search.trim().toLowerCase();
  const sorters = {
    newest: (a, b) => new Date(b.created_at) - new Date(a.created_at),
    name: (a, b) => `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`),
    last_login: (a, b) => new Date(b.last_login_at || 0) - new Date(a.last_login_at || 0),
  };

  const filtered = staff
    .filter((s) => {
      if (term && !`${s.first_name} ${s.last_name} ${s.email}`.toLowerCase().includes(term)) return false;
      if (filters.role !== 'all' && s.role !== filters.role) return false;
      if (filters.status === 'active' && !s.is_active) return false;
      if (filters.status === 'inactive' && s.is_active) return false;
      return true;
    })
    .sort(sorters[filters.sort] || sorters.newest);

  const set = (key) => (value) => setFilters({ ...filters, [key]: value });
  const active = JSON.stringify(filters) !== JSON.stringify(defaults);

  return (
    <div>
      <FilterBar active={active} onClear={() => setFilters(defaults)}>
        <SearchField value={filters.search} onChange={set('search')} placeholder="Name or email" />
        <SelectField
          label="Role"
          value={filters.role}
          onChange={set('role')}
          options={[
            { value: 'all', label: 'All roles' },
            { value: 'admin', label: 'Admin' },
            { value: 'staff', label: 'Staff' },
          ]}
        />
        <SelectField
          label="Status"
          value={filters.status}
          onChange={set('status')}
          options={[
            { value: 'all', label: 'All' },
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
          ]}
        />
        <SelectField
          label="Sort by"
          value={filters.sort}
          onChange={set('sort')}
          options={[
            { value: 'newest', label: 'Newest' },
            { value: 'name', label: 'Name A to Z' },
            { value: 'last_login', label: 'Last login' },
          ]}
        />
        <div className="ml-auto flex items-end">
          <button onClick={() => setModal('new')} className="rounded bg-[#586FFB] px-4 py-2 text-white">
            +Add Staff
          </button>
        </div>
      </FilterBar>

      <div className="overflow-x-auto rounded-lg bg-white shadow">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Email</th>
              <th className="p-3">Role</th>
              <th className="p-3">Status</th>
              <th className="p-3">Last login</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan="6" className="p-6 text-center text-gray-500">
                  No staff match your filters
                </td>
              </tr>
            )}
            {filtered.map((s) => (
              <tr key={s.id} className="border-t border-black/30">
                <td className="p-3 font-medium">
                  {s.first_name} {s.last_name}
                  {s.id === me.id && <span className="ml-2 text-xs text-gray-400">(you)</span>}
                </td>
                <td className="p-3">{s.email}</td>
                <td className="p-3 capitalize">{s.role}</td>
                <td className="p-3">
                  <span
                    className={`rounded-full px-2 py-1 text-xs ${
                      s.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    {s.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="p-3">{formatDateTime(s.last_login_at)}</td>
                <td className="p-3">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setModal(s)}
                      title="Edit staff"
                      aria-label="Edit staff"
                      className="rounded border border-gray-200 p-1.5 text-[#586FFB] transition-colors hover:bg-[#586FFB]/10"
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                        />
                      </svg>
                    </button>

                    <button
                      type="button"
                      onClick={() => resetPassword(s)}
                      title="Reset password"
                      aria-label="Reset password"
                      className="rounded border border-gray-200 p-1.5 text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"
                        />
                      </svg>
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <StaffModal
          staff={modal === 'new' ? null : modal}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            loadStaff();
          }}
        />
      )}
    </div>
  );
}

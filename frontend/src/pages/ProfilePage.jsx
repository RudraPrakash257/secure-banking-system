import { useState } from 'react'
import { User, Mail, Calendar, Shield, Save, KeyRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { usersAPI } from '../api/client'
import { formatDate, getInitials, getErrorMessage } from '../utils/format'
import toast from 'react-hot-toast'

export default function ProfilePage() {
  const { user, updateUser } = useAuth()

  const [form,    setForm]    = useState({ firstName: user?.first_name || '', lastName: user?.last_name || '' })
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState(false)

  const handle = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }))

  const save = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await usersAPI.update({ firstName: form.firstName, lastName: form.lastName })
      updateUser(res.data.data.user)
      toast.success('Profile updated successfully!')
      setEditing(false)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="animate-fadeUp" style={{ maxWidth: 680 }}>
      <div className="page-header">
        <h1 className="page-title">Profile</h1>
        <p className="page-subtitle">Manage your personal information</p>
      </div>

      {/* Avatar hero */}
      <div className="card mb-6" style={{ background: 'linear-gradient(135deg, var(--bg-elevated), var(--bg-surface))', border: '1px solid var(--border)' }}>
        <div className="flex items-center gap-6">
          <div style={{
            width: 80, height: 80, borderRadius: '50%',
            background: 'linear-gradient(135deg, var(--accent), #8b5cf6)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '2rem', fontWeight: 700, color: '#fff',
            boxShadow: '0 4px 20px var(--accent-glow)',
          }}>
            {getInitials(user)}
          </div>
          <div>
            <h2 style={{ fontSize: '1.4rem', fontWeight: 700, letterSpacing: '-0.02em' }}>
              {user?.first_name} {user?.last_name}
            </h2>
            <p className="text-secondary text-sm mt-1">{user?.email}</p>
            <div className="flex gap-2 mt-2">
              <span className={`badge ${user?.role === 'admin' ? 'badge-amber' : 'badge-blue'}`}>
                <Shield size={11} /> {user?.role}
              </span>
              <span className={`badge ${user?.is_active ? 'badge-green' : 'badge-red'}`}>
                {user?.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Info cards */}
      <div className="grid-2 mb-6">
        <div className="stat-card">
          <div className="stat-icon blue"><Mail size={18} /></div>
          <div>
            <p className="stat-label">Email</p>
            <p className="font-semibold text-sm" style={{ marginTop: 4, wordBreak: 'break-all' }}>{user?.email}</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon green"><Calendar size={18} /></div>
          <div>
            <p className="stat-label">Member Since</p>
            <p className="font-semibold text-sm" style={{ marginTop: 4 }}>{formatDate(user?.created_at, { hour: undefined, minute: undefined })}</p>
          </div>
        </div>
      </div>

      {/* Edit form */}
      <div className="card">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-2">
            <User size={18} color="var(--accent-light)" />
            <span className="font-semibold">Personal Information</span>
          </div>
          {!editing && (
            <button className="btn btn-secondary btn-sm" onClick={() => setEditing(true)}>Edit</button>
          )}
        </div>

        {editing ? (
          <form onSubmit={save}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="prof-firstName">First name</label>
                <input id="prof-firstName" type="text" name="firstName" value={form.firstName}
                  onChange={handle} className="form-input" placeholder="First name" required />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="prof-lastName">Last name</label>
                <input id="prof-lastName" type="text" name="lastName" value={form.lastName}
                  onChange={handle} className="form-input" placeholder="Last name" required />
              </div>
            </div>
            <div className="flex gap-3">
              <button id="profile-save" type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? <span className="spinner" /> : <><Save size={15} /> Save Changes</>}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => {
                setEditing(false)
                setForm({ firstName: user?.first_name || '', lastName: user?.last_name || '' })
              }}>Cancel</button>
            </div>
          </form>
        ) : (
          <div className="grid-2">
            <div>
              <p className="text-xs text-muted mb-1">First name</p>
              <p className="font-semibold">{user?.first_name}</p>
            </div>
            <div>
              <p className="text-xs text-muted mb-1">Last name</p>
              <p className="font-semibold">{user?.last_name}</p>
            </div>
          </div>
        )}
      </div>

      {/* Security card */}
      <div className="card mt-6">
        <div className="flex items-center gap-2 mb-4">
          <KeyRound size={18} color="var(--warning)" />
          <span className="font-semibold">Security</span>
        </div>
        <p className="text-secondary text-sm mb-4">
          Your account uses industry-standard bcrypt password hashing with 12 rounds
          and JWT tokens with 15-minute expiry for maximum security.
        </p>
        <div className="flex gap-2">
          <span className="badge badge-green">✓ bcrypt (12 rounds)</span>
          <span className="badge badge-blue">✓ JWT Auth</span>
          <span className="badge badge-amber">✓ Rate Limited</span>
        </div>
      </div>
    </div>
  )
}

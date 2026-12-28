import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Mail, Lock, User, Landmark, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { authAPI } from '../api/client'
import { getErrorMessage } from '../utils/format'
import toast from 'react-hot-toast'

export default function RegisterPage() {
  const { login } = useAuth()
  const navigate   = useNavigate()

  const [form,    setForm]    = useState({ email: '', password: '', firstName: '', lastName: '' })
  const [errors,  setErrors]  = useState({})
  const [error,   setError]   = useState('')
  const [loading, setLoading] = useState(false)
  const [showPw,  setShowPw]  = useState(false)

  const handle = (e) => {
    setForm(f => ({ ...f, [e.target.name]: e.target.value }))
    setErrors(er => ({ ...er, [e.target.name]: '' }))
  }

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setErrors({})
    setLoading(true)
    try {
      const res = await authAPI.register(form)
      const { user, token } = res.data.data
      login(user, token)
      toast.success('Account created! Welcome to SecureBank.')
      navigate('/dashboard')
    } catch (err) {
      const data = err?.response?.data
      if (data?.details) {
        const map = {}
        data.details.forEach(d => { map[d.field] = d.message })
        setErrors(map)
      } else {
        setError(getErrorMessage(err))
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-layout">
      <div className="auth-card">
        <div className="auth-logo">
          <div className="auth-logo-icon"><Landmark size={20} color="#fff" /></div>
          <span className="auth-logo-text">SecureBank</span>
        </div>

        <h1 className="auth-title">Create your account</h1>
        <p className="auth-subtitle">Student demo, not a real bank. Use a made-up email and a password you use nowhere else.</p>

        {error && <div className="alert alert-error"><span>⚠</span> {error}</div>}

        <form onSubmit={submit} noValidate>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="reg-firstName">First name</label>
              <div className="input-wrapper">
                <User size={16} className="input-icon" />
                <input id="reg-firstName" type="text" name="firstName" value={form.firstName}
                  onChange={handle} className={`form-input${errors.firstName ? ' error' : ''}`}
                  placeholder="John" autoComplete="given-name" />
              </div>
              {errors.firstName && <p className="form-error">⚠ {errors.firstName}</p>}
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="reg-lastName">Last name</label>
              <div className="input-wrapper">
                <User size={16} className="input-icon" />
                <input id="reg-lastName" type="text" name="lastName" value={form.lastName}
                  onChange={handle} className={`form-input${errors.lastName ? ' error' : ''}`}
                  placeholder="Doe" autoComplete="family-name" />
              </div>
              {errors.lastName && <p className="form-error">⚠ {errors.lastName}</p>}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="reg-email">Email address</label>
            <div className="input-wrapper">
              <Mail size={16} className="input-icon" />
              <input id="reg-email" type="email" name="email" value={form.email}
                onChange={handle} className={`form-input${errors.email ? ' error' : ''}`}
                placeholder="you@example.com" autoComplete="email" />
            </div>
            {errors.email && <p className="form-error">⚠ {errors.email}</p>}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="reg-password">Password</label>
            <div className="input-wrapper">
              <Lock size={16} className="input-icon" />
              <input id="reg-password" type={showPw ? 'text' : 'password'} name="password"
                value={form.password} onChange={handle}
                className={`form-input${errors.password ? ' error' : ''}`}
                placeholder="Min 8 chars, 1 uppercase, 1 number"
                style={{ paddingRight: 44 }} autoComplete="new-password" />
              <button type="button" onClick={() => setShowPw(s => !s)}
                style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                aria-label={showPw ? 'Hide' : 'Show'}>
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {errors.password
              ? <p className="form-error">⚠ {errors.password}</p>
              : <p className="form-hint">Min 8 characters, 1 uppercase letter, 1 number</p>}
          </div>

          <button id="register-submit" type="submit"
            className="btn btn-primary btn-full btn-lg" disabled={loading} style={{ marginTop: 8 }}>
            {loading ? <span className="spinner" /> : 'Create Account'}
          </button>
        </form>

        <div className="divider-text" style={{ marginTop: 24 }}>Already have an account?</div>
        <Link to="/login" className="btn btn-secondary btn-full" style={{ textAlign: 'center' }}>
          Sign in
        </Link>
      </div>
    </div>
  )
}

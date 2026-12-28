import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, ArrowLeftRight, History,
  User, ShieldCheck, LogOut, Landmark, X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { getInitials } from '../utils/format'
import toast from 'react-hot-toast'

export default function Sidebar({ open, onClose }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    toast.success('Signed out.')
    navigate('/login')
  }

  const linkClass = ({ isActive }) =>
    `nav-link${isActive ? ' active' : ''}`

  return (
    <aside className={`sidebar${open ? ' open' : ''}`}>
      {/* Logo */}
      <div className="sidebar-logo">
        <Link to="/" className="brand"><span className="brand-mark"><Landmark size={18} /></span> SecureBank</Link>
        <button className="btn-icon sidebar-close" aria-label="Close menu" onClick={onClose}><X size={20} /></button>
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav" onClick={e => { if (e.target.closest('a')) onClose() }}>
        <p className="nav-section-label">Main</p>
        <NavLink to="/dashboard"     className={linkClass}>
          <LayoutDashboard size={17} /> Dashboard
        </NavLink>
        <NavLink to="/transfer"      className={linkClass}>
          <ArrowLeftRight size={17} /> Transfer
        </NavLink>
        <NavLink to="/transactions"  className={linkClass}>
          <History size={17} /> Transactions
        </NavLink>

        <p className="nav-section-label">Account</p>
        <NavLink to="/profile"       className={linkClass}>
          <User size={17} /> Profile
        </NavLink>

        {user?.role === 'admin' && (
          <>
            <p className="nav-section-label">Administration</p>
            <NavLink to="/admin"     className={linkClass}>
              <ShieldCheck size={17} /> Admin
            </NavLink>
          </>
        )}
      </nav>

      {/* Footer: user + logout */}
      <div className="sidebar-footer">
        <div className="sidebar-user">
          <div className="sidebar-avatar">{getInitials(user)}</div>
          <div className="sidebar-user-info">
            <div className="sidebar-user-name truncate">
              {user?.first_name} {user?.last_name}
            </div>
            <div className="sidebar-user-role">{user?.role}</div>
          </div>
        </div>
        <button className="nav-link" onClick={handleLogout}>
          <LogOut size={17} /> Sign out
        </button>
      </div>
    </aside>
  )
}

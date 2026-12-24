import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, ArrowLeftRight, History,
  User, ShieldCheck, LogOut, Landmark,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { getInitials } from '../utils/format'
import toast from 'react-hot-toast'

export default function Sidebar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    toast.success('Logged out successfully.')
    navigate('/login')
  }

  const linkClass = ({ isActive }) =>
    `nav-link${isActive ? ' active' : ''}`

  return (
    <aside className="sidebar">
      {/* Logo */}
      <div className="sidebar-logo">
        <div className="sidebar-logo-icon">
          <Landmark size={18} color="#fff" />
        </div>
        <span className="sidebar-logo-text">SecureBank</span>
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav">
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
              <ShieldCheck size={17} /> Admin Dashboard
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
        <button className="nav-link" onClick={handleLogout} style={{ color: 'var(--danger)', marginTop: 4 }}>
          <LogOut size={17} /> Logout
        </button>
      </div>
    </aside>
  )
}

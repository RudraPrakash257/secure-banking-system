import { useState, useEffect, useCallback } from 'react'
import {
  Users, CreditCard, ArrowLeftRight, TrendingUp,
  TrendingDown, ToggleLeft, ToggleRight, ChevronLeft,
  ChevronRight, BarChart3, ShieldCheck, Search,
} from 'lucide-react'
import { adminAPI } from '../api/client'
import { formatCurrency, formatDate, getErrorMessage } from '../utils/format'
import toast from 'react-hot-toast'

const TABS = ['overview', 'users', 'transactions']

export default function AdminPage() {
  const [tab,    setTab]    = useState('overview')
  const [stats,  setStats]  = useState(null)
  const [users,  setUsers]  = useState([])
  const [txns,   setTxns]   = useState([])
  const [total,  setTotal]  = useState(0)
  const [pages,  setPages]  = useState(1)
  const [page,   setPage]   = useState(1)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [txnType, setTxnType] = useState('')
  const [toggling, setToggling] = useState(null)

  // ── Load stats (overview tab) ──────────────────────────
  useEffect(() => {
    adminAPI.stats()
      .then(r => setStats(r.data.data))
      .catch(() => toast.error('Failed to load stats.'))
  }, [])

  // ── Load users ────────────────────────────────────────
  const loadUsers = useCallback(async () => {
    setLoading(true)
    try {
      const res = await adminAPI.users({ page, limit: 15 })
      setUsers(res.data.data.users)
      setTotal(res.data.data.total)
      setPages(res.data.data.pages)
    } catch { toast.error('Failed to load users.') }
    finally { setLoading(false) }
  }, [page])

  // ── Load transactions ─────────────────────────────────
  const loadTxns = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page, limit: 15 }
      if (txnType) params.type = txnType
      const res = await adminAPI.transactions(params)
      setTxns(res.data.data.transactions)
      setTotal(res.data.data.total)
      setPages(res.data.data.pages)
    } catch { toast.error('Failed to load transactions.') }
    finally { setLoading(false) }
  }, [page, txnType])

  useEffect(() => {
    if (tab === 'users')        loadUsers()
    if (tab === 'transactions') loadTxns()
    if (tab === 'overview')     setLoading(false)
  }, [tab, loadUsers, loadTxns])

  // ── Toggle user active status ─────────────────────────
  const toggleStatus = async (user) => {
    setToggling(user.id)
    try {
      await adminAPI.toggleStatus(user.id, !user.is_active)
      toast.success(`${user.first_name} ${!user.is_active ? 'enabled' : 'disabled'}.`)
      loadUsers()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setToggling(null)
    }
  }

  const switchTab = (t) => { setTab(t); setPage(1); setSearch(''); setTxnType('') }

  // ── Filtered users (client-side search) ──────────────
  const filteredUsers = users.filter(u =>
    !search || `${u.first_name} ${u.last_name} ${u.email}`.toLowerCase().includes(search.toLowerCase())
  )

  // ── Stat helper ───────────────────────────────────────
  const S = (label, value, icon, cls) => (
    <div className="stat-card">
      <div className={`stat-icon ${cls}`}>{icon}</div>
      <div>
        <p className="stat-label">{label}</p>
        <p className="stat-value">{value ?? '—'}</p>
      </div>
    </div>
  )

  return (
    <div className="animate-fadeUp">
      <div className="page-header flex justify-between items-center">
        <div>
          <h1 className="page-title">Admin Dashboard</h1>
          <p className="page-subtitle">System overview and user management</p>
        </div>
        <div className="flex items-center gap-2">
          <ShieldCheck size={18} color="var(--warning)" />
          <span className="badge badge-amber">Admin Access</span>
        </div>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-2 mb-6" style={{ borderBottom: '1px solid var(--border)', paddingBottom: 0 }}>
        {TABS.map(t => (
          <button key={t} onClick={() => switchTab(t)}
            style={{
              padding: '10px 18px', background: 'none', border: 'none',
              color: tab === t ? 'var(--accent-light)' : 'var(--text-secondary)',
              fontWeight: tab === t ? 600 : 500,
              fontSize: '0.875rem',
              borderBottom: tab === t ? '2px solid var(--accent)' : '2px solid transparent',
              cursor: 'pointer', textTransform: 'capitalize', marginBottom: -1,
              transition: 'all 0.15s ease',
            }}>
            {t === 'overview' && <BarChart3 size={14} style={{ display: 'inline', marginRight: 6 }} />}
            {t === 'users'    && <Users      size={14} style={{ display: 'inline', marginRight: 6 }} />}
            {t === 'transactions' && <ArrowLeftRight size={14} style={{ display: 'inline', marginRight: 6 }} />}
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* ── OVERVIEW ───────────────────────────────────── */}
      {tab === 'overview' && stats && (
        <div className="animate-fadeUp">
          <div className="stat-grid mb-6">
            {S('Total Users',       stats.users?.total,              <Users      size={20} />, 'blue')}
            {S('Active Accounts',   stats.accounts?.active,          <CreditCard size={20} />, 'green')}
            {S('Total Transactions', stats.transactions?.total_transactions, <ArrowLeftRight size={20} />, 'amber')}
            {S('Transfer Volume',   formatCurrency(stats.transactions?.volume_transfers || 0), <BarChart3 size={20} />, 'red')}
          </div>

          <h2 className="font-semibold text-secondary mb-4" style={{ fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Transaction Breakdown
          </h2>
          <div className="stat-grid mb-6">
            {S('Deposits',    stats.transactions?.total_deposits,    <TrendingUp   size={20} />, 'green')}
            {S('Withdrawals', stats.transactions?.total_withdrawals, <TrendingDown size={20} />, 'red')}
            {S('Transfers',   stats.transactions?.total_transfers,   <ArrowLeftRight size={20} />, 'blue')}
          </div>

          <div className="grid-2 gap-6">
            <div className="card">
              <p className="stat-label mb-2">Deposit Volume</p>
              <p className="stat-value text-success">{formatCurrency(stats.transactions?.volume_deposits || 0)}</p>
            </div>
            <div className="card">
              <p className="stat-label mb-2">Withdrawal Volume</p>
              <p className="stat-value text-danger">{formatCurrency(stats.transactions?.volume_withdrawals || 0)}</p>
            </div>
          </div>
        </div>
      )}

      {/* ── USERS ──────────────────────────────────────── */}
      {tab === 'users' && (
        <div className="animate-fadeUp">
          <div className="flex justify-between items-center mb-4">
            <p className="text-secondary text-sm">{total} total users</p>
            <div className="input-wrapper" style={{ width: 260 }}>
              <Search size={14} className="input-icon" />
              <input value={search} onChange={e => setSearch(e.target.value)}
                className="filter-input" placeholder="Search users..."
                style={{ paddingLeft: 34, width: '100%' }} />
            </div>
          </div>

          {loading ? (
            <div className="page-loader"><div className="spinner dark" /></div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Joined</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'center' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map(u => (
                    <tr key={u.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <div style={{
                            width: 32, height: 32, borderRadius: '50%',
                            background: 'linear-gradient(135deg, var(--accent), #8b5cf6)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: '0.72rem', fontWeight: 700, color: '#fff', flexShrink: 0,
                          }}>
                            {u.first_name?.[0]}{u.last_name?.[0]}
                          </div>
                          <span className="font-medium">{u.first_name} {u.last_name}</span>
                        </div>
                      </td>
                      <td className="text-secondary text-sm">{u.email}</td>
                      <td>
                        <span className={`badge ${u.role === 'admin' ? 'badge-amber' : 'badge-blue'}`}>
                          {u.role}
                        </span>
                      </td>
                      <td className="text-muted text-xs">{formatDate(u.created_at, { hour: undefined, minute: undefined })}</td>
                      <td>
                        <span className={`badge ${u.is_active ? 'badge-green' : 'badge-red'}`}>
                          {u.is_active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          id={`toggle-user-${u.id}`}
                          onClick={() => toggleStatus(u)}
                          disabled={toggling === u.id}
                          className={`btn btn-sm ${u.is_active ? 'btn-danger' : 'btn-success'}`}
                          title={u.is_active ? 'Disable user' : 'Enable user'}
                        >
                          {toggling === u.id
                            ? <span className="spinner" style={{ width: 12, height: 12 }} />
                            : u.is_active
                              ? <><ToggleRight size={14} /> Disable</>
                              : <><ToggleLeft  size={14} /> Enable</>
                          }
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {pages > 1 && (
            <div className="pagination">
              <button className="page-btn" onClick={() => setPage(p => p - 1)} disabled={page === 1}>
                <ChevronLeft size={14} />
              </button>
              {Array.from({ length: Math.min(pages, 7) }, (_, i) => i + 1).map(p => (
                <button key={p} className={`page-btn ${p === page ? 'active' : ''}`} onClick={() => setPage(p)}>{p}</button>
              ))}
              <button className="page-btn" onClick={() => setPage(p => p + 1)} disabled={page === pages}>
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── TRANSACTIONS ───────────────────────────────── */}
      {tab === 'transactions' && (
        <div className="animate-fadeUp">
          <div className="flex justify-between items-center mb-4">
            <p className="text-secondary text-sm">{total} total transactions</p>
            <select value={txnType} onChange={e => { setTxnType(e.target.value); setPage(1) }}
              className="filter-input" style={{ appearance: 'none', width: 160 }}>
              <option value="">All Types</option>
              <option value="deposit">Deposit</option>
              <option value="withdrawal">Withdrawal</option>
              <option value="transfer">Transfer</option>
            </select>
          </div>

          {loading ? (
            <div className="page-loader"><div className="spinner dark" /></div>
          ) : txns.length === 0 ? (
            <div className="card empty-state">
              <ArrowLeftRight size={36} className="empty-state-icon" />
              <h3>No transactions found</h3>
              <p>Transactions will appear here once users start banking.</p>
            </div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Type</th>
                    <th>From</th>
                    <th>To</th>
                    <th>User (From)</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {txns.map(txn => (
                    <tr key={txn.id}>
                      <td className="mono text-xs text-muted">#{txn.id}</td>
                      <td>
                        <span className={`badge ${txn.type === 'deposit' ? 'badge-green' : txn.type === 'withdrawal' ? 'badge-red' : 'badge-blue'}`} style={{ textTransform: 'capitalize' }}>
                          {txn.type}
                        </span>
                      </td>
                      <td className="mono text-xs text-muted">{txn.from_account_number || '—'}</td>
                      <td className="mono text-xs text-muted">{txn.to_account_number   || '—'}</td>
                      <td className="text-secondary text-sm">{txn.from_user_email || txn.to_user_email || '—'}</td>
                      <td className="font-semibold">{formatCurrency(txn.amount)}</td>
                      <td>
                        <span className={`badge ${txn.status === 'completed' ? 'badge-green' : txn.status === 'failed' ? 'badge-red' : 'badge-amber'}`}>
                          {txn.status}
                        </span>
                      </td>
                      <td className="text-muted text-xs">{formatDate(txn.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {pages > 1 && (
            <div className="pagination">
              <button className="page-btn" onClick={() => setPage(p => p - 1)} disabled={page === 1}><ChevronLeft size={14} /></button>
              {Array.from({ length: Math.min(pages, 7) }, (_, i) => i + 1).map(p => (
                <button key={p} className={`page-btn ${p === page ? 'active' : ''}`} onClick={() => setPage(p)}>{p}</button>
              ))}
              <button className="page-btn" onClick={() => setPage(p => p + 1)} disabled={page === pages}><ChevronRight size={14} /></button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

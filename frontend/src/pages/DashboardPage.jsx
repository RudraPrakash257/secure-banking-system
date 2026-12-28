import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { TrendingUp, TrendingDown, ArrowLeftRight, Plus, CreditCard, Clock } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { accountsAPI, transactionsAPI } from '../api/client'
import { formatCurrency, formatDate, maskAccount } from '../utils/format'
import toast from 'react-hot-toast'

export default function DashboardPage() {
  const { user } = useAuth()
  const navigate  = useNavigate()

  const [accounts,  setAccounts]  = useState([])
  const [txns,      setTxns]      = useState([])
  const [selected,  setSelected]  = useState(null)
  const [loading,   setLoading]   = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const [accRes, txnRes] = await Promise.all([
          accountsAPI.list(),
          transactionsAPI.list({ limit: 5 }),
        ])
        const accs = accRes.data.data.accounts
        setAccounts(accs)
        if (accs.length > 0) setSelected(accs[0])
        setTxns(txnRes.data.data.transactions)
      } catch {
        toast.error('Failed to load dashboard data.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const totalBalance = accounts.reduce((sum, a) => sum + parseFloat(a.balance), 0)

  const handleCreateAccount = async () => {
    try {
      const res = await accountsAPI.create({ accountType: 'checking' })
      const acc = res.data.data.account
      setAccounts(prev => [...prev, acc])
      toast.success(`New account created: ${acc.account_number}`)
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Failed to create account.')
    }
  }

  if (loading) return <div className="page-loader"><div className="spinner dark" /></div>

  return (
    <div className="animate-fadeUp">
      <div className="page-header flex justify-between items-center">
        <div>
          <h1 className="page-title">Good morning, {user?.first_name} 👋</h1>
          <p className="page-subtitle">Here's your financial overview</p>
        </div>
        <button className="btn btn-primary" onClick={handleCreateAccount}>
          <Plus size={16} /> New Account
        </button>
      </div>

      {/* Total balance hero */}
      <div className="balance-card mb-6">
        <p className="balance-label">Total Portfolio Balance</p>
        <p className="balance-amount">{formatCurrency(totalBalance)}</p>
        <p className="balance-account">{accounts.length} account{accounts.length !== 1 ? 's' : ''} · SecureBank</p>
      </div>

      {/* Account cards */}
      {accounts.length > 0 && (
        <div className="mb-6">
          <h2 className="font-semibold text-secondary mb-4" style={{ fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Your Accounts</h2>
          <div className="grid-auto">
            {accounts.map(acc => (
              <div
                key={acc.id}
                className="card"
                style={{
                  cursor: 'pointer',
                  border: selected?.id === acc.id ? '1px solid var(--accent)' : undefined,
                  boxShadow: selected?.id === acc.id ? '0 0 0 1px var(--accent-glow)' : undefined,
                }}
                onClick={() => setSelected(acc)}
              >
                <div className="flex justify-between items-center mb-4">
                  <div className="flex items-center gap-2">
                    <CreditCard size={16} color="var(--accent-light)" />
                    <span className="text-xs font-semibold" style={{ textTransform: 'capitalize', color: 'var(--text-secondary)' }}>
                      {acc.account_type}
                    </span>
                  </div>
                  <span className={`badge ${acc.is_active ? 'badge-green' : 'badge-red'}`}>
                    {acc.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <p className="mono text-xs text-muted mb-2">{maskAccount(acc.account_number)}</p>
                <p style={{ fontSize: '1.5rem', fontWeight: 700, letterSpacing: '-0.02em' }}>
                  {formatCurrency(acc.balance)}
                </p>
                <div className="flex gap-2 mt-4" style={{ flexWrap: 'wrap' }}>
                  <button className="btn btn-success btn-sm" onClick={e => { e.stopPropagation(); navigate('/transfer', { state: { tab: 'deposit', accountId: acc.id } }) }}>
                    <TrendingUp size={13} /> Deposit
                  </button>
                  <button className="btn btn-danger btn-sm" onClick={e => { e.stopPropagation(); navigate('/transfer', { state: { tab: 'withdraw', accountId: acc.id } }) }}>
                    <TrendingDown size={13} /> Withdraw
                  </button>
                  <button className="btn btn-secondary btn-sm" onClick={e => { e.stopPropagation(); navigate('/transfer', { state: { tab: 'transfer', accountId: acc.id } }) }}>
                    <ArrowLeftRight size={13} /> Transfer
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {accounts.length === 0 && (
        <div className="card empty-state mb-6">
          <CreditCard size={40} className="empty-state-icon" />
          <h3>No accounts yet</h3>
          <p>Create your first account to get started</p>
          <button className="btn btn-primary mt-4" onClick={handleCreateAccount}>
            <Plus size={16} /> Create Account
          </button>
        </div>
      )}

      {/* Recent transactions */}
      <div className="flex justify-between items-center mb-4">
        <h2 className="font-semibold text-secondary" style={{ fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          Recent Transactions
        </h2>
        <button className="btn btn-secondary btn-sm" onClick={() => navigate('/transactions')}>
          View all
        </button>
      </div>

      {txns.length === 0 ? (
        <div className="card empty-state">
          <Clock size={36} className="empty-state-icon" />
          <h3>No transactions yet</h3>
          <p>Your transaction history will appear here</p>
        </div>
      ) : (
        <div className="card" style={{ padding: 0 }}>
          <div className="table-wrapper" style={{ border: 'none' }}>
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Description</th>
                  <th>Date</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {txns.map(txn => (
                  <tr key={txn.id} style={{ cursor: 'pointer' }} onClick={() => navigate('/transactions')}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className={`txn-type-icon ${txn.type}`}>
                          {txn.type === 'deposit'    && <TrendingUp    size={14} />}
                          {txn.type === 'withdrawal' && <TrendingDown   size={14} />}
                          {txn.type === 'transfer'   && <ArrowLeftRight size={14} />}
                        </div>
                        <span className="badge badge-gray" style={{ textTransform: 'capitalize' }}>{txn.type}</span>
                      </div>
                    </td>
                    <td className="text-secondary">{txn.description || '—'}</td>
                    <td className="text-muted text-sm">{formatDate(txn.created_at)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <span className={`txn-amount ${txn.type === 'deposit' ? 'positive' : txn.type === 'withdrawal' ? 'negative' : 'neutral'}`}>
                        {txn.type === 'deposit' ? '+' : txn.type === 'withdrawal' ? '-' : '↔'}{formatCurrency(txn.amount)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

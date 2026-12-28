import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { TrendingUp, TrendingDown, ArrowLeftRight, Plus, CreditCard, Clock } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { accountsAPI, transactionsAPI } from '../api/client'
import { formatCurrency, formatDate, txnAmountDisplay } from '../utils/format'
import toast from 'react-hot-toast'

export default function DashboardPage() {
  const { user } = useAuth()
  const navigate  = useNavigate()

  const [accounts,  setAccounts]  = useState([])
  const [txns,      setTxns]      = useState([])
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
    <div>
      <div className="page-header flex justify-between items-center">
        <div>
          <h1 className="page-title">Hello, {user?.first_name}</h1>
        </div>
        <button className="btn btn-primary" onClick={handleCreateAccount}>
          <Plus size={16} /> New account
        </button>
      </div>

      {/* Total balance hero */}
      <div className="balance-card mb-6">
        <p className="balance-label">Total balance</p>
        <p className="balance-amount">{formatCurrency(totalBalance)}</p>
        <p className="balance-account">{accounts.length} account{accounts.length !== 1 ? 's' : ''}</p>
      </div>

      {/* Account cards */}
      {accounts.length > 0 && (
        <div className="mb-6">
          <h2 className="section-title mb-4">Your accounts</h2>
          <div className="grid-auto">
            {accounts.map(acc => (
              <div
                key={acc.id}
                className="card account-card"
              >
                <div className="flex justify-between items-center mb-4">
                  <span className="account-type">{acc.account_type}</span>
                  {!acc.is_active && <span className="badge badge-red">Inactive</span>}
                </div>
                <p className="mono text-sm text-muted">{acc.account_number}</p>
                <p className="account-balance">
                  {formatCurrency(acc.balance)}
                </p>
                <div className="account-actions">
                  <button className="btn btn-secondary btn-sm" onClick={() => navigate('/transfer', { state: { tab: 'deposit', accountId: acc.id } })}>
                    Deposit
                  </button>
                  <button className="btn btn-secondary btn-sm" onClick={() => navigate('/transfer', { state: { tab: 'withdraw', accountId: acc.id } })}>
                    Withdraw
                  </button>
                  <button className="btn btn-secondary btn-sm" onClick={() => navigate('/transfer', { state: { tab: 'transfer', accountId: acc.id } })}>
                    Transfer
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
            <Plus size={16} /> Create account
          </button>
        </div>
      )}

      {/* Recent transactions */}
      <div className="flex justify-between items-center mb-4">
        <h2 className="section-title">
          Recent transactions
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
            <table className="txn-table">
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
                  <tr key={txn.id}>
                    <td className="cell-type">
                      <div className="flex items-center gap-3">
                        <div className={`txn-type-icon ${txn.type}`}>
                          {txn.type === 'deposit'    && <TrendingUp    size={14} />}
                          {txn.type === 'withdrawal' && <TrendingDown   size={14} />}
                          {txn.type === 'transfer'   && <ArrowLeftRight size={14} />}
                        </div>
                        <span className="text-primary font-medium" style={{ textTransform: 'capitalize' }}>{txn.type}</span>
                      </div>
                    </td>
                    <td className="text-secondary">{txn.description || '—'}</td>
                    <td className="text-muted text-sm">{formatDate(txn.created_at)}</td>
                    <td className="cell-amount" style={{ textAlign: 'right' }}>
                      <span className={`txn-amount ${txnAmountDisplay(txn, accounts).cls}`}>
                        {txnAmountDisplay(txn, accounts).sign}{formatCurrency(txn.amount)}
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

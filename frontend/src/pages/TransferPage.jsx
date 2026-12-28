import { useState, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { ArrowLeftRight, TrendingUp, TrendingDown, CheckCircle, AlertCircle } from 'lucide-react'
import { accountsAPI, transactionsAPI } from '../api/client'
import { formatCurrency, getErrorMessage } from '../utils/format'
import toast from 'react-hot-toast'

const TABS = ['transfer', 'deposit', 'withdraw']

export default function TransferPage() {
  const { state } = useLocation() // set by the dashboard's account buttons
  const [tab,      setTab]      = useState(state?.tab ?? 'transfer')
  const [accounts, setAccounts] = useState([])
  const [loading,  setLoading]  = useState(true)
  const [submitting, setSub]    = useState(false)
  const [result,   setResult]   = useState(null)
  const [error,    setError]    = useState('')

  const [form, setForm] = useState({
    fromAccountId: '', toAccountNumber: '', amount: '', description: '',
  })

  useEffect(() => {
    accountsAPI.list()
      .then(r => {
        const accs = r.data.data.accounts
        setAccounts(accs)
        if (accs.length) setForm(f => ({ ...f, fromAccountId: String(state?.accountId ?? accs[0].id) }))
      })
      .catch(() => toast.error('Failed to load accounts.'))
      .finally(() => setLoading(false))
  }, [state])

  const handle = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }))

  const selectedFrom = accounts.find(a => String(a.id) === form.fromAccountId)

  const reset = () => {
    setResult(null); setError('')
    setForm(f => ({ ...f, toAccountNumber: '', amount: '', description: '' }))
  }

  const submit = async (e) => {
    e.preventDefault()
    setError(''); setResult(null); setSub(true)
    try {
      let res
      if (tab === 'transfer') {
        res = await transactionsAPI.transfer({
          fromAccountId: parseInt(form.fromAccountId),
          toAccountNumber: form.toAccountNumber.trim().toUpperCase(),
          amount:        parseFloat(form.amount),
          description:   form.description || undefined,
        })
        setResult({ type: 'transfer', ...res.data.data })
        toast.success('Transfer completed!')
      } else if (tab === 'deposit') {
        res = await accountsAPI.deposit(form.fromAccountId, {
          amount: parseFloat(form.amount),
          description: form.description || 'Deposit',
        })
        setResult({ type: 'deposit', ...res.data.data })
        toast.success('Deposit successful!')
      } else {
        res = await accountsAPI.withdraw(form.fromAccountId, {
          amount: parseFloat(form.amount),
          description: form.description || 'Withdrawal',
        })
        setResult({ type: 'withdraw', ...res.data.data })
        toast.success('Withdrawal successful!')
      }
      // Refresh account balances
      const fresh = await accountsAPI.list()
      setAccounts(fresh.data.data.accounts)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSub(false)
    }
  }

  if (loading) return <div className="page-loader"><div className="spinner dark" /></div>

  return (
    <div className="animate-fadeUp" style={{ maxWidth: 640 }}>
      <div className="page-header">
        <h1 className="page-title">Money Operations</h1>
        <p className="page-subtitle">Transfer, deposit, or withdraw funds</p>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-2 mb-6" style={{ background: 'var(--bg-surface)', padding: 4, borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', display: 'inline-flex' }}>
        {TABS.map(t => (
          <button key={t} onClick={() => { setTab(t); reset() }}
            className={`btn btn-sm ${tab === t ? 'btn-primary' : 'btn-secondary'}`}
            style={{ border: 'none', textTransform: 'capitalize' }}>
            {t === 'transfer' && <ArrowLeftRight size={14} />}
            {t === 'deposit'  && <TrendingUp size={14} />}
            {t === 'withdraw' && <TrendingDown size={14} />}
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* Success result */}
      {result && (
        <div className="card mb-6 animate-fadeUp" style={{ border: '1px solid rgba(16,185,129,0.3)', background: 'rgba(16,185,129,0.06)' }}>
          <div className="flex items-center gap-3 mb-4">
            <CheckCircle size={22} color="var(--success)" />
            <span className="font-semibold text-success" style={{ fontSize: '1rem' }}>
              {result.type === 'transfer' ? 'Transfer Successful' : result.type === 'deposit' ? 'Deposit Successful' : 'Withdrawal Successful'}
            </span>
          </div>
          {result.type === 'transfer' ? (
            <div className="grid-2" style={{ gap: 12 }}>
              <div style={{ background: 'var(--bg-elevated)', padding: '12px 16px', borderRadius: 'var(--radius-md)' }}>
                <p className="text-xs text-muted mb-1">From Account Balance</p>
                <p className="font-bold text-danger">{formatCurrency(result.fromAccount?.balance)}</p>
              </div>
              {result.toAccount && (
                <div style={{ background: 'var(--bg-elevated)', padding: '12px 16px', borderRadius: 'var(--radius-md)' }}>
                  <p className="text-xs text-muted mb-1">To Account Balance</p>
                  <p className="font-bold text-success">{formatCurrency(result.toAccount.balance)}</p>
                </div>
              )}
            </div>
          ) : (
            <div style={{ background: 'var(--bg-elevated)', padding: '12px 16px', borderRadius: 'var(--radius-md)' }}>
              <p className="text-xs text-muted mb-1">New Balance</p>
              <p className="font-bold text-success">{formatCurrency(result.account?.balance)}</p>
            </div>
          )}
          <button className="btn btn-secondary btn-sm mt-4" onClick={reset}>New Operation</button>
        </div>
      )}

      {/* Form */}
      {!result && (
        <div className="card">
          {error && (
            <div className="alert alert-error mb-4">
              <AlertCircle size={16} /> {error}
            </div>
          )}
          <form onSubmit={submit} noValidate>
            {/* From account */}
            <div className="form-group">
              <label className="form-label">
                {tab === 'transfer' ? 'From Account' : 'Account'}
              </label>
              <select name="fromAccountId" value={form.fromAccountId} onChange={handle} className="form-select" required>
                {accounts.map(a => (
                  <option key={a.id} value={a.id}>
                    {a.account_number} ({a.account_type}) — {formatCurrency(a.balance)}
                  </option>
                ))}
              </select>
              {selectedFrom && (
                <p className="form-hint">Available balance: {formatCurrency(selectedFrom.balance)}</p>
              )}
            </div>

            {/* To account (transfer only) */}
            {tab === 'transfer' && (
              <div className="form-group">
                <label className="form-label" htmlFor="toAccountNumber">To Account Number</label>
                <input id="toAccountNumber" type="text" name="toAccountNumber" value={form.toAccountNumber}
                  onChange={handle} className="form-input" placeholder="ACC-0000000001" required />
                <p className="form-hint">Yours is shown in the list above. Open a second account to try a transfer.</p>
              </div>
            )}

            {/* Amount */}
            <div className="form-group">
              <label className="form-label" htmlFor="amount">Amount (USD)</label>
              <div className="input-wrapper">
                <span className="input-icon" style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-secondary)' }}>$</span>
                <input id="amount" type="number" name="amount" value={form.amount}
                  onChange={handle} className="form-input" placeholder="0.00"
                  min="0.01" step="0.01" required />
              </div>
            </div>

            {/* Description */}
            <div className="form-group">
              <label className="form-label" htmlFor="description">Description (optional)</label>
              <input id="description" type="text" name="description" value={form.description}
                onChange={handle} className="form-input" placeholder="e.g. Rent, Grocery, Savings..." maxLength={500} />
            </div>

            <button type="submit" id="operation-submit"
              className={`btn btn-full btn-lg ${tab === 'withdraw' ? 'btn-danger' : 'btn-primary'}`}
              disabled={submitting || accounts.length === 0}>
              {submitting ? <span className="spinner" /> : (
                <>
                  {tab === 'transfer' && <><ArrowLeftRight size={16} /> Send Transfer</>}
                  {tab === 'deposit'  && <><TrendingUp size={16} /> Deposit Funds</>}
                  {tab === 'withdraw' && <><TrendingDown size={16} /> Withdraw Funds</>}
                </>
              )}
            </button>
          </form>
        </div>
      )}

      {/* Security note */}
      <p className="text-xs text-muted mt-4" style={{ textAlign: 'center' }}>
        🔒 All transactions are encrypted and processed atomically — they either fully complete or fully revert.
      </p>
    </div>
  )
}

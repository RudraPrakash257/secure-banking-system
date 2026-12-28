import { useState, useEffect, useCallback } from 'react'
import { Search, Filter, TrendingUp, TrendingDown, ArrowLeftRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { transactionsAPI, accountsAPI } from '../api/client'
import { formatCurrency, formatDate } from '../utils/format'
import toast from 'react-hot-toast'

export default function TransactionsPage() {
  const [txns,     setTxns]     = useState([])
  const [accounts, setAccounts] = useState([])
  const [total,    setTotal]    = useState(0)
  const [pages,    setPages]    = useState(1)
  const [loading,  setLoading]  = useState(true)

  const [filters, setFilters] = useState({
    accountId: '', type: '', search: '', startDate: '', endDate: '',
  })
  const [page, setPage] = useState(1)
  const LIMIT = 15

  const loadTxns = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page, limit: LIMIT }
      if (filters.accountId) params.accountId = filters.accountId
      if (filters.type)      params.type      = filters.type
      if (filters.search)    params.search    = filters.search
      if (filters.startDate) params.startDate = filters.startDate
      if (filters.endDate)   params.endDate   = filters.endDate

      const res = await transactionsAPI.list(params)
      const { transactions, total: t, pages: p } = res.data.data
      setTxns(transactions)
      setTotal(t)
      setPages(p || 1)
    } catch {
      toast.error('Failed to load transactions.')
    } finally {
      setLoading(false)
    }
  }, [page, filters])

  useEffect(() => { loadTxns() }, [loadTxns])

  useEffect(() => {
    accountsAPI.list().then(r => setAccounts(r.data.data.accounts)).catch(() => {})
  }, [])

  const handleFilter = e => {
    setFilters(f => ({ ...f, [e.target.name]: e.target.value }))
    setPage(1)
  }

  const clearFilters = () => {
    setFilters({ accountId: '', type: '', search: '', startDate: '', endDate: '' })
    setPage(1)
  }

  const TypeIcon = ({ type }) => {
    if (type === 'deposit')    return <TrendingUp    size={14} />
    if (type === 'withdrawal') return <TrendingDown   size={14} />
    return <ArrowLeftRight size={14} />
  }

  const txnBadgeClass = type =>
    type === 'deposit' ? 'badge-green' : type === 'withdrawal' ? 'badge-red' : 'badge-blue'

  const amtClass = type =>
    type === 'deposit' ? 'positive' : type === 'withdrawal' ? 'negative' : 'neutral'

  const amtPrefix = type =>
    type === 'deposit' ? '+' : type === 'withdrawal' ? '−' : '↔'

  return (
    <div className="animate-fadeUp">
      <div className="page-header">
        <h1 className="page-title">Transaction History</h1>
        <p className="page-subtitle">{total} total transactions</p>
      </div>

      {/* Filters */}
      <div className="card mb-6" style={{ padding: '16px 20px' }}>
        <div className="filters-bar">
          {/* Search */}
          <div className="input-wrapper" style={{ flex: 1, minWidth: 200 }}>
            <Search size={15} className="input-icon" />
            <input name="search" value={filters.search} onChange={handleFilter}
              className="filter-input" placeholder="Search description..."
              style={{ paddingLeft: 36, width: '100%' }} />
          </div>

          {/* Account filter */}
          {accounts.length > 1 && (
            <select name="accountId" value={filters.accountId} onChange={handleFilter}
              className="filter-input" style={{ appearance: 'none', minWidth: 180 }}>
              <option value="">All Accounts</option>
              {accounts.map(a => (
                <option key={a.id} value={a.id}>{a.account_number}</option>
              ))}
            </select>
          )}

          {/* Type filter */}
          <select name="type" value={filters.type} onChange={handleFilter}
            className="filter-input" style={{ appearance: 'none', minWidth: 140 }}>
            <option value="">All Types</option>
            <option value="deposit">Deposit</option>
            <option value="withdrawal">Withdrawal</option>
            <option value="transfer">Transfer</option>
          </select>

          {/* Date range */}
          <input type="date" name="startDate" value={filters.startDate} onChange={handleFilter}
            className="filter-input" style={{ colorScheme: 'dark' }} />
          <input type="date" name="endDate" value={filters.endDate} onChange={handleFilter}
            className="filter-input" style={{ colorScheme: 'dark' }} />

          {/* Clear */}
          <button className="btn btn-secondary btn-sm" onClick={clearFilters}>
            <Filter size={14} /> Clear
          </button>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="page-loader"><div className="spinner dark" /></div>
      ) : txns.length === 0 ? (
        <div className="card empty-state">
          <Search size={36} className="empty-state-icon" />
          <h3>No transactions found</h3>
          <p>Try adjusting your filters or make a transaction first.</p>
        </div>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Type</th>
                <th>Description</th>
                <th>From</th>
                <th>To</th>
                <th>Date</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
                <th style={{ textAlign: 'right' }}>Balance After</th>
              </tr>
            </thead>
            <tbody>
              {txns.map(txn => (
                <tr key={txn.id}>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className={`txn-type-icon ${txn.type}`}>
                        <TypeIcon type={txn.type} />
                      </div>
                      <span className={`badge ${txnBadgeClass(txn.type)}`} style={{ textTransform: 'capitalize' }}>
                        {txn.type}
                      </span>
                    </div>
                  </td>
                  <td className="text-secondary" style={{ maxWidth: 200 }}>
                    <span className="truncate" style={{ display: 'block' }}>{txn.description || '—'}</span>
                  </td>
                  <td className="mono text-xs text-muted">{txn.from_account_number || '—'}</td>
                  <td className="mono text-xs text-muted">{txn.to_account_number   || '—'}</td>
                  <td className="text-muted text-xs">{formatDate(txn.created_at)}</td>
                  <td style={{ textAlign: 'right' }}>
                    <span className={`txn-amount ${amtClass(txn.type)}`}>
                      {amtPrefix(txn.type)}{formatCurrency(txn.amount)}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }} className="text-secondary">
                    {txn.balance_after === null ? '—' : formatCurrency(txn.balance_after)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {pages > 1 && (
        <div className="pagination">
          <button className="page-btn" onClick={() => setPage(p => p - 1)} disabled={page === 1}>
            <ChevronLeft size={15} />
          </button>
          {Array.from({ length: Math.min(pages, 7) }, (_, i) => i + 1).map(p => (
            <button key={p} className={`page-btn ${p === page ? 'active' : ''}`} onClick={() => setPage(p)}>
              {p}
            </button>
          ))}
          <button className="page-btn" onClick={() => setPage(p => p + 1)} disabled={page === pages}>
            <ChevronRight size={15} />
          </button>
        </div>
      )}
    </div>
  )
}

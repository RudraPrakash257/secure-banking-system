// Utility helpers shared across pages

/** Format a number as currency */
export function formatCurrency(value, currency = 'USD') {
  const num = parseFloat(value) || 0
  return new Intl.NumberFormat('en-US', {
    style:    'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(num)
}

/** Format ISO date string to a readable format */
export function formatDate(iso, opts = {}) {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('en-US', {
    month:  'short',
    day:    'numeric',
    year:   'numeric',
    hour:   'numeric',
    minute: '2-digit',
    ...opts,
  }).format(new Date(iso))
}

/** Format date without time */
export function formatDateOnly(iso) {
  return formatDate(iso, { hour: undefined, minute: undefined })
}

/** Get initials from a user object */
export function getInitials(user) {
  if (!user) return '?'
  return `${user.first_name?.[0] ?? ''}${user.last_name?.[0] ?? ''}`.toUpperCase()
}

/** Mask account number for display */
export function maskAccount(num) {
  if (!num) return '—'
  return `••••${num.slice(-4)}`
}

/** Extract error message from Axios error */
export function getErrorMessage(err) {
  return err?.response?.data?.error
      || err?.response?.data?.message
      || err?.message
      || 'An unexpected error occurred.'
}

/** Determine transaction amount sign and class for a given account */
export function txnAmountDisplay(txn, accountId) {
  const amt = parseFloat(txn.amount)
  if (txn.type === 'deposit')    return { sign: '+', cls: 'positive', value: amt }
  if (txn.type === 'withdrawal') return { sign: '-', cls: 'negative', value: amt }
  // transfer
  if (txn.from_account_id === accountId) return { sign: '-', cls: 'negative', value: amt }
  return { sign: '+', cls: 'positive', value: amt }
}

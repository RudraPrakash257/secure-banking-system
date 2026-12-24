import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
})

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Global response error handling
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      // Token expired or invalid — clear storage and redirect
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(err)
  }
)

// ── Auth ──────────────────────────────────────────────────
export const authAPI = {
  register: (data)  => api.post('/auth/register', data),
  login:    (data)  => api.post('/auth/login', data),
  logout:   ()      => api.post('/auth/logout'),
  me:       ()      => api.get('/auth/me'),
}

// ── Accounts ──────────────────────────────────────────────
export const accountsAPI = {
  list:     ()          => api.get('/accounts'),
  get:      (id)        => api.get(`/accounts/${id}`),
  create:   (data)      => api.post('/accounts', data),
  deposit:  (id, data)  => api.post(`/accounts/${id}/deposit`, data),
  withdraw: (id, data)  => api.post(`/accounts/${id}/withdraw`, data),
}

// ── Transactions ──────────────────────────────────────────
export const transactionsAPI = {
  list:     (params)   => api.get('/transactions', { params }),
  get:      (id)       => api.get(`/transactions/${id}`),
  transfer: (data)     => api.post('/transactions/transfer', data),
}

// ── Users ─────────────────────────────────────────────────
export const usersAPI = {
  me:     ()     => api.get('/users/me'),
  update: (data) => api.patch('/users/me', data),
}

// ── Admin ─────────────────────────────────────────────────
export const adminAPI = {
  users:           (params) => api.get('/admin/users', { params }),
  user:            (id)     => api.get(`/admin/users/${id}`),
  toggleStatus:    (id, isActive) => api.patch(`/admin/users/${id}/status`, { isActive }),
  accounts:        (params) => api.get('/admin/accounts', { params }),
  transactions:    (params) => api.get('/admin/transactions', { params }),
  stats:           ()       => api.get('/admin/stats'),
}

export default api

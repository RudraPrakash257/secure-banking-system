import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ProtectedRoute, AdminRoute, GuestRoute } from './components/ProtectedRoute'
import Sidebar from './components/Sidebar'

import LoginPage       from './pages/LoginPage'
import RegisterPage    from './pages/RegisterPage'
import DashboardPage   from './pages/DashboardPage'
import TransferPage    from './pages/TransferPage'
import TransactionsPage from './pages/TransactionsPage'
import ProfilePage     from './pages/ProfilePage'
import AdminPage       from './pages/AdminPage'

function AppLayout({ children }) {
  return (
    <div className="app-layout">
      <Sidebar />
      <main className="main-content animate-fadeIn">
        {children}
      </main>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public routes */}
          <Route path="/login"    element={<GuestRoute><LoginPage    /></GuestRoute>} />
          <Route path="/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />

          {/* Protected routes */}
          <Route path="/dashboard" element={
            <ProtectedRoute><AppLayout><DashboardPage /></AppLayout></ProtectedRoute>
          } />
          <Route path="/transfer" element={
            <ProtectedRoute><AppLayout><TransferPage /></AppLayout></ProtectedRoute>
          } />
          <Route path="/transactions" element={
            <ProtectedRoute><AppLayout><TransactionsPage /></AppLayout></ProtectedRoute>
          } />
          <Route path="/profile" element={
            <ProtectedRoute><AppLayout><ProfilePage /></AppLayout></ProtectedRoute>
          } />

          {/* Admin-only routes */}
          <Route path="/admin" element={
            <AdminRoute><AppLayout><AdminPage /></AppLayout></AdminRoute>
          } />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

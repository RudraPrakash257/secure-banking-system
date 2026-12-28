import React from 'react'
import ReactDOM from 'react-dom/client'
import { Toaster } from 'react-hot-toast'
import App from './App.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
    <Toaster
      position="top-right"
      toastOptions={{
        duration: 4000,
        style: {
          background: '#1c2e49',
          color: '#f3ecd9',
          border: '1px solid rgba(243,236,217,0.13)',
          borderRadius: '12px',
          fontSize: '0.875rem',
        },
        success: { iconTheme: { primary: '#93c9a5', secondary: '#1c2e49' } },
        error:   { iconTheme: { primary: '#eb9e95', secondary: '#1c2e49' } },
      }}
    />
  </React.StrictMode>,
)

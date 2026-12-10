import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { BrowserRouter } from 'react-router'

// The admin app is served from /admin/. Without a basename every route is
// absolute ("/login", "/dashboard"), so refreshing /admin/login lands on a URL
// that only exists in the storefront.
const base = import.meta.env.BASE_URL
const basename = base === '/' ? '/' : base.replace(/\/+$/, '')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter basename={basename}>
      <App />
    </BrowserRouter>
  </StrictMode>,
)

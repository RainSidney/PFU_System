import { Routes, Route, Navigate } from 'react-router';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import AdminRoute from './components/AdminRoute';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import Orders from './pages/Orders';
import Returns from './pages/Returns';
import Reports from './pages/Reports'
import ActivityLog from './pages/ActivityLog';
import Staff from './pages/Staff';
import Settings from './pages/Settings';
import Reviews from './pages/Reviews';


export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />}/>
      
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout/>}>
          <Route path="/dashboard" element={<Dashboard />}/>
          <Route path="/products" element={<Products />}/>
          <Route path="/orders" element={<Orders />}/>
          <Route path="/returns" element={<Returns />}/>
          <Route path="/reviews" element={<Reviews />}/>
          <Route element={<AdminRoute />}>
            <Route path="/staff" element={<Staff />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/activity" element={<ActivityLog />} />
          </Route>
          <Route path="/settings" element={<Settings />}/>
        </Route>
      </Route>
      
      <Route path="/" element={<Navigate to='/login' replace />} />
      <Route path="*" element={<Navigate to='/login' replace />} />
    </Routes>
  );
}
import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { Spinner } from './ui';

export default function ProtectedRoute() {
  const { customer, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Spinner />;
  if (!customer) return <Navigate to="/login" state={{ from: location }} replace />;

  return <Outlet />;
}

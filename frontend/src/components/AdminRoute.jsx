import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const AdminRoute = () => {
  const { owner, loading } = useAuth();

  if (loading) {
    return <div className="page-loading">Loading authentication...</div>;
  }

  if (!owner) {
    return <Navigate to="/login" replace />;
  }

  if (owner.role !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
};

export default AdminRoute;

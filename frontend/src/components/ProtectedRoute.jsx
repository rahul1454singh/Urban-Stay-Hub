import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = () => {
  const { owner, loading } = useAuth();

  if (loading) {
    return <div>Loading authentication...</div>;
  }

  // If not authenticated, redirect to login
  if (!owner) {
    return <Navigate to="/login" replace />;
  }

  // If authenticated, render child routes
  return <Outlet />;
};

export default ProtectedRoute;

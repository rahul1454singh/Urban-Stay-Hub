import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = () => {
  const { owner, loading, isLoggingOut } = useAuth();

  if (loading) {
    return <div>Loading authentication...</div>;
  }

  // Return home on explicit logout, otherwise redirect unauthenticated visitors to login
  if (!owner) {
    return <Navigate to={isLoggingOut ? '/' : '/login'} replace />;
  }

  // If authenticated, render child routes
  return <Outlet />;
};

export default ProtectedRoute;

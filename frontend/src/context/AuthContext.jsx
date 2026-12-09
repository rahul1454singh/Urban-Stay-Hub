import { createContext, useState, useEffect, useContext, useCallback } from 'react';
import { getMe } from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [owner, setOwner] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('ownerToken');
      if (token) {
        try {
          const res = await getMe();
          setOwner(res.data.owner);
        } catch (error) {
          console.error('Authentication check failed:', error);
          localStorage.removeItem('ownerToken');
          setOwner(null);
        }
      }
      setLoading(false);
    };

    checkAuth();
  }, []);

  const login = (token, ownerData) => {
    localStorage.setItem('ownerToken', token);
    setIsLoggingOut(false);
    setOwner(ownerData);
  };

  const updateOwner = (ownerData) => {
    setOwner(ownerData);
  };

  const logout = () => {
    localStorage.removeItem('ownerToken');
    setIsLoggingOut(true);
    setOwner(null);
  };

  const clearLogoutState = useCallback(() => {
    setIsLoggingOut(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{ owner, login, logout, updateOwner, loading, isLoggingOut, clearLogoutState }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

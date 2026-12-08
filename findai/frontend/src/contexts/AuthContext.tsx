import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import axios from 'axios';

interface User {
  id: string;
  email: string;
  name: string;
  role: 'USER' | 'ADMIN' | 'SUPER_ADMIN';
  phone: string | null;
  bio: string | null;
  avatar_url: string | null;
  is_active: boolean;
  created_at: string | null;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  isAdmin: boolean;
  isSuperAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

const TOKEN_KEY = 'findai_token';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [loading, setLoading] = useState(true);
  const redirectingRef = useRef(false);

  // Fetch current user from token
  const fetchUser = useCallback(async (t: string) => {
    try {
      const res = await axios.get('/api/auth/me', {
        headers: { Authorization: `Bearer ${t}` },
      });
      setUser(res.data);
    } catch {
      setToken(null);
      setUser(null);
      localStorage.removeItem(TOKEN_KEY);
    }
  }, []);

  useEffect(() => {
    if (token) {
      fetchUser(token).finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [token, fetchUser]);

  // Axios interceptor — add token to all requests
  useEffect(() => {
    const requestInterceptor = axios.interceptors.request.use((config) => {
      const t = localStorage.getItem(TOKEN_KEY);
      if (t) {
        config.headers.Authorization = `Bearer ${t}`;
      }
      return config;
    });

    // Response interceptor — handle 401 ONLY for real auth failures
    const responseInterceptor = axios.interceptors.response.use(
      (res) => res,
      (error) => {
        const status = error.response?.status;
        const url = error.config?.url || '';

        // Only handle 401s — skip login/register/me endpoints and non-auth 401s
        if (
          status === 401 &&
          !url.includes('/api/auth/login') &&
          !url.includes('/api/auth/register') &&
          !redirectingRef.current
        ) {
          // Check if we have a token that's actually invalid
          const currentToken = localStorage.getItem(TOKEN_KEY);
          if (currentToken) {
            redirectingRef.current = true;
            localStorage.removeItem(TOKEN_KEY);
            setToken(null);
            setUser(null);
            // Only redirect if not on login/register page
            const path = window.location.pathname;
            if (path !== '/login' && path !== '/register') {
              window.location.href = '/login';
            }
            // Reset flag after a delay to prevent rapid-fire redirects
            setTimeout(() => { redirectingRef.current = false; }, 2000);
          }
        }
        return Promise.reject(error);
      }
    );

    return () => {
      axios.interceptors.request.eject(requestInterceptor);
      axios.interceptors.response.eject(responseInterceptor);
    };
  }, []);

  const login = async (email: string, password: string) => {
    const res = await axios.post('/api/auth/login', { email, password });
    const { access_token, user: userData } = res.data;
    localStorage.setItem(TOKEN_KEY, access_token);
    setToken(access_token);
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{
      user,
      token,
      loading,
      login,
      logout,
      isAdmin: user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN',
      isSuperAdmin: user?.role === 'SUPER_ADMIN',
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

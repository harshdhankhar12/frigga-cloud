import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  apiClient,
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '@/lib/api';
import type { ApiSuccessPayload, AuthResponse, UserDto } from '@/types/auth';

interface AuthContextValue {
  user: UserDto | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const hydrateUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setIsLoading(false);
      return;
    }

    try {
      const response = await apiClient.get<ApiSuccessPayload<{ user: UserDto }>>('/auth/me');
      setUser(response.data.data.user);
    } catch {
      clearStoredToken();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void hydrateUser();
  }, [hydrateUser]);

  const login = useCallback(async (email: string, password: string) => {
    const response = await apiClient.post<ApiSuccessPayload<AuthResponse>>('/auth/login', {
      email,
      password,
    });
    setStoredToken(response.data.data.token);
    setUser(response.data.data.user);
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const response = await apiClient.post<ApiSuccessPayload<AuthResponse>>('/auth/register', {
      name,
      email,
      password,
    });
    setStoredToken(response.data.data.token);
    setUser(response.data.data.user);
  }, []);

  const logout = useCallback(() => {
    clearStoredToken();
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
    }),
    [user, isLoading, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

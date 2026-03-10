import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AuthUser } from '../types';
import { initCometChat, loginToCometChat, logoutFromCometChat } from '../services/cometchat';

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  setUser: (user: AuthUser | null) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const initApp = async () => {
      try {
        await initCometChat();

        const storedUser = localStorage.getItem('authUser');
        if (storedUser) {
          const parsed: AuthUser = JSON.parse(storedUser);
          setUserState(parsed);
          localStorage.setItem('token', parsed.token);
          await loginToCometChat(parsed.cometChatAuthToken);
        }
      } catch (err) {
        console.error('App initialization error:', err);
        localStorage.removeItem('authUser');
        localStorage.removeItem('token');
      } finally {
        setIsLoading(false);
      }
    };

    initApp();
  }, []);

  const setUser = (newUser: AuthUser | null) => {
    setUserState(newUser);
    if (newUser) {
      localStorage.setItem('authUser', JSON.stringify(newUser));
      localStorage.setItem('token', newUser.token);
    } else {
      localStorage.removeItem('authUser');
      localStorage.removeItem('token');
    }
  };

  const logout = async () => {
    await logoutFromCometChat();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, setUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

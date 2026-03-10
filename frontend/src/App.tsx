import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { FriendRequestsProvider } from './context/FriendRequestsContext';
import AppSidebar from './components/AppSidebar';
import PresenceNotifier from './components/PresenceNotifier';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import UsersPage from './pages/UsersPage';
import FriendRequestsPage from './pages/FriendRequestsPage';
import ConversationsPage from './pages/ConversationsPage';
import type { ReactNode } from 'react';

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="app-loading">
        <div className="spinner" />
        <p>Loading…</p>
      </div>
    );
  }

  return user ? <>{children}</> : <Navigate to="/login" replace />;
}

function AppLayout({ children, chatFull = false }: { children: ReactNode; chatFull?: boolean }) {
  return (
    <div className="app-shell">
      <AppSidebar />
      <div className="app-content">
        <main className={`app-main${chatFull ? ' chat-full' : ''}`}>
          {children}
        </main>
      </div>
      <PresenceNotifier />
    </div>
  );
}

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login"    element={user ? <Navigate to="/users" replace /> : <LoginPage />} />
      <Route path="/register" element={user ? <Navigate to="/users" replace /> : <RegisterPage />} />

      <Route path="/users" element={
        <ProtectedRoute><AppLayout><UsersPage /></AppLayout></ProtectedRoute>
      } />
      <Route path="/requests" element={
        <ProtectedRoute><AppLayout><FriendRequestsPage /></AppLayout></ProtectedRoute>
      } />
      <Route path="/conversations" element={
        <ProtectedRoute><AppLayout chatFull><ConversationsPage /></AppLayout></ProtectedRoute>
      } />

      <Route path="*" element={<Navigate to="/users" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <FriendRequestsProvider>
          <AppRoutes />
        </FriendRequestsProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

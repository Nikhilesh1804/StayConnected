import { useEffect, useState, useCallback } from 'react';
import { CometChat } from '@cometchat/chat-sdk-javascript';
import { useAuth } from '../context/AuthContext';

interface Toast {
  id: number;
  name: string;
  type: 'online' | 'offline';
}

let toastCounter = 0;
const LISTENER_ID = 'PRESENCE_NOTIFIER_LISTENER';
const TOAST_DURATION = 4000;

const OnlineIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
    <circle cx="8" cy="8" r="8" fill="#dcfce7" />
    <circle cx="8" cy="8" r="4" fill="#22c55e" />
  </svg>
);

const OfflineIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
    <circle cx="8" cy="8" r="8" fill="#f3f4f6" />
    <circle cx="8" cy="8" r="4" fill="#9ca3af" />
  </svg>
);

export default function PresenceNotifier() {
  const { user } = useAuth();
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = useCallback((name: string, type: 'online' | 'offline') => {
    const id = ++toastCounter;
    setToasts(prev => [...prev, { id, name, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, TOAST_DURATION);
  }, []);

  useEffect(() => {
    if (!user) return;

    CometChat.addUserListener(
      LISTENER_ID,
      new CometChat.UserListener({
        onUserOnline: (onlineUser: CometChat.User) => {
          addToast(onlineUser.getName(), 'online');
        },
        onUserOffline: (offlineUser: CometChat.User) => {
          addToast(offlineUser.getName(), 'offline');
        },
      })
    );

    return () => {
      CometChat.removeUserListener(LISTENER_ID);
    };
  }, [user, addToast]);

  if (toasts.length === 0) return null;

  return (
    <div className="presence-toasts" role="region" aria-live="polite">
      {toasts.map(toast => (
        <div key={toast.id} className={`presence-toast presence-toast--${toast.type}`}>
          {toast.type === 'online' ? <OnlineIcon /> : <OfflineIcon />}
          <span className="presence-toast__text">
            <strong>{toast.name}</strong>
            {' '}is now {toast.type === 'online' ? 'online' : 'offline'}
          </span>
        </div>
      ))}
    </div>
  );
}

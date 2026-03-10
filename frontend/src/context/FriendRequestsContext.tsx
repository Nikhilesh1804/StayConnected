import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getIncomingRequests, acceptFriendRequest, rejectFriendRequest } from '../services/api';
import type { FriendRequestDto } from '../types';
import { useAuth } from './AuthContext';

interface FriendRequestsContextType {
  requests: FriendRequestDto[];
  pendingCount: number;
  loading: boolean;
  refetch: () => Promise<void>;
  handleAccept: (requestId: number) => Promise<void>;
  handleReject: (requestId: number) => Promise<void>;
  actionLoading: number | null;
}

const FriendRequestsContext = createContext<FriendRequestsContextType | null>(null);

export function FriendRequestsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [requests, setRequests] = useState<FriendRequestDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const fetchRequests = async () => {
    try {
      const { data } = await getIncomingRequests();
      setRequests(data);
    } catch {
      console.error('Failed to load friend requests');
    } finally {
      setLoading(false);
    }
  };

  // Fetch on login + poll every 5 seconds for new requests
  useEffect(() => {
    if (!user?.uid) return;

    fetchRequests();

    const interval = setInterval(() => {
      fetchRequests();
    }, 5000);

    return () => clearInterval(interval);
  }, [user?.uid]);


  const handleAccept = async (requestId: number) => {
    setActionLoading(requestId);
    try {
      await acceptFriendRequest(requestId);
      setRequests((prev) => prev.filter((r) => r.id !== requestId));
    } catch {
      alert('Failed to accept request. Please try again.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (requestId: number) => {
    setActionLoading(requestId);
    try {
      await rejectFriendRequest(requestId);
      setRequests((prev) => prev.filter((r) => r.id !== requestId));
    } catch {
      alert('Failed to reject request. Please try again.');
    } finally {
      setActionLoading(null);
    }
  };

  const pendingCount = requests.length;

  return (
    <FriendRequestsContext.Provider value={{ requests, pendingCount, loading, refetch: fetchRequests, handleAccept, handleReject, actionLoading }}>
      {children}
    </FriendRequestsContext.Provider>
  );
}

export function useFriendRequests() {
  const ctx = useContext(FriendRequestsContext);
  if (!ctx) throw new Error('useFriendRequests must be used within FriendRequestsProvider');
  return ctx;
}

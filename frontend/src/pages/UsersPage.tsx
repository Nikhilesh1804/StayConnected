import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getUsers, sendFriendRequest } from '../services/api';
import type { UserDto } from '../types';

export default function UsersPage() {
  const [users, setUsers] = useState<UserDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  const fetchUsers = useCallback(async () => {
    try {
      const { data } = await getUsers();
      setUsers(data);
    } catch {
      setError('Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
    const interval = setInterval(fetchUsers, 5000);
    return () => clearInterval(interval);
  }, [fetchUsers]);

  const handleSendRequest = async (uid: string) => {
    setActionLoading(uid);
    try {
      await sendFriendRequest(uid);
      setUsers((prev) => prev.map((u) => u.uid === uid ? { ...u, friendshipStatus: 'pending_sent' } : u));
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      alert(msg || 'Failed to send friend request.');
    } finally {
      setActionLoading(null);
    }
  };

  const filtered = users.filter((u) =>
    u.displayName.toLowerCase().includes(search.toLowerCase())
  );

  const getStatusBadge = (status: UserDto['friendshipStatus']) => {
    switch (status) {
      case 'friends':        return <span className="badge badge-teal">✓ Friends</span>;
      case 'pending_sent':   return <span className="badge badge-yellow">Pending</span>;
      case 'pending_received': return <span className="badge badge-blue">Sent you a request</span>;
      default: return null;
    }
  };

  if (loading) return <div className="page-loading"><div className="spinner" />Loading people…</div>;
  if (error)   return <div className="alert alert-error">{error}</div>;

  return (
    <div className="page">
      <div className="page-header">
        <h2>Discover People</h2>
        <p>Find and connect with other users on StayConnected</p>
      </div>

      {/* Search */}
      <div style={{ position: 'relative', maxWidth: 340 }}>
        <svg style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-light)' }}
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} width={16} height={16}>
          <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
        </svg>
        <input
          type="text"
          placeholder="Search people…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: '100%', paddingLeft: '2.4rem', padding: '0.55rem 0.9rem 0.55rem 2.4rem', border: '1.5px solid var(--border)', borderRadius: 'var(--radius-sm)', fontSize: '0.875rem', background: 'var(--surface)', outline: 'none', color: 'var(--text)' }}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">👥</div>
          <h3>{search ? 'No results found' : 'No other users yet'}</h3>
          <p className="empty-hint">{search ? 'Try a different name' : 'Invite friends to join StayConnected'}</p>
        </div>
      ) : (
        <div className="user-grid">
          {filtered.map((user) => (
            <div key={user.uid} className="user-card">
              <div className="avatar-placeholder avatar-lg">
                {user.displayName.charAt(0).toUpperCase()}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.3rem' }}>
                <span className="user-card-name">{user.displayName}</span>
                {getStatusBadge(user.friendshipStatus)}
              </div>

              <div className="user-actions">
                {user.friendshipStatus === 'none' && (
                  <button className="btn btn-primary btn-sm btn-full" onClick={() => handleSendRequest(user.uid)} disabled={actionLoading === user.uid}>
                    {actionLoading === user.uid ? 'Sending…' : '+ Add Friend'}
                  </button>
                )}
                {user.friendshipStatus === 'pending_sent' && (
                  <button className="btn btn-outline-dark btn-sm btn-full" disabled>Request Sent</button>
                )}
                {user.friendshipStatus === 'friends' && (
                  <button className="btn btn-primary btn-sm btn-full" onClick={() => navigate(`/conversations?uid=${user.uid}`)}>
                    Message
                  </button>
                )}
                {user.friendshipStatus === 'pending_received' && (
                  <button className="btn btn-outline-dark btn-sm btn-full" onClick={() => navigate('/requests')}>
                    View Request
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

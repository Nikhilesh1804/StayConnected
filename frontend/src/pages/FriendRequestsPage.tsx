import { useEffect } from 'react';
import { useFriendRequests } from '../context/FriendRequestsContext';

export default function FriendRequestsPage() {
  const { requests, loading, refetch, handleAccept, handleReject, actionLoading } = useFriendRequests();

  useEffect(() => { refetch(); }, []);

  if (loading) return <div className="page-loading"><div className="spinner" />Loading requests…</div>;

  return (
    <div className="page">
      <div className="page-header">
        <h2>Friend Requests</h2>
        <p>
          {requests.length > 0
            ? `${requests.length} pending request${requests.length > 1 ? 's' : ''}`
            : 'No pending requests'}
        </p>
      </div>

      {requests.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🤝</div>
          <h3>All caught up!</h3>
          <p>No pending friend requests right now.</p>
          <p className="empty-hint">New requests will appear here automatically.</p>
        </div>
      ) : (
        <div className="request-list">
          {requests.map((req) => (
            <div key={req.id} className="request-card">
              <div className="avatar-placeholder">
                {req.requesterName.charAt(0).toUpperCase()}
              </div>

              <div className="request-info">
                <h3>{req.requesterName}</h3>
                <p className="request-time">
                  {new Date(req.createdAt).toLocaleDateString(undefined, {
                    month: 'short', day: 'numeric',
                    hour: '2-digit', minute: '2-digit',
                  })}
                </p>
              </div>

              <div className="request-actions">
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => handleAccept(req.id)}
                  disabled={actionLoading === req.id}
                >
                  {actionLoading === req.id ? '…' : 'Accept'}
                </button>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={() => handleReject(req.id)}
                  disabled={actionLoading === req.id}
                >
                  {actionLoading === req.id ? '…' : 'Decline'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
